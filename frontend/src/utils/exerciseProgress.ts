import { WorkoutSession, ExerciseRecord, SetRecord } from "./workoutSessions";

export interface ExerciseDataPoint {
  date: string; // ISO date YYYY-MM-DD
  sessionId: string;
  maxWeight: number;
  volume: number; // sum of (sets × reps × weight)
  avgReps: number;
  setCount: number;
}

export interface ExerciseProgress {
  exerciseName: string;
  dataPoints: ExerciseDataPoint[];
  /** Percentage change in max weight over last 3 months (positive = stronger) */
  strengthChangePercent: number | null;
  /** Percentage change in volume over last 3 months */
  volumeChangePercent: number | null;
  /** Human-readable period label */
  periodLabel: string;
}

/**
 * Extract per-session stats for one exercise from a session.
 */
function getExerciseStatsFromSession(
  session: WorkoutSession,
  exercise: ExerciseRecord
): { maxWeight: number; volume: number; totalReps: number; setCount: number } {
  const sets: SetRecord[] = exercise.sets || [];
  let maxWeight = 0;
  let volume = 0;
  let totalReps = 0;

  for (const s of sets) {
    const w = s.weight ?? 0;
    const r = s.reps ?? 0;
    if (w > maxWeight) maxWeight = w;
    volume += w * r;
    totalReps += r;
  }

  return {
    maxWeight,
    volume,
    totalReps,
    setCount: sets.length,
  };
}

/**
 * Normalize exercise name for grouping (trim, optional lowercase).
 * Keep display name as first seen or most frequent.
 */
function normalizeExerciseKey(name: string): string {
  return name.trim();
}

/**
 * Get all completed sessions and build per-exercise progress over time.
 */
export function computeExerciseProgress(
  sessions: WorkoutSession[],
  options?: { lastDays?: number }
): ExerciseProgress[] {
  const lastDays = options?.lastDays ?? 90;
  const now = new Date();
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - lastDays);

  // Only completed sessions (have endTime) and within range
  const completed = sessions.filter((s) => {
    if (!s.endTime) return false;
    const d = new Date(s.date || s.startTime);
    return d >= cutoff && d <= now;
  });

  // Group by exercise name: exerciseKey -> { displayName, points: ExerciseDataPoint[] }
  const byExercise = new Map<
    string,
    { displayName: string; points: ExerciseDataPoint[] }
  >();

  for (const session of completed) {
    const sessionDate = (session.date || session.startTime || "").toString().split("T")[0];
    if (!session.exercises?.length) continue;

    for (const ex of session.exercises) {
      const name = (ex.exerciseName ?? (ex as unknown as { exercise_name?: string }).exercise_name ?? "").trim();
      if (!name) continue;

      const key = normalizeExerciseKey(name);
      const { maxWeight, volume, totalReps, setCount } = getExerciseStatsFromSession(session, ex);
      const avgReps = setCount > 0 ? totalReps / setCount : 0;

      const point: ExerciseDataPoint = {
        date: sessionDate,
        sessionId: session.id,
        maxWeight,
        volume,
        avgReps: Math.round(avgReps * 10) / 10,
        setCount,
      };

      if (!byExercise.has(key)) {
        byExercise.set(key, { displayName: name, points: [] });
      }
      const entry = byExercise.get(key)!;
      entry.points.push(point);
    }
  }

  const result: ExerciseProgress[] = [];

  for (const [, { displayName, points }] of byExercise.entries()) {
    // Sort by date
    points.sort((a, b) => a.date.localeCompare(b.date));

    // Dedupe by date: if same exercise appears twice in one day (e.g. two sessions), take max
    const byDate = new Map<string, ExerciseDataPoint>();
    for (const p of points) {
      const existing = byDate.get(p.date);
      if (!existing || p.maxWeight > existing.maxWeight || p.volume > existing.volume) {
        byDate.set(p.date, p);
      }
    }
    const sortedPoints = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));

    // Last 3 months change: compare first 30 days vs last 30 days of data
    let strengthChangePercent: number | null = null;
    let volumeChangePercent: number | null = null;
    const periodLabel = "Last 3 months";

    if (sortedPoints.length >= 2) {
      const mid = Math.floor(sortedPoints.length / 2);
      const firstHalf = sortedPoints.slice(0, mid);
      const secondHalf = sortedPoints.slice(mid);

      const avgMaxFirst = firstHalf.reduce((s, p) => s + p.maxWeight, 0) / firstHalf.length;
      const avgMaxSecond = secondHalf.reduce((s, p) => s + p.maxWeight, 0) / secondHalf.length;
      const avgVolFirst = firstHalf.reduce((s, p) => s + p.volume, 0) / firstHalf.length;
      const avgVolSecond = secondHalf.reduce((s, p) => s + p.volume, 0) / secondHalf.length;

      if (avgMaxFirst > 0) {
        strengthChangePercent = Math.round(((avgMaxSecond - avgMaxFirst) / avgMaxFirst) * 100);
      }
      if (avgVolFirst > 0) {
        volumeChangePercent = Math.round(((avgVolSecond - avgVolFirst) / avgVolFirst) * 100);
      }
    }

    result.push({
      exerciseName: displayName,
      dataPoints: sortedPoints,
      strengthChangePercent,
      volumeChangePercent,
      periodLabel,
    });
  }

  // Sort by exercise name
  result.sort((a, b) => a.exerciseName.localeCompare(b.exerciseName));
  return result;
}
