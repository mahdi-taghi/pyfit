"use client";

import Link from "next/link";
import { Button } from "@/components/ui";

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#0a0c0f] text-foreground px-6 text-center gap-6">
      <h1 className="text-2xl font-semibold">You are offline</h1>
      <p className="text-muted-foreground max-w-md">
        Gym App needs an internet connection for login and syncing workouts.
        Reconnect and try again.
      </p>
      <Link href="/app">
        <Button>Retry</Button>
      </Link>
    </div>
  );
}
