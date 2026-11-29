import { Card, Button } from "@/components/ui";
import { ExerciseNameInput } from "@/components/workout/ExerciseNameInput";

type ExerciseManagementCardProps = {
  newExerciseName: string;
  onExerciseNameChange: (value: string) => void;
  onAddExercise: () => void;
  workoutLabel: string;
};

export function ExerciseManagementCard({
  newExerciseName,
  onExerciseNameChange,
  onAddExercise,
  workoutLabel,
}: ExerciseManagementCardProps) {
  return (
    <Card className="p-4 space-y-3 overflow-visible">
      <div>
        <h2 className="text-base font-semibold font-display text-foreground">
          Exercises
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Customize {workoutLabel} — changes stay on this session only.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <ExerciseNameInput
          value={newExerciseName}
          onChange={onExerciseNameChange}
          placeholder="Add exercise"
          inputClassName="input-field flex-1"
          containerClassName="flex-1"
        />
        <Button
          type="button"
          onClick={onAddExercise}
          disabled={!newExerciseName.trim()}
          className="w-full sm:w-auto shrink-0"
        >
          Add
        </Button>
      </div>
    </Card>
  );
}
