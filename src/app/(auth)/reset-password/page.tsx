"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, Lock } from "lucide-react";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Unable to reset password.");
        return;
      }
      setDone(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md bg-card border border-border rounded-2xl p-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold text-text-primary">Choose a new password</h1>
        <p className="text-xs text-muted mt-1">
          Must be at least 8 characters. Active sessions will be signed out for security.
        </p>
      </div>

      {done ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-badge-open-bg text-badge-open-text text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Your password has been updated. You can now sign in with your new password.</span>
          </div>
          <Link
            href="/login"
            className="block w-full text-center py-2.5 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-semibold"
          >
            Go to Sign In
          </Link>
        </div>
      ) : !token ? (
        <div className="space-y-3">
          <p className="text-xs text-badge-closed-text">Missing or invalid reset token.</p>
          <Link href="/forgot-password" className="text-xs font-semibold text-accent hover:underline">
            Request a new reset link
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="new-pass" className="block text-xs font-semibold text-text-primary mb-1.5">
              New password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="new-pass"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:bg-card focus:border-accent"
              />
            </div>
          </div>

          <div>
            <label htmlFor="confirm-pass" className="block text-xs font-semibold text-text-primary mb-1.5">
              Confirm password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="confirm-pass"
                type="password"
                required
                minLength={8}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:bg-card focus:border-accent"
              />
            </div>
          </div>

          {error && <p className="text-xs text-badge-closed-text">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Update Password
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <Suspense fallback={<div className="text-sm text-muted">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
