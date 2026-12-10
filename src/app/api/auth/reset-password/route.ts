import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/tokens";
import { extractMetaFromHeaders, isIpBlocked, recordSecurityEvent } from "@/lib/security.server";
import { enforceSecurityRateLimit } from "@/lib/rate-limit";

// POST /api/auth/reset-password — verify token, update password & revoke old sessions
export async function POST(req: Request) {
  let release = () => {};
  try {
    const meta = extractMetaFromHeaders(req.headers);
    if (await isIpBlocked(meta.ipAddress)) {
      return NextResponse.json({ error: "Access restricted." }, { status: 403 });
    }

    const rl = enforceSecurityRateLimit({
      tier: "passwordReset",
      endpoint: "POST /api/auth/reset-password",
      ip: meta.ipAddress,
    });
    if (!rl.allowed) return rl.response!;
    release = rl.release;

    const body = await req.json().catch(() => null);
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const newPassword = typeof body?.password === "string" ? body.password : "";

    if (!token || newPassword.length < 8) {
      return NextResponse.json(
        { error: "Valid token and password (at least 8 characters) are required." },
        { status: 400 }
      );
    }

    const tokenHash = hashToken(token);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, email: true } } },
    });

    if (!record || record.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "Reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: {
          passwordHash,
          sessionVersion: { increment: 1 },
        },
      }),
      prisma.passwordResetToken.deleteMany({ where: { userId: record.userId } }),
    ]);

    await recordSecurityEvent({
      userId: record.userId,
      email: record.user.email,
      eventType: "PASSWORD_RESET_COMPLETED",
      meta,
      aiSummary: "Password reset and active sessions revoked",
    });

    return NextResponse.json({ reset: true }, { headers: rl.headers });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json({ error: "Failed to reset password." }, { status: 500 });
  } finally {
    release();
  }
}
