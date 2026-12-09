import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { generateSixDigitOtp } from "@/lib/tokens";
import { sendLoginOtpEmail } from "@/lib/mailer";

// POST /api/auth/login-otp — validate password & email verification, then send 6-digit OTP
export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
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

    return NextResponse.json({ otpSent: true });
  } catch (error) {
    console.error("Login OTP error:", error);
    return NextResponse.json(
      { error: "Could not send verification code. Please check SMTP configuration." },
      { status: 500 }
    );
  }
}
