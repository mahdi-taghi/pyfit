import { WorkoutSession, ExerciseRecord } from "./workoutSessions";

/**
 * Calculate total volume (reps × weight) for a workout session
 */
export function calculateTotalVolume(session: WorkoutSession): number {
  return session.exercises.reduce((total, exercise) => {
    return (
      total +
      exercise.sets.reduce((exTotal, set) => {
        if (set.completed) {
          return exTotal + set.reps * set.weight;
        }
        return exTotal;
      }, 0)
    );
  }, 0);
}

/**
 * Get the number of completed sets in a workout session
 */
export function getCompletedSets(session: WorkoutSession): number {
  return session.exercises.reduce((total, exercise) => {
    return total + exercise.sets.filter((s) => s.completed).length;
  }, 0);
}

/**
 * Get the total number of sets in a workout session (actually recorded)
 */
export function getTotalSets(session: WorkoutSession): number {
  return session.exercises.reduce((total, exercise) => {
    return total + exercise.sets.length;
  }, 0);
}

/**
 * Get the target total sets from the plan (all exercises' targetSets).
 * Used for completion % so that finishing one exercise doesn't show 100%.
 */
export function getTargetTotalSets(session: WorkoutSession): number {
  return session.exercises.reduce((total, exercise) => {
    const target = exercise.targetSets;
    if (typeof target === "number" && target > 0) {
      return total + target;
    }
    return total + exercise.sets.length;
  }, 0);
}

/**
 * Calculate workout duration in minutes
 */
export function calculateDuration(startTime: string, endTime?: string): number | null {
  if (!endTime) return null;
  return Math.round((new Date(endTime).getTime() - new Date(startTime).getTime()) / 60000);
}

/**
 * Get completed sets count for an exercise
 */
export function getExerciseCompletedSets(exercise: ExerciseRecord): number {
  return exercise.sets.filter((s) => s.completed).length;
}
