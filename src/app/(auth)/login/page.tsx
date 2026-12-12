"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Check,
  Mail,
} from "lucide-react";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"credentials" | "otp">("credentials");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resentVerify, setResentVerify] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  async function requestOtp(e?: React.FormEvent) {
    e?.preventDefault();
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setNeedsVerification(false);
    setResentVerify(false);

    try {
      const res = await fetch("/api/auth/login-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        if (payload?.unverified) setNeedsVerification(true);
        setError(payload?.error ?? "Invalid email or password.");
        return;
      }

      setDigits(["", "", "", "", "", ""]);
      setStep("otp");
      setTimeout(() => inputRefs.current[0]?.focus(), 50);
    } catch {
      setError("Unable to send sign-in code right now.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendVerification() {
    if (!email.trim()) return;
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.ok) {
        setResentVerify(true);
        setError(null);
      }
    } catch {
      // Ignore network errors.
    }
  }

  async function handleResendOtp() {
    if (resendingOtp) return;
    setResendingOtp(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(payload?.error ?? "Could not resend code.");
      }
      setDigits(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setResendingOtp(false);
    }
  }

  function handleDigitChange(index: number, raw: string) {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    // Handle pasting multiple digits
    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split("");
      setDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i++) {
          next[i] = chars[i] ?? "";
        }
        return next;
      });
      const focusIdx = Math.min(chars.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleDigitKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const otpCode = digits.join("");
    if (otpCode.length !== 6) {
      setError("Enter all 6 digits from your email.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await signIn("credentials", {
        email: email.trim(),
        password,
        otpCode,
        redirect: false,
      });

      if (result?.error) {
        setError("Invalid or expired 6-digit code.");
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Unable to complete sign in right now.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent mb-4">
            <span className="text-white font-bold text-3xl leading-none">Z</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            {step === "otp" ? "Enter your 6-digit code" : "zoopcard"}
          </h1>
          <p className="text-muted text-sm mt-1">
            {step === "otp" ? `We sent a sign-in code to ${email}` : "Welcome back"}
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-card border border-border rounded-2xl p-6">
          {step === "credentials" ? (
            <form onSubmit={requestOtp} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-badge-closed-bg text-badge-closed-text text-xs font-medium space-y-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                  {needsVerification && (
                    <button
                      type="button"
                      onClick={handleResendVerification}
                      className="underline font-semibold cursor-pointer block"
                    >
                      Resend verification link
                    </button>
                  )}
                </div>
              )}

              {resentVerify && (
                <div className="p-3 rounded-xl bg-badge-open-bg text-badge-open-text text-xs font-medium flex items-center gap-2">
                  <Check className="w-4 h-4 flex-shrink-0" />
                  <span>Verification link sent! Check your inbox.</span>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium mb-1.5">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-subtle text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-sm font-medium">Password</label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full px-4 py-2.5 pr-10 rounded-xl border border-border bg-subtle text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-accent hover:bg-accent-hover disabled:opacity-60 text-white font-semibold rounded-full transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? "Sending code..." : "Continue"}
              </button>

              <div className="relative py-1 flex items-center">
                <div className="flex-1 border-t border-border" />
                <span className="px-3 text-xs text-text-muted">or</span>
                <div className="flex-1 border-t border-border" />
              </div>

              <GoogleAuthButton />
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div className="flex items-center justify-center gap-2 text-xs text-muted">
                <Mail className="w-4 h-4 text-accent" />
                <span>Check your inbox for the 6-digit code</span>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-badge-closed-bg text-badge-closed-text text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* 6-Box Code Input */}
              <div className="grid grid-cols-6 gap-2" aria-label="6-digit sign-in code">
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    maxLength={6}
                    value={digit}
                    onChange={(e) => handleDigitChange(index, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(index, e)}
                    aria-label={`Digit ${index + 1}`}
                    className="h-12 w-full text-center text-lg font-bold rounded-xl border border-border bg-subtle text-text-primary focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={submitting || digits.join("").length !== 6}
                className="w-full py-3 bg-accent hover:bg-accent-hover disabled:opacity-50 text-white font-semibold rounded-full transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? "Verifying..." : "Verify & Sign in"}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep("credentials");
                    setError(null);
                  }}
                  className="inline-flex items-center gap-1 text-muted hover:text-text-primary cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendingOtp}
                  className="font-semibold text-accent hover:text-accent-hover cursor-pointer disabled:opacity-50"
                >
                  {resendingOtp ? "Sending..." : "Resend code"}
                </button>
              </div>
            </form>
          )}

          <div className="mt-4 text-center">
            <Link href="/register" className="text-sm text-accent hover:text-accent-hover font-medium">
              Don&apos;t have an account? Join zoopcard
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
