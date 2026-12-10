import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { generateVerificationToken } from "@/lib/tokens";
import { sendVerificationEmail } from "@/lib/mailer";
import { extractMetaFromHeaders, isIpBlocked } from "@/lib/security.server";
import { enforceSecurityRateLimit } from "@/lib/rate-limit";
import { detectAutomatedBot } from "@/lib/bot-guard";

export async function POST(req: Request) {
  let release = () => {};
  try {
    const meta = extractMetaFromHeaders(req.headers);
    if (await isIpBlocked(meta.ipAddress)) {
      return NextResponse.json({ error: "Access restricted." }, { status: 403 });
    }
    const rl = enforceSecurityRateLimit({
      tier: "signup",
      endpoint: "POST /api/auth/register",
      ip: meta.ipAddress,
    });
    if (!rl.allowed) return rl.response!;
    release = rl.release;
    const config = await prisma.algorithmConfig.findUnique({
      where: { id: "default" },
      select: { allowRegistration: true },
    });
    if (config && !config.allowRegistration) {
      return NextResponse.json(
        { error: "New registrations are temporarily paused." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const bot = detectAutomatedBot(req, body);
    if (bot.blocked) {
      return NextResponse.json({ error: "Automated requests are not allowed." }, { status: 400 });
    }
    const { email, password, username, displayName } = body;

    if (!email || !password || !username || !displayName) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      );
    }

    if (String(password).length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanUsername = String(username)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "");

    if (!cleanUsername) {
      return NextResponse.json({ error: "Invalid username" }, { status: 400 });
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email: cleanEmail }, { username: cleanUsername }],
      },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          error:
            existingUser.email === cleanEmail
              ? "Email already in use"
              : "Username already taken",
        },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(String(password), 12);

    const user = await prisma.user.create({
      data: {
        email: cleanEmail,
        username: cleanUsername,
        displayName: String(displayName).trim(),
        passwordHash,
        emailVerified: null,
      },
    });

    const { raw, hash } = generateVerificationToken();
    await prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: hash,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    const origin = new URL(req.url).origin;
    const verifyUrl = `${origin}/verify-email?token=${encodeURIComponent(raw)}`;

    let emailSent = true;
    try {
      await sendVerificationEmail({
        to: user.email,
        displayName: user.displayName,
        verifyUrl,
      });
    } catch (mailError) {
      emailSent = false;
      console.error("Verification email send failed:", mailError);
    }

    return NextResponse.json(
      {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        emailSent,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  } finally {
    release();
  }
}
