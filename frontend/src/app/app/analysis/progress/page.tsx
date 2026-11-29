"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoadingSpinner } from "@/components/ui";

export default function ProgressRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/app/analysis?section=progress");
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <LoadingSpinner />
    </div>
  );
}
