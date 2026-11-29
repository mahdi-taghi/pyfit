"use client";

import { useState } from "react";
import Link from "next/link";
import { authApi } from "@/utils/api";
import { getErrorMessage } from "@/utils/errors";
import { Card, Button, BackgroundGradient } from "@/components/ui";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [resendMessage, setResendMessage] = useState("");
  const [isResending, setIsResending] = useState(false);

  const handleResendEmail = async () => {
    if (!email.trim()) {
      setResendMessage("Enter your email to resend the verification email.");
      return;
    }

    setResendMessage("");
    setIsResending(true);

    try {
      const response = await authApi.resendVerificationEmail(email.trim().toLowerCase());
      setResendMessage(response.message || "Verification email resent.");
    } catch (err: unknown) {
      setResendMessage(getErrorMessage(err, "Unable to resend verification email right now."));
    } finally {
      setIsResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const response = await authApi.register({
        email: email.trim().toLowerCase(),
        password,
        username: username || undefined,
        first_name: firstName || undefined,
        last_name: lastName || undefined,
      });

      if (response.success) {
        setSuccessMessage(
          response.message ||
            "Registration successful. Please check your email to verify your account."
        );
        return;
      }
      setError("Registration failed. Please try again.");
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Registration failed. Please try again."));
    } finally {
      setIsLoading(false);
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
          <p className="text-sm text-muted-foreground">Create your account</p>
        </div>
        <Card className="p-6 sm:p-8">
          <div className="space-y-6">
            <div className="text-center space-y-1">
              <h1 className="text-2xl font-bold">Sign up</h1>
              <p className="text-sm text-muted-foreground">
                Start your fitness journey
              </p>
            </div>

            {successMessage ? (
              <div className="space-y-6 text-center">
                <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-primary">
                  {successMessage}
                </div>
                <p className="text-sm text-muted-foreground">
                  Check your inbox (and spam folder) for the verification link.
                </p>
                <div className="space-y-3">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleResendEmail}
                    disabled={isResending}
                    fullWidth
                  >
                    {isResending ? "Resending..." : "Resend verification email"}
                  </Button>
                  {resendMessage && (
                    <p className="text-sm text-muted-foreground">{resendMessage}</p>
                  )}
                </div>
                <Link href="/login">
                  <Button fullWidth>Go to Sign In</Button>
                </Link>
              </div>
            ) : (
              <>
                {error && (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <label htmlFor="email" className="block text-sm font-medium text-foreground/90">
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full rounded-xl border border-border bg-input px-4 py-3 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                      placeholder="you@example.com"
                    />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="username" className="block text-sm font-medium text-foreground/90">
                      Username (optional)
                    </label>
                    <input
                      id="username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full rounded-xl border border-border bg-input px-4 py-3 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                      placeholder="your_username"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label htmlFor="firstName" className="block text-sm font-medium text-foreground/90">
                        First name (optional)
                      </label>
                      <input
                        id="firstName"
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="w-full rounded-xl border border-border bg-input px-4 py-3 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                        placeholder="Ali"
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="lastName" className="block text-sm font-medium text-foreground/90">
                        Last name (optional)
                      </label>
                      <input
                        id="lastName"
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="w-full rounded-xl border border-border bg-input px-4 py-3 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                        placeholder="Rezaei"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="password" className="block text-sm font-medium text-foreground/90">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={8}
                        className="w-full rounded-xl border border-border bg-input px-4 py-3 pr-14 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                        placeholder="********"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground transition-colors"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>

                  <Button type="submit" disabled={isLoading} fullWidth>
                    {isLoading ? (
                      <span className="flex items-center justify-center gap-2">
                        <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Creating account...
                      </span>
                    ) : (
                      "Sign Up"
                    )}
                  </Button>
                </form>

                <p className="text-center text-sm text-muted-foreground">
                  Already have an account?{" "}
                  <Link href="/login" className="text-primary font-medium hover:underline">
                    Sign in
                  </Link>
                </p>
              </>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
