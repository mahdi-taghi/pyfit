"use client";

import { Card } from "@/components/ui";
import type { Plan } from "@/utils/workoutPlans";
import type { WorkoutSession } from "@/utils/workoutSessions";

interface OverviewSectionProps {
  plan: Plan;
  sessions: WorkoutSession[];
}

export default function OverviewSection({ plan, sessions }: OverviewSectionProps) {
  const planExercises = plan.workoutDays?.flatMap((day) => day.exercises) ?? [];
  const completedSessions = sessions.filter((s) => s.endTime);
  const totalSessions = sessions.length;

  const totalActualVolume = completedSessions.reduce((sum, session) => {
    return (
      sum +
      session.exercises.reduce((exSum, ex) => {
        return (
          exSum +
          (ex.sets || []).reduce((setSum, s) => {
            return setSum + (s.weight ?? 0) * (s.reps ?? 0);
          }, 0)
        );
      }, 0)
    );
  }, 0);

  const totalActualSets = completedSessions.reduce((sum, session) => {
    return (
      sum +
      session.exercises.reduce((exSum, ex) => {
        return exSum + (ex.sets || []).length;
      }, 0)
    );
  }, 0);

  const durationsMs = completedSessions
    .filter((s) => s.startTime && s.endTime)
    .map((s) => new Date(s.endTime!).getTime() - new Date(s.startTime).getTime())
    .filter((d) => d > 0);
  const avgDurationMin =
    durationsMs.length > 0
      ? Math.round(durationsMs.reduce((a, b) => a + b, 0) / durationsMs.length / 60000)
      : 0;

  const workoutDaysCount = plan.workoutDays?.length || 0;

  const statCards = [
    {
      label: "Workout Days",
      value: workoutDaysCount,
      sublabel: `${planExercises.length} exercises`,
    },
    {
      label: "Total Sessions",
      value: totalSessions,
      sublabel: `${completedSessions.length} completed`,
    },
    {
      label: "Total Sets",
      value: totalActualSets,
      sublabel: "across all sessions",
    },
    {
      label: "Total Volume",
      value: `${Math.round(totalActualVolume)} kg`,
      sublabel: avgDurationMin > 0 ? `~${avgDurationMin} min avg` : undefined,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3">
      {statCards.map((stat, index) => (
        <Card key={index} className="p-4">
          <div className="text-2xl font-bold mb-0.5">{stat.value}</div>
          <div className="text-xs text-muted-foreground">{stat.label}</div>
          {stat.sublabel && (
            <div className="text-[10px] text-muted-foreground/70 mt-1">{stat.sublabel}</div>
          )}
        </Card>
      ))}
    </div>
  );
}
