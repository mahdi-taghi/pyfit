"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Dumbbell,
  Play,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { Button, Card, LoadingSpinner } from "@/components/ui";
import { type Plan } from "@/utils/workoutPlans";
import {
  getActiveWorkoutSession,
  getWorkoutSessions,
  type WorkoutSession,
} from "@/utils/workoutSessions";
import { workoutPlansApi } from "@/utils/workoutPlansApi";
import { calculateTotalVolume } from "@/utils/workoutCalculations";

function ProgressRing({ pct, size = 72 }: { pct: number; size?: number }) {
  const r = (size - 20) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(1, Math.max(0, pct));
  const cx = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle
        cx={cx}
        cy={cx}
        r={r}
        stroke="var(--border)"
        strokeWidth="5"
        fill="none"
      />
      <circle
        cx={cx}
        cy={cx}
        r={r}
        stroke="var(--primary)"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - clamped)}
      />
    </svg>
  );
}

function VolumeBars({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  return (
    <div className="flex items-end gap-1 h-10" aria-hidden>
      {values.map((v, i) => (
        <div
          key={i}
          className="w-1.5 rounded-full bg-primary/80"
          style={{ height: `${Math.max(10, (v / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}

function getWeekSessions(sessions: WorkoutSession[]): WorkoutSession[] {
  const now = new Date();
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 7);
  return sessions.filter((s) => new Date(s.startTime) >= weekAgo);
}

function getDailyVolume(sessions: WorkoutSession[]): number[] {
  const days: number[] = [0, 0, 0, 0, 0, 0, 0];
  const now = new Date();
  for (const session of sessions) {
    const d = new Date(session.startTime);
    const diff = Math.floor(
      (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diff >= 0 && diff < 7) {
      days[6 - diff] += calculateTotalVolume(session);
    }
  }
  return days;
}

export default function HomePage() {
  const router = useRouter();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [activeSession, setActiveSession] = useState<WorkoutSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [plansData, sessionsData, active] = await Promise.all([
          workoutPlansApi.getAll(),
          getWorkoutSessions(),
          getActiveWorkoutSession(),
        ]);
        setPlans(Array.isArray(plansData) ? plansData : []);
        setSessions(Array.isArray(sessionsData) ? sessionsData : []);
        setActiveSession(active);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const weekSessions = getWeekSessions(sessions);
  const completedWeek = weekSessions.filter((s) => s.endTime).length;
  const weekGoal = 4;
  const weekPct = weekGoal > 0 ? completedWeek / weekGoal : 0;
  const totalVolume = weekSessions.reduce(
    (sum, s) => sum + calculateTotalVolume(s),
    0
  );
  const dailyVolume = getDailyVolume(weekSessions);
  const completedSessions = sessions.filter((s) => s.endTime);
  const adherencePct =
    sessions.length > 0
      ? Math.round((completedSessions.length / sessions.length) * 100)
      : 0;
  const latestPlan = plans[0];

  return (
    <div className="relative px-5 pt-12 pb-8 space-y-6">
      <AppHeader />

      {activeSession ? (
        <Card
          variant="highlight"
          className="p-4"
          onClick={() => router.push(`/app/workout/${activeSession.id}`)}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wide opacity-80 mb-1">
                In progress
              </p>
              <p className="font-semibold font-display truncate">
                {activeSession.workoutDayName || activeSession.planName}
              </p>
              {activeSession.workoutDayName && (
                <p className="text-xs opacity-75 truncate mt-0.5">
                  {activeSession.planName}
                </p>
              )}
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="bg-primary-foreground/10 text-primary-foreground border-0 shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/app/workout/${activeSession.id}`);
              }}
            >
              <Play className="w-3.5 h-3.5 mr-1.5" />
              Resume
            </Button>
          </div>
        </Card>
      ) : latestPlan ? (
        <Card className="p-4 border-primary/30 bg-primary/5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-primary uppercase tracking-wide mb-1">
                Today
              </p>
              <p className="font-semibold font-display text-lg leading-tight">
                {latestPlan.name}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {latestPlan.workoutDays?.length || 0} days ·{" "}
                {latestPlan.workoutDays?.reduce(
                  (n, d) => n + d.exercises.length,
                  0
                ) || 0}{" "}
                exercises
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => router.push(`/app/plans/${latestPlan.id}`)}
            >
              Open
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="p-5 text-center space-y-3">
          <p className="font-display font-semibold text-lg">No plan yet</p>
          <p className="text-sm text-muted-foreground">
            Build one manually or let AI draft it from your goals.
          </p>
          <Button onClick={() => router.push("/app/create")} fullWidth>
            Create plan
          </Button>
        </Card>
      )}

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold font-display">This week</h2>
          <Link
            href="/app/history"
            className="text-xs text-primary font-medium flex items-center gap-0.5 min-h-8"
          >
            History <ChevronRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-surface border border-border p-3 flex flex-col justify-between min-h-[7.5rem]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Sessions
              </span>
              <Dumbbell className="w-3.5 h-3.5 text-primary" aria-hidden />
            </div>
            <div className="relative flex items-center justify-center my-1">
              <ProgressRing pct={weekPct} />
              <div className="absolute text-center">
                <div className="text-sm font-bold font-mono leading-none tabular-nums">
                  {completedWeek}
                </div>
                <div className="text-[9px] text-muted-foreground">/ {weekGoal}</div>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-surface border border-border p-3 flex flex-col justify-between min-h-[7.5rem]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Volume
              </span>
              <TrendingUp className="w-3.5 h-3.5 text-primary" aria-hidden />
            </div>
            <VolumeBars values={dailyVolume} />
            <div>
              <span className="text-sm font-bold font-mono tabular-nums">
                {totalVolume >= 1000
                  ? `${Math.round(totalVolume / 1000)}k`
                  : Math.round(totalVolume)}
              </span>
              <span className="text-[10px] text-muted-foreground ml-1">kg</span>
            </div>
          </div>
          <div className="rounded-2xl bg-surface border border-border p-3 flex flex-col justify-between min-h-[7.5rem]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Finish rate
              </span>
              <Target className="w-3.5 h-3.5 text-primary" aria-hidden />
            </div>
            <div className="flex-1 flex items-end">
              <span className="text-2xl font-bold font-mono tabular-nums leading-none">
                {adherencePct}
              </span>
              <span className="text-sm text-muted-foreground ml-0.5 mb-0.5">%</span>
            </div>
            <Link
              href="/app/analysis"
              className="text-[10px] text-primary font-medium mt-1"
            >
              See analysis
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2.5">
        <Link
          href="/app/create/ai"
          className="rounded-2xl border border-border bg-surface p-4 hover:border-primary/40 transition-colors min-h-[5.5rem] flex flex-col justify-between"
        >
          <Sparkles className="w-5 h-5 text-primary" aria-hidden />
          <div>
            <p className="text-sm font-semibold font-display">AI plan</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              From your goals
            </p>
          </div>
        </Link>
        <Link
          href="/app/plans"
          className="rounded-2xl border border-border bg-surface p-4 hover:border-primary/40 transition-colors min-h-[5.5rem] flex flex-col justify-between"
        >
          <ClipboardIcon />
          <div>
            <p className="text-sm font-semibold font-display">All plans</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {plans.length} saved
            </p>
          </div>
        </Link>
      </section>
    </div>
  );
}

function ClipboardIcon() {
  return (
    <svg
      className="w-5 h-5 text-primary"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.75}
        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
      />
    </svg>
  );
}
