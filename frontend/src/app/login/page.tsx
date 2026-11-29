"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authApi } from "@/utils/api";
import { getErrorMessage } from "@/utils/errors";
import { useAuth } from "@/contexts/AuthContext";
import { Card, Button, BackgroundGradient } from "@/components/ui";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [resendMessage, setResendMessage] = useState("");
  const [isResending, setIsResending] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResendMessage("");
    setIsLoading(true);

    const result = await login(email.trim().toLowerCase(), password);

    if (result.success) {
      router.push("/app");
    } else {
      setError(result.error || "Invalid email or password.");
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email.trim()) {
      setResendMessage("Enter your email above to resend the verification email.");
      return;
    }

    setResendMessage("");
    setIsResending(true);

    try {
      const response = await authApi.resendVerificationEmail(email.trim().toLowerCase());
      setResendMessage(
        response.message || "Verification email resent. Please check your inbox."
      );
    } catch (err: unknown) {
      setResendMessage(
        getErrorMessage(err, "Unable to resend verification email right now.")
      );
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-background flex items-center justify-center px-5 py-12">
      <BackgroundGradient />
      <div className="relative w-full max-w-md z-10">
        <div className="text-center mb-8">
          <Link href="/" className="inline-block font-display font-bold text-2xl tracking-tight text-foreground mb-2">
            FitAI
          </Link>
          <p className="text-sm text-muted-foreground">Sign in to train</p>
        </div>

        <Card className="p-6 sm:p-8">
          <div className="space-y-6">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold font-display">Welcome back</h1>
              <p className="text-sm text-muted-foreground">
                Continue where you left off
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {error}
              </div>
            )}

            {error === "Please verify your email before logging in." && (
              <div className="space-y-3">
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
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-sm font-medium">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="input-field"
                  placeholder="you@example.com"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="password" className="block text-sm font-medium">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="input-field pr-14"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <Button type="submit" disabled={isLoading} fullWidth size="lg">
                {isLoading ? "Signing in..." : "Sign In"}
              </Button>
            </form>

            <p className="text-center text-sm text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link
                href="/signup"
                className="text-primary font-medium hover:underline"
              >
                Sign up
              </Link>
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
