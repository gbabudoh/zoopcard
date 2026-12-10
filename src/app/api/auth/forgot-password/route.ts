import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateVerificationToken } from "@/lib/tokens";
import { sendPasswordResetEmail } from "@/lib/mailer";
import { extractMetaFromHeaders, isIpBlocked, recordSecurityEvent } from "@/lib/security.server";
import { enforceSecurityRateLimit } from "@/lib/rate-limit";
import { detectAutomatedBot } from "@/lib/bot-guard";

// POST /api/auth/forgot-password — 3 req/hr per account+IP, anti-enumeration
export async function POST(req: Request) {
  let release = () => {};
  try {
    const meta = extractMetaFromHeaders(req.headers);
    if (await isIpBlocked(meta.ipAddress)) {
      return NextResponse.json({ error: "Access restricted." }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    const bot = detectAutomatedBot(req, body);
    if (bot.blocked) {
      return NextResponse.json({ error: "Automated requests are not allowed." }, { status: 400 });
    }

    const cleanEmail = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!cleanEmail) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    const rl = enforceSecurityRateLimit({
      tier: "passwordReset",
      endpoint: "POST /api/auth/forgot-password",
      ip: meta.ipAddress,
      accountKey: cleanEmail,
    });
    if (!rl.allowed) return rl.response!;
    release = rl.release;

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, email: true, displayName: true, status: true },
    });

    if (user && user.status === "ACTIVE") {
      const { raw, hash } = generateVerificationToken();
      await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hash,
          expiresAt: new Date(Date.now() + 30 * 60_000),
        },
      });

      const origin = req.headers.get("origin") || process.env.NEXTAUTH_URL || "http://localhost:3000";
      const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(raw)}`;
      await sendPasswordResetEmail({
        to: user.email,
        displayName: user.displayName,
        resetUrl,
      }).catch(() => {});

      await recordSecurityEvent({
        userId: user.id,
        email: user.email,
        eventType: "PASSWORD_RESET_REQUESTED",
        meta,
        aiSummary: "Password reset link emailed",
      });
    }

    // Always return 200 to prevent account enumeration
    return NextResponse.json({ sent: true }, { headers: rl.headers });
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json({ error: "Failed to process request." }, { status: 500 });
  } finally {
    release();
  }
}
