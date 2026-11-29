"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import {
  getWorkoutSessions,
  deleteWorkoutSession,
  type WorkoutSession,
} from "@/utils/workoutSessions";
import { Card, PageHeader, EmptyState, Button, LoadingSpinner } from "@/components/ui";
import {
  calculateTotalVolume,
  getCompletedSets,
  getTotalSets,
  getTargetTotalSets,
  calculateDuration,
} from "@/utils/workoutCalculations";

export default function HistoryPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [filter, setFilter] = useState<"all" | "active" | "completed">("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSessions();
  }, []);

  const loadSessions = async () => {
    try {
      setLoading(true);
      const allSessions = await getWorkoutSessions();
      const sorted = allSessions.sort(
        (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
      );
      setSessions(sorted);
    } catch (error) {
      console.error("Error loading sessions:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this workout session?")) {
      try {
        await deleteWorkoutSession(sessionId);
        await loadSessions();
      } catch (error) {
        console.error("Error deleting session:", error);
        alert("Failed to delete session");
      }
    }
  };

  const filteredSessions = sessions.filter((session) => {
    if (filter === "active") return !session.endTime;
    if (filter === "completed") return !!session.endTime;
    return true;
  });

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    });
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const tabs = [
    { id: "all" as const, label: "All", count: sessions.length },
    {
      id: "active" as const,
      label: "Active",
      count: sessions.filter((s) => !s.endTime).length,
    },
    {
      id: "completed" as const,
      label: "Done",
      count: sessions.filter((s) => !!s.endTime).length,
    },
  ];

  return (
    <div className="relative px-5 pt-12 pb-8 space-y-6">
      <AppHeader />
      <PageHeader title="History" description="Your workout sessions" compact />

      <div className="flex gap-2 overflow-x-auto scrollbar-hide">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`shrink-0 flex items-center gap-2 px-4 h-10 rounded-full text-sm font-medium transition ${
              filter === tab.id
                ? "bg-primary text-primary-foreground"
                : "bg-surface border border-border text-foreground"
            }`}
          >
            {tab.label}
            {tab.count > 0 && (
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full ${
                  filter === tab.id ? "bg-primary-foreground/20" : "bg-muted"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {filteredSessions.length === 0 ? (
        <EmptyState
          title={filter === "all" ? "No workout history" : `No ${filter} workouts`}
          description={
            filter === "all"
              ? "Start a workout to see your sessions here"
              : `You don't have any ${filter} sessions yet`
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredSessions.map((session) => {
            const isActive = !session.endTime;
            const totalVolume = calculateTotalVolume(session);
            const completedSets = getCompletedSets(session);
            const totalSets = getTotalSets(session);
            const targetTotalSets = getTargetTotalSets(session);
            const denominator = targetTotalSets > 0 ? targetTotalSets : totalSets;
            const duration = calculateDuration(session.startTime, session.endTime);
            const completionRate =
              denominator > 0 ? Math.round((completedSets / denominator) * 100) : 0;

            return (
              <Card
                key={session.id}
                className="p-4 cursor-pointer hover:border-primary/40"
                onClick={() =>
                  !isActive && router.push(`/app/history/${session.id}`)
                }
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold truncate">{session.planName}</h3>
                      {isActive && (
                        <span className="text-[10px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full shrink-0">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(session.startTime)} · {formatTime(session.startTime)}
                      {duration ? ` · ${duration} min` : ""}
                    </p>
                  </div>
                  <button
                    onClick={(e) => handleDelete(session.id, e)}
                    className="rounded-full p-2 text-destructive hover:bg-destructive/10 shrink-0"
                    aria-label="Delete session"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {denominator > 0 && (
                  <div className="mb-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                        Completion
                      </span>
                      <span className="text-xs font-semibold">{completionRate}%</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${completionRate}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 mb-3">
                  <div className="rounded-xl border border-border bg-background/50 p-2 text-center">
                    <p className="text-[10px] text-muted-foreground">Sets</p>
                    <p className="text-sm font-bold">
                      {completedSets}/{totalSets}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-background/50 p-2 text-center">
                    <p className="text-[10px] text-muted-foreground">Volume</p>
                    <p className="text-sm font-bold">{Math.round(totalVolume)} kg</p>
                  </div>
                  <div className="rounded-xl border border-border bg-background/50 p-2 text-center">
                    <p className="text-[10px] text-muted-foreground">Exercises</p>
                    <p className="text-sm font-bold">{session.exercises.length}</p>
                  </div>
                </div>

                {isActive ? (
                  <Button
                    fullWidth
                    size="sm"
                    onClick={() => router.push(`/app/workout/${session.id}`)}
                  >
                    Continue Workout
                  </Button>
                ) : (
                  <Button
                    fullWidth
                    size="sm"
                    variant="outline"
                    onClick={() => router.push(`/app/history/${session.id}`)}
                  >
                    View Details
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
