"use client";

import { useState } from "react";
import { ChevronDown, Dumbbell, Layers, Play, Weight } from "lucide-react";
import type { WorkoutDay } from "@/utils/workoutPlans";
import { Card, Button } from "@/components/ui";
import PlanExerciseItem from "./PlanExerciseItem";

const INITIAL_VISIBLE = 5;

type WorkoutDayCardProps = {
  workoutDay: WorkoutDay;
  dayIndex: number;
  onStart: () => void;
};

export default function WorkoutDayCard({ workoutDay, dayIndex, onStart }: WorkoutDayCardProps) {
  const [expanded, setExpanded] = useState(false);

  const totalSets = workoutDay.exercises.reduce((sum, ex) => sum + ex.sets, 0);
  const totalVolume = workoutDay.exercises.reduce(
    (sum, ex) => sum + ex.sets * ex.reps * ex.weight,
    0
  );
  const hasMore = workoutDay.exercises.length > INITIAL_VISIBLE;
  const visibleExercises =
    expanded || !hasMore
      ? workoutDay.exercises
      : workoutDay.exercises.slice(0, INITIAL_VISIBLE);

  return (
    <Card className="overflow-hidden">
      <div className="h-1 bg-primary/70" />

      <div className="p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex items-center gap-2">
              <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-primary">
                Day {dayIndex + 1}
              </span>
            </div>
            <h3 className="text-lg font-semibold text-foreground sm:text-xl">{workoutDay.name}</h3>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-border bg-muted/40 px-2.5 py-1.5">
              <Dumbbell className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-semibold">{workoutDay.exercises.length}</span>
              <span className="text-[10px] text-muted-foreground">exercises</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-border bg-muted/40 px-2.5 py-1.5">
              <Layers className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-semibold">{totalSets}</span>
              <span className="text-[10px] text-muted-foreground">sets</span>
            </div>
            {totalVolume > 0 && (
              <div className="flex items-center gap-1.5 rounded-xl border border-border bg-muted/40 px-2.5 py-1.5">
                <Weight className="h-3.5 w-3.5 text-primary" />
                <span className="text-xs font-semibold">{Math.round(totalVolume)}</span>
                <span className="text-[10px] text-muted-foreground">kg vol</span>
              </div>
            )}
          </div>
        </div>

        <div className="mb-4 rounded-xl border border-border bg-muted/20 p-3 sm:p-4">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Exercise list
          </p>
          <div>
            {visibleExercises.map((exercise, exIndex) => (
              <PlanExerciseItem
                key={`${exercise.name}-${exIndex}`}
                exercise={exercise}
                index={exIndex}
                isLast={exIndex === visibleExercises.length - 1 && !hasMore}
              />
            ))}
          </div>

          {hasMore && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
            >
              {expanded
                ? "Show less"
                : `Show ${workoutDay.exercises.length - INITIAL_VISIBLE} more exercises`}
              <ChevronDown
                className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
              />
            </button>
          )}
        </div>

        <Button onClick={onStart} fullWidth className="flex items-center justify-center gap-2">
          <Play className="h-4 w-4 fill-current" />
          Start {workoutDay.name}
        </Button>
      </div>
    </Card>
  );
}
