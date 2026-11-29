import { Dumbbell, Repeat, Weight } from "lucide-react";
import type { Exercise } from "@/utils/workoutPlans";

type PlanExerciseItemProps = {
  exercise: Exercise;
  index: number;
  isLast: boolean;
};

function formatSetsLabel(exercise: Exercise) {
  return exercise.setsRange?.trim() || `${exercise.sets}`;
}

function formatRepsLabel(exercise: Exercise) {
  return exercise.repsRange?.trim() || `${exercise.reps}`;
}

function getSetCount(exercise: Exercise) {
  const range = exercise.setsRange?.trim();
  if (range) {
    const match = range.match(/(\d+)/);
    if (match) return Math.min(parseInt(match[1], 10), 8);
  }
  return Math.min(exercise.sets, 8);
}

export default function PlanExerciseItem({ exercise, index, isLast }: PlanExerciseItemProps) {
  const setsLabel = formatSetsLabel(exercise);
  const repsLabel = formatRepsLabel(exercise);
  const setDots = getSetCount(exercise);

  return (
    <div className="relative flex gap-3">
      {!isLast && (
        <span
          aria-hidden
          className="absolute left-[15px] top-9 bottom-0 w-px bg-border"
        />
      )}

      <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-xs font-bold text-primary">
        {index + 1}
      </div>

      <div
        className={`min-w-0 flex-1 rounded-xl border border-border bg-background/40 p-3 transition-colors hover:border-primary/25 hover:bg-background/60 ${
          isLast ? "" : "mb-2"
        }`}
      >
        <h4 className="font-medium text-foreground leading-snug">{exercise.name}</h4>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            <Repeat className="h-3 w-3 text-primary" />
            {setsLabel} sets
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            <Dumbbell className="h-3 w-3 text-primary" />
            {repsLabel} reps
          </span>
          {exercise.weight > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
              <Weight className="h-3 w-3" />
              {exercise.weight} kg
            </span>
          )}
        </div>

        <div className="mt-2.5 flex items-center gap-1" aria-label={`${setsLabel} sets planned`}>
          {Array.from({ length: setDots }).map((_, dotIndex) => (
            <span
              key={dotIndex}
              className="h-1.5 flex-1 max-w-6 rounded-full bg-primary/25"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
