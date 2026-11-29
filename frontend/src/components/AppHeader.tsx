"use client";

import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { getDisplayName, getInitials } from "@/utils/userDisplay";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatDate(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

export default function AppHeader() {
  const { user } = useAuth();
  const displayName = getDisplayName(user);

  return (
    <header className="flex items-center justify-between gap-3">
      <Link
        href="/app/settings"
        aria-label="Open profile"
        className="flex items-center gap-3 min-w-0 rounded-xl -ml-1 pl-1 pr-2 py-1 transition-colors duration-[var(--dur-short)] hover:bg-surface/80 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
      >
        <div className="w-11 h-11 shrink-0 rounded-xl bg-primary/15 border border-border flex items-center justify-center text-sm font-bold font-display text-primary">
          {getInitials(user)}
        </div>
        <div className="min-w-0">
          <h1 className="text-lg font-semibold font-display leading-tight capitalize truncate">
            {getGreeting()}, {displayName}
          </h1>
          <p className="text-xs text-muted-foreground">{formatDate()}</p>
        </div>
      </Link>
    </header>
  );
}
