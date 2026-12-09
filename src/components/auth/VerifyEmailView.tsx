"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

export default function VerifyEmailView({ token }: { token: string }) {
  const [status, setStatus] = useState<"verifying" | "success" | "error">(
    token ? "verifying" : "error"
  );
  const [message, setMessage] = useState(
    token ? "Confirming your email address..." : "Missing verification token."
  );

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error ?? "Could not verify email.");
        }
        return data;
      })
      .then((data) => {
        if (!cancelled) {
          setStatus("success");
          setMessage(
            data?.email
              ? `${data.email} is now verified. You can sign in to zoopcard.`
              : "Your email is now verified."
          );
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setStatus("error");
          setMessage(err.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas p-4">
      <div className="w-full max-w-md bg-card border border-border rounded-2xl p-6 text-center space-y-5">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-accent mx-auto">
          <span className="text-white font-bold text-2xl leading-none">Z</span>
        </div>

        {status === "verifying" && (
          <div className="space-y-2 py-2">
            <Loader2 className="w-6 h-6 text-accent animate-spin mx-auto" />
            <h1 className="text-lg font-bold text-text-primary">Verifying email...</h1>
            <p className="text-xs text-muted">{message}</p>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-3">
            <CheckCircle2 className="w-10 h-10 text-badge-open-text mx-auto" />
            <h1 className="text-xl font-bold text-text-primary">Email verified</h1>
            <p className="text-sm text-muted leading-relaxed">{message}</p>
            <Link
              href="/login"
              className="inline-block w-full py-2.5 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-semibold transition-colors"
            >
              Continue to Sign in
            </Link>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-3">
            <AlertCircle className="w-10 h-10 text-badge-closed-text mx-auto" />
            <h1 className="text-xl font-bold text-text-primary">Verification failed</h1>
            <p className="text-sm text-muted leading-relaxed">{message}</p>
            <Link
              href="/login"
              className="inline-block w-full py-2.5 rounded-full bg-cta-dark hover:bg-cta-dark-hover text-cta-dark-text text-sm font-semibold transition-colors"
            >
              Back to Sign in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
