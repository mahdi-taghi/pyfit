"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import BottomNavbar from "@/components/BottomNavbar";
import { BackgroundGradient, LoadingSpinner } from "@/components/ui";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, loading, router]);

  if (loading || !isAuthenticated) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh bg-background text-foreground flex justify-center">
      <BackgroundGradient variant="fixed" />
      <div className="relative w-full max-w-md pb-28 z-10 min-w-0">
        {children}
      </div>
      <BottomNavbar />
    </div>
  );
}
