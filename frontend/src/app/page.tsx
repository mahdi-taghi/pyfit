"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Dumbbell, LineChart, Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { BackgroundGradient, Button } from "@/components/ui";

export default function Home() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated) {
      router.push("/app");
    }
  }, [isAuthenticated, router]);

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-background flex flex-col">
      <BackgroundGradient />
      <header className="relative z-10 flex items-center justify-between px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-2 max-w-lg mx-auto w-full">
        <span className="font-display font-bold text-lg tracking-tight text-foreground">
          FitAI
        </span>
        <Link
          href="/login"
          className="text-sm font-medium text-muted-foreground hover:text-foreground min-h-10 inline-flex items-center px-2"
        >
          Sign in
        </Link>
      </header>

      <main className="relative z-10 flex-1 flex flex-col justify-center px-5 py-10 max-w-lg mx-auto w-full">
        <h1
          className="font-display font-bold tracking-tight text-foreground leading-[1.05] mb-4"
          style={{ fontSize: "var(--text-display, clamp(2.5rem, 8vw, 4rem))" }}
        >
          Log the work.
          <span className="block text-primary">Own the progress.</span>
        </h1>
        <p className="text-muted-foreground text-base sm:text-lg max-w-md mb-8 leading-relaxed">
          Plans, live sessions, and set tracking built for the gym floor — plus
          AI when you need a routine drafted.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 mb-12">
          <Link href="/signup" className="w-full sm:w-auto">
            <Button size="lg" fullWidth className="sm:min-w-[10rem]">
              Get started
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
          <Link href="/login" className="w-full sm:w-auto">
            <Button variant="outline" size="lg" fullWidth className="sm:min-w-[8rem]">
              Sign in
            </Button>
          </Link>
        </div>

        <ul className="space-y-4 border-t border-border pt-8">
          {[
            {
              icon: Dumbbell,
              title: "Session logging",
              body: "Sets, reps, and weight with last-session recall.",
            },
            {
              icon: Sparkles,
              title: "AI workout plans",
              body: "Build a routine around your goals, experience, and training days.",
            },
            {
              icon: LineChart,
              title: "Real analysis",
              body: "Volume, adherence, and progress from your sessions.",
            },
          ].map((item) => (
            <li key={item.title} className="flex gap-3">
              <div className="w-10 h-10 rounded-xl bg-surface border border-border flex items-center justify-center shrink-0">
                <item.icon className="w-5 h-5 text-primary" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="font-display font-semibold text-sm">{item.title}</p>
                <p className="text-sm text-muted-foreground mt-0.5">{item.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
