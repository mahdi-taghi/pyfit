"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { adminApi } from "@/utils/api";
import { LoadingSpinner } from "@/components/ui";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const router = useRouter();
  const [checkingAdmin, setCheckingAdmin] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const checkAdmin = async () => {
      if (!authLoading) {
        if (!isAuthenticated) {
          router.push("/login");
          return;
        }

        try {
          const permission = await adminApi.checkPermission();
          if (permission.is_admin || permission.is_superuser) {
            setIsAdmin(true);
          } else {
            router.push("/app");
          }
        } catch {
          router.push("/app");
        } finally {
          setCheckingAdmin(false);
        }
      }
    };

    checkAdmin();
  }, [isAuthenticated, authLoading, router]);

  if (authLoading || checkingAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1116]">
        <LoadingSpinner />
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return <>{children}</>;
}
