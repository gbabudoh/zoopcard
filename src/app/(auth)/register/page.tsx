"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, AlertCircle, Loader2, MailCheck, Check } from "lucide-react";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(true);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim() || !username.trim() || !email.trim() || password.length < 8) {
      setError("Please fill all fields (password must be at least 8 characters).");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const cleanUsername = username.trim().replace(/^@/, "");
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          username: cleanUsername,
          email: email.trim(),
          password,
        }),
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(payload?.error ?? "Could not create account.");
        return;
      }

      setRegisteredEmail(payload.email ?? email.trim());
      setEmailSent(payload.emailSent !== false);
    } catch {
      setError("Unable to create account right now.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (!registeredEmail || resending) return;
    setResending(true);
    setError(null);
    setResent(false);

    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: registeredEmail }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(payload?.error ?? "Could not resend email.");
      }
      setEmailSent(true);
      setResent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setResending(false);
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
            {registeredEmail ? "Confirm your email" : "Join zoopcard"}
          </h1>
          <p className="text-muted text-sm mt-1">
            {registeredEmail
              ? "One quick step to activate your account."
              : "Create your space. Set your rules."}
          </p>
        </div>

        {registeredEmail ? (
          <div className="bg-card border border-border rounded-2xl p-6 space-y-5 text-center">
            <div className="w-12 h-12 rounded-full bg-accent-tint text-accent flex items-center justify-center mx-auto">
              <MailCheck className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-text-primary">
                {emailSent ? "Verification link sent" : "Account created"}
              </p>
              <p className="text-xs text-muted leading-relaxed">
                {emailSent
                  ? `We sent a confirmation link to ${registeredEmail}. Click the link in your inbox to verify your email and finish registration.`
                  : `Your account for ${registeredEmail} was created, but the verification email could not be delivered yet. Check your SMTP settings and tap Resend below.`}
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-badge-closed-bg text-badge-closed-text text-xs font-medium flex items-center gap-2 text-left">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {resent && (
              <p className="text-xs font-medium text-badge-open-text inline-flex items-center gap-1 justify-center">
                <Check className="w-3.5 h-3.5" />
                Verification link resent!
              </p>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="w-full py-2.5 rounded-full bg-subtle border border-border text-xs font-semibold text-text-primary hover:border-text-muted/50 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {resending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Resend verification link
              </button>

              <Link
                href="/login"
                className="block w-full py-2.5 rounded-full bg-cta-dark hover:bg-cta-dark-hover text-cta-dark-text text-xs font-semibold transition-colors"
              >
                Go to Sign in
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-2xl p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-badge-closed-bg text-badge-closed-text text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1.5">Display Name</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    required
                    className="w-full px-4 py-2.5 rounded-xl border border-border bg-subtle text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Username</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="@username"
                    required
                    className="w-full px-4 py-2.5 rounded-xl border border-border bg-subtle text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                  />
                </div>
              </div>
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
                <label className="block text-sm font-medium mb-1.5">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    minLength={8}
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
                {submitting ? "Creating account..." : "Create Account"}
              </button>

              <div className="relative py-1 flex items-center">
                <div className="flex-1 border-t border-border" />
                <span className="px-3 text-xs text-text-muted">or</span>
                <div className="flex-1 border-t border-border" />
              </div>

              <GoogleAuthButton label="Sign up with Google" />
            </form>

            <p className="text-xs text-muted text-center mt-4">
              By joining, you agree to our Terms of Service and Community Guidelines.
            </p>

            <div className="mt-4 text-center">
              <Link href="/login" className="text-sm text-accent hover:text-accent-hover font-medium">
                Already have an account? Sign in
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
