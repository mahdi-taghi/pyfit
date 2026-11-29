"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { authApi } from "@/utils/api";
import { Card, Button, BackgroundGradient } from "@/components/ui";

type VerifyState = "loading" | "success" | "error";

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") {
      return message;
    }
  }

  return fallback;
};

export default function VerifyEmailPage() {
  const params = useParams<{ uid: string; token: string }>();
  const [state, setState] = useState<VerifyState>("loading");
  const [message, setMessage] = useState("");
  const [resendEmail, setResendEmail] = useState("");
  const [resendMessage, setResendMessage] = useState("");
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    const uid = params.uid;
    const token = params.token;

    if (!uid || !token) {
      setState("error");
      setMessage("Invalid verification link.");
      return;
    }

    authApi.verifyEmail(uid, token)
      .then((response) => {
        setState("success");
        setMessage(response.message || "Email verified successfully.");
      })
      .catch((err: { message?: string }) => {
        setState("error");
        setMessage(err?.message || "Verification failed. The link may be invalid or expired.");
      });
  }, [params.uid, params.token]);

  const handleResendVerification = async () => {
    if (!resendEmail.trim()) {
      setResendMessage("Enter your email to resend the verification email.");
      return;
    }

    setResendMessage("");
    setIsResending(true);

    try {
      const response = await authApi.resendVerificationEmail(resendEmail.trim().toLowerCase());
      setResendMessage(response.message || "Verification email resent. Please check your inbox.");
    } catch (err: unknown) {
      setResendMessage(getErrorMessage(err, "Unable to resend verification email right now."));
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0a0c0f] flex items-center justify-center px-4 py-12">
      <BackgroundGradient />
      <div className="relative w-full max-w-md">
        <Card className="p-8 sm:p-10">
          <div className="space-y-6 text-center">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              <span className="text-primary font-display font-bold tracking-wide">
                Email Verification
              </span>
            </h1>

            {state === "loading" && (
              <div className="flex flex-col items-center gap-4 py-6">
                <svg
                  className="animate-spin h-8 w-8 text-primary"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                <p className="text-muted-foreground text-sm">Verifying your email...</p>
              </div>
            )}

            {state === "success" && (
              <>
                <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-primary">
                  {message}
                </div>
                <Link href="/login">
                  <Button fullWidth>Go to Sign In</Button>
                </Link>
              </>
            )}

            {state === "error" && (
              <>
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                  {message}
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label htmlFor="resendEmail" className="block text-sm font-medium text-foreground/90">
                      Email for resend
                    </label>
                    <input
                      id="resendEmail"
                      type="email"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      className="w-full rounded-xl border border-border bg-muted/40 px-4 py-3 text-foreground placeholder:text-muted-foreground/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                      placeholder="you@example.com"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleResendVerification}
                    disabled={isResending}
                    fullWidth
                  >
                    {isResending ? "Resending..." : "Resend verification email"}
                  </Button>
                  {resendMessage && (
                    <p className="text-sm text-muted-foreground">{resendMessage}</p>
                  )}
                </div>
                <Link href="/signup">
                  <Button fullWidth variant="secondary">
                    Back to Sign Up
                  </Button>
                </Link>
              </>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
