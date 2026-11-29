"use client";

import { useState } from "react";
import type { WorkoutSession } from "@/utils/workoutSessions";
import { Card, EmptyState } from "@/components/ui";

// --- Helpers ---
function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysSinceDate(dateStr: string, nowMs: number): number {
  return Math.floor((nowMs - new Date(dateStr).getTime()) / (24 * 60 * 60 * 1000));
}

function getUniqueDates(sessions: WorkoutSession[], completedOnly: boolean): string[] {
  const filtered = completedOnly
    ? sessions.filter((s) => s.endTime)
    : sessions;
  const set = new Set<string>();
  filtered.forEach((s) => {
    const parseDate = (d: string) => {
      const v = d.includes("T") ? d : `${d}T12:00:00`;
      return new Date(v);
    };
    set.add(s.date?.slice(0, 10) ?? parseDate(s.startTime).toISOString().slice(0, 10));
  });
  return Array.from(set).sort();
}

function computeStreaks(dateKeys: string[]): {
  currentStreak: number;
  longestStreak: number;
  avgGapDays: number;
  streakRuns: number[];
} {
  if (dateKeys.length === 0) {
    return { currentStreak: 0, longestStreak: 0, avgGapDays: 0, streakRuns: [] };
  }
  const sorted = [...dateKeys].sort();
  const runs: number[] = [];
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1]).getTime();
    const curr = new Date(sorted[i]).getTime();
    const diffDays = Math.round((curr - prev) / (24 * 60 * 60 * 1000));
    if (diffDays === 1) {
      run++;
    } else {
      runs.push(run);
      run = 1;
    }
  }
  runs.push(run);
  const longestStreak = Math.max(...runs, 0);
  const today = toDateKey(new Date());
  const yesterday = toDateKey(
    new Date(Date.now() - 24 * 60 * 60 * 1000)
  );
  const lastDate = sorted[sorted.length - 1];
  let currentStreak = 0;
  if (
    lastDate &&
    (lastDate === today || lastDate === yesterday)
  ) {
    for (let i = sorted.length - 1; i >= 0; i--) {
      const curr = sorted[i];
      const prev = i === 0 ? null : sorted[i - 1];
      currentStreak++;
      if (prev) {
        const diffDays = Math.round(
          (new Date(curr).getTime() - new Date(prev).getTime()) /
            (24 * 60 * 60 * 1000)
        );
        if (diffDays !== 1) break;
      }
    }
  }
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const diffDays = Math.round(
      (new Date(sorted[i]).getTime() - new Date(sorted[i - 1]).getTime()) /
        (24 * 60 * 60 * 1000)
    );
    gaps.push(diffDays);
  }
  const avgGapDays =
    gaps.length > 0 ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
  return {
    currentStreak,
    longestStreak,
    avgGapDays,
    streakRuns: runs,
  };
}

function dayName(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString("en-US", { weekday: "short" });
}

interface AdherenceSectionProps {
  sessions: WorkoutSession[];
}

export default function AdherenceSection({ sessions }: AdherenceSectionProps) {
  const [referenceTime] = useState(() => Date.now());
  const completed = sessions.filter((s) => s.endTime);
  const abandoned = sessions.filter((s) => !s.endTime);
  const total = sessions.length;
  const completionRatePct =
    total > 0 ? Math.round((completed.length / total) * 100) : 0;
  const completedDates = getUniqueDates(sessions, true);
  const {
    currentStreak,
    longestStreak,
    avgGapDays,
  } = computeStreaks(completedDates);

  // Abandoned by day of week (for pattern)
  const abandonedByDay: Record<string, number> = {};
  ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].forEach(
    (d) => (abandonedByDay[d] = 0)
  );
  abandoned.forEach((s) => {
    const key = s.date?.slice(0, 10) ?? s.startTime?.slice(0, 10);
    if (key) abandonedByDay[dayName(key)]++;
  });
  const maxAbandonedDay = Math.max(...Object.values(abandonedByDay), 1);

  if (total === 0) {
    return (
      <EmptyState
        icon={
          <svg
            className="w-16 h-16 text-muted-foreground/70"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        }
        title="No adherence data yet"
        description="Complete workout sessions for this plan to see completion rate, streaks, and patterns."
      />
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Execution quality and adherence — completion rate, consistency, and abandoned session patterns
      </p>

      {/* 1. Completion rate */}
      <Card className="p-6 hover:border-primary/30 transition-all">
        <div className="flex items-center gap-3 mb-4">
          <div className="bg-primary p-3 rounded-xl">
            <svg
              className="w-6 h-6 text-primary-foreground"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">
              Plan completion rate
            </h3>
            <p className="text-sm text-muted-foreground">
              What % of started sessions were actually completed
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-baseline gap-4">
          <div className="text-4xl font-bold text-foreground">
            {completionRatePct}
            <span className="text-xl font-normal text-muted-foreground">%</span>
          </div>
          <div className="text-sm text-muted-foreground">
            {completed.length} completed of {total} sessions
          </div>
        </div>
        <div className="mt-4 h-3 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all duration-500"
            style={{ width: `${Math.min(100, completionRatePct)}%` }}
          />
        </div>
      </Card>

      {/* 2. Streaks & consistency */}
      <Card className="p-6 hover:border-primary/30 transition-all">
        <div className="flex items-center gap-3 mb-4">
          <div className="bg-primary p-3 rounded-xl">
            <svg
              className="w-6 h-6 text-primary-foreground"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">
              Session spacing & consistency (Streaks)
            </h3>
            <p className="text-sm text-muted-foreground">
              Consecutive days with at least one completed session
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-center">
            <div className="text-2xl font-bold text-primary">
              {currentStreak}
            </div>
            <div className="text-xs text-muted-foreground mt-1">Current streak (days)</div>
          </div>
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-center">
            <div className="text-2xl font-bold text-foreground">
              {longestStreak}
            </div>
            <div className="text-xs text-muted-foreground mt-1">Longest streak</div>
          </div>
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-center">
            <div className="text-2xl font-bold text-foreground">
              {avgGapDays.toFixed(1)}
            </div>
            <div className="text-xs text-muted-foreground mt-1">Avg gap (days)</div>
          </div>
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-center">
            <div className="text-2xl font-bold text-foreground">
              {completedDates.length}
            </div>
            <div className="text-xs text-muted-foreground mt-1">Days with completed session</div>
          </div>
        </div>
      </Card>

      {/* 3. Abandoned / half-finished sessions */}
      <Card className="p-6 hover:border-primary/30 transition-all">
        <div className="flex items-center gap-3 mb-4">
          <div className="bg-gradient-to-br from-amber-500/80 to-orange-500/80 p-3 rounded-xl">
            <svg
              className="w-6 h-6 text-primary-foreground"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">
              Half-finished / abandoned sessions
            </h3>
            <p className="text-sm text-muted-foreground">
              Pattern of sessions started but not finished
            </p>
          </div>
        </div>

        {abandoned.length === 0 ? (
          <p className="text-muted-foreground py-2">
            All started sessions have been completed.
          </p>
        ) : (
          <>
            <div className="mb-4 flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Count:</span>
              <span className="font-semibold text-amber-400/90">
                {abandoned.length} session{abandoned.length !== 1 ? "s" : ""}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Distribution by day of week (which days are abandoned most)
            </p>
            <div className="flex items-end gap-1 h-16 mb-4">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                (day) => (
                  <div
                    key={day}
                    className="flex-1 flex flex-col items-center gap-1"
                  >
                    <div
                      className="w-full rounded-t bg-amber-500/40 min-h-[4px] transition-all"
                      style={{
                        height: `${Math.max(
                          8,
                          (abandonedByDay[day] / maxAbandonedDay) * 48
                        )}px`,
                      }}
                      title={`${day}: ${abandonedByDay[day]}`}
                    />
                    <span className="text-[10px] text-muted-foreground/70">{day}</span>
                  </div>
                )
              )}
            </div>
            <details className="mt-2">
              <summary className="text-sm text-muted-foreground cursor-pointer hover:text-foreground/90">
                List of half-finished sessions
              </summary>
              <ul className="mt-2 space-y-1.5 max-h-48 overflow-y-auto">
                {abandoned
                  .sort(
                    (a, b) =>
                      new Date(b.startTime).getTime() -
                      new Date(a.startTime).getTime()
                  )
                  .slice(0, 20)
                  .map((s) => {
                    const dateStr =
                      s.date?.slice(0, 10) ?? s.startTime?.slice(0, 10);
                    const ago =
                      dateStr != null
                        ? daysSinceDate(dateStr, referenceTime)
                        : null;
                    const agoText =
                      ago != null && !Number.isNaN(ago)
                        ? ` · ${ago} day${ago !== 1 ? "s" : ""} ago`
                        : "";
                    return (
                      <li
                        key={s.id}
                        className="text-sm text-muted-foreground flex justify-between gap-2 py-1 border-b border-border/60 last:border-0"
                      >
                        <span>
                          {s.planName}
                          {s.workoutDayName ? ` · ${s.workoutDayName}` : ""}
                        </span>
                        <span className="text-muted-foreground shrink-0">
                          {dateStr ?? "—"}
                          {agoText}
                        </span>
                      </li>
                    );
                  })}
              </ul>
              {abandoned.length > 20 && (
                <p className="text-xs text-muted-foreground/70 mt-1">
                  and {abandoned.length - 20} more
                </p>
              )}
            </details>
          </>
        )}
      </Card>
    </div>
  );
}
