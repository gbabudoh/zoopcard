import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { generateSixDigitOtp } from "@/lib/tokens";
import { sendLoginOtpEmail } from "@/lib/mailer";
import { extractMetaFromHeaders, isIpBlocked, recordSecurityEvent } from "@/lib/security.server";
import { enforceSecurityRateLimit } from "@/lib/rate-limit";
import { detectAutomatedBot } from "@/lib/bot-guard";

// POST /api/auth/login-otp — validate password & email verification, then send 6-digit OTP
export async function POST(req: Request) {
  let release = () => {};
  try {
    const meta = extractMetaFromHeaders(req.headers);
    if (await isIpBlocked(meta.ipAddress)) {
      return NextResponse.json(
        { error: "Access from your IP address has been restricted." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const bot = detectAutomatedBot(req, body);
    if (bot.blocked) {
      return NextResponse.json({ error: "Automated requests are not allowed." }, { status: 400 });
    }
    const email = body?.email;
    const password = body?.password;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const rl = enforceSecurityRateLimit({
      tier: "login",
      endpoint: "POST /api/auth/login-otp",
      ip: meta.ipAddress,
      accountKey: cleanEmail,
    });
    if (!rl.allowed) return rl.response!;
    release = rl.release;
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        { error: "This account uses Google Sign-In. Tap Continue with Google below." },
        { status: 400 }
      );
    }

    if (user.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "This account has been suspended." },
        { status: 403 }
      );
    }

    const passwordMatch = await bcrypt.compare(String(password), user.passwordHash);
    if (!passwordMatch) {
      await recordSecurityEvent({
        userId: user.id,
        email: user.email,
        eventType: "LOGIN_FAILED",
        meta,
        baseRisk: 25,
        aiSummary: "Invalid password before OTP step",
      });
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (!user.emailVerified) {
      return NextResponse.json(
        {
          error: "Please verify your email address before signing in.",
          unverified: true,
        },
        { status: 403 }
      );
    }

    // Clear previous OTPs for this user and issue a fresh 6-digit code
    await prisma.loginOtp.deleteMany({ where: { userId: user.id } });

    const { code, hash } = generateSixDigitOtp();
    await prisma.loginOtp.create({
      data: {
        userId: user.id,
        codeHash: hash,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    await sendLoginOtpEmail({
      to: user.email,
      displayName: user.displayName,
      code,
    });

    await recordSecurityEvent({
      userId: user.id,
      email: user.email,
      eventType: "OTP_REQUESTED",
      meta,
      aiSummary: "6-digit login OTP dispatched",
    });

    return NextResponse.json({ otpSent: true });
  } catch (error) {
    console.error("Login OTP error:", error);
    return NextResponse.json(
      { error: "Could not send verification code. Please check SMTP configuration." },
      { status: 500 }
    );
  } finally {
    release();
  }
}
