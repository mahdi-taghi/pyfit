"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import Link from "next/link";
import {
  LogOut,
  Shield,
  History,
  ClipboardList,
  BarChart3,
  Plus,
  ChevronRight,
  Mail,
  User as UserIcon,
} from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { Card, Button } from "@/components/ui";
import { adminApi } from "@/utils/api";
import { getWorkoutSessions } from "@/utils/workoutSessions";
import { getDisplayName, getInitials, formatRole } from "@/utils/userDisplay";

interface ProfileLinkProps {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}

function ProfileLink({ href, icon, title, description }: ProfileLinkProps) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-xl border border-border bg-background/40 px-4 py-3 transition-colors hover:border-primary/30 hover:bg-background/70 active:scale-[0.99]"
    >
      <div className="w-10 h-10 shrink-0 rounded-full bg-primary/15 flex items-center justify-center text-primary">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground truncate">{description}</p>
      </div>
      <ChevronRight className="w-4 h-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-border bg-background/40 px-3 py-2.5 text-center">
      <p className="text-lg font-semibold leading-none">{value}</p>
      <p className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wide">{label}</p>
    </div>
  );
}

export default function SettingsPage() {
  const { user, logout, refreshUser } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [totalWorkouts, setTotalWorkouts] = useState(0);
  const [weekWorkouts, setWeekWorkouts] = useState(0);

  useEffect(() => {
    refreshUser();

    const checkAdmin = async () => {
      try {
        const permission = await adminApi.checkPermission();
        if (permission.is_admin || permission.is_superuser) {
          setIsAdmin(true);
        }
      } catch {
        setIsAdmin(false);
      }
    };

    const loadStats = async () => {
      try {
        const sessions = await getWorkoutSessions();
        const completed = sessions.filter((s) => s.endTime);
        setTotalWorkouts(completed.length);

        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        setWeekWorkouts(
          completed.filter((s) => new Date(s.startTime) >= weekAgo).length
        );
      } catch {
        setTotalWorkouts(0);
        setWeekWorkouts(0);
      }
    };

    checkAdmin();
    loadStats();
  }, [refreshUser]);

  const displayName = getDisplayName(user);

  return (
    <div className="relative px-5 pt-12 pb-8 space-y-6">
      <AppHeader />

      <Card className="p-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 shrink-0 rounded-full bg-primary/15 border-2 border-primary/30 flex items-center justify-center text-xl font-bold text-primary">
            {getInitials(user)}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold capitalize truncate">{displayName}</h1>
            <p className="text-sm text-muted-foreground truncate">{user?.email}</p>
            {user?.role && (
              <span className="inline-flex mt-2 items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                {formatRole(user.role)}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-5">
          <StatBox label="Total workouts" value={totalWorkouts} />
          <StatBox label="This week" value={weekWorkouts} />
        </div>
      </Card>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide px-1">
          Quick Access
        </h2>
        <div className="space-y-2">
          <ProfileLink
            href="/app/plans"
            icon={<ClipboardList className="w-5 h-5" />}
            title="My Plans"
            description="View and manage workout plans"
          />
          <ProfileLink
            href="/app/analysis"
            icon={<BarChart3 className="w-5 h-5" />}
            title="Progress & Analysis"
            description="Track strength and volume trends"
          />
          <ProfileLink
            href="/app/history"
            icon={<History className="w-5 h-5" />}
            title="Workout History"
            description="Browse past training sessions"
          />
          <ProfileLink
            href="/app/create"
            icon={<Plus className="w-5 h-5" />}
            title="Create Plan"
            description="Build manually or with AI"
          />
        </div>
      </section>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Account
        </h2>

        <div className="space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 shrink-0 rounded-full bg-muted flex items-center justify-center">
              <Mail className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground mb-0.5">Email</p>
              <p className="text-sm truncate">{user?.email || "Not logged in"}</p>
            </div>
          </div>

          {user?.username && (
            <>
              <div className="h-px bg-border" />
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 shrink-0 rounded-full bg-muted flex items-center justify-center">
                  <UserIcon className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground mb-0.5">Username</p>
                  <p className="text-sm truncate">{user.username}</p>
                </div>
              </div>
            </>
          )}
        </div>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide font-display">
          Support
        </h2>
        <a
          href="https://github.com/mahdi-taghi/pyfit/issues"
          className="flex items-center gap-3 rounded-xl border border-border bg-background/40 px-4 py-3 transition-colors hover:border-primary/30 hover:bg-background/70 min-h-12"
        >
          <div className="w-9 h-9 rounded-xl bg-primary/15 flex items-center justify-center">
            <Mail className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-medium">Report an issue</h3>
            <p className="text-xs text-muted-foreground">Open the public issue tracker on GitHub</p>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </a>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          About
        </h2>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Version</span>
          <span>1.0.0</span>
        </div>
        <div className="h-px bg-border" />
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Build</span>
          <span>PWA</span>
        </div>
      </Card>

      {isAdmin && (
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold">Admin</h2>
          </div>
          <Link href="/admin">
            <Button fullWidth variant="outline">
              Open Admin Panel
            </Button>
          </Link>
        </Card>
      )}

      <Button onClick={logout} variant="danger" fullWidth>
        <LogOut className="w-4 h-4 mr-2" />
        Log Out
      </Button>
    </div>
  );
}
