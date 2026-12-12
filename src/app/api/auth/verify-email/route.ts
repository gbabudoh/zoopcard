import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateVerificationToken, hashToken } from "@/lib/tokens";
import { sendVerificationEmail, sendWelcomeEmail } from "@/lib/mailer";

// POST /api/auth/verify-email — verify email confirmation token
export async function POST(req: Request) {
  try {
    const { token } = await req.json();
    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Verification token is required" }, { status: 400 });
    }

    const tokenHash = hashToken(token);
    const record = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, email: true, displayName: true } } },
    });

    if (!record) {
      return NextResponse.json(
        { error: "Invalid or already used verification link." },
        { status: 400 }
      );
    }

    if (record.expiresAt < new Date()) {
      await prisma.emailVerificationToken.delete({ where: { id: record.id } });
      return NextResponse.json(
        { error: "This verification link has expired. Please request a new one." },
        { status: 410 }
      );
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { emailVerified: new Date() },
      }),
      prisma.emailVerificationToken.deleteMany({
        where: { userId: record.userId },
      }),
    ]);

    // Welcome email is best-effort; never block verification on SMTP.
    const appUrl = process.env.NEXTAUTH_URL || new URL(req.url).origin;
    sendWelcomeEmail({
      to: record.user.email,
      displayName: record.user.displayName,
      appUrl,
    }).catch((err) => console.error("Welcome email error:", err));

    return NextResponse.json({ verified: true, email: record.user.email });
  } catch (error) {
    console.error("Verify email error:", error);
    return NextResponse.json({ error: "Failed to verify email" }, { status: 500 });
  }
}

// PUT /api/auth/verify-email — resend verification link
export async function PUT(req: Request) {
  try {
    const { email } = await req.json();
    if (!email || typeof email !== "string") {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, email: true, displayName: true, emailVerified: true },
    });

    if (!user || user.emailVerified) {
      return NextResponse.json({ sent: true });
    }

    await prisma.emailVerificationToken.deleteMany({
      where: { userId: user.id },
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

    await sendVerificationEmail({
      to: user.email,
      displayName: user.displayName,
      verifyUrl,
    });

    return NextResponse.json({ sent: true });
  } catch (error) {
    console.error("Resend verification error:", error);
    return NextResponse.json(
      { error: "Could not send verification email. Check SMTP settings." },
      { status: 500 }
    );
  }
}
