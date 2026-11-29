import {
  WorkoutSession,
  SetRecord,
} from "./workoutSessions";

/** Parsed rep range: e.g. "6-8" -> { min: 6, max: 8 } */
function parseRepsRange(
  range: string | undefined | null
): { min: number; max: number } | null {
  if (!range || typeof range !== "string") return null;
  const s = range.trim();
  if (!s) return null;
  const match = s.match(/^(\d+)\s*-\s*(\d+)$/);
  if (match) {
    const min = parseInt(match[1], 10);
    const max = parseInt(match[2], 10);
    if (Number.isFinite(min) && Number.isFinite(max) && min <= max)
      return { min, max };
  }
  const single = parseInt(s, 10);
  if (Number.isFinite(single)) return { min: single, max: single };
  return null;
}

/** Epley formula: e1RM ≈ weight × (1 + reps/30). Valid for reps 1–12. */
export function calculateE1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps < 1) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export interface BestSet {
  reps: number;
  weight: number;
  volume: number;
  e1RM: number;
  date: string;
  sessionId: string;
}

export interface VolumePerWeek {
  weekLabel: string;  // e.g. "2025-01-06" (Monday date)
  weekStart: string;
  volume: number;
}

export interface RangeCompliance {
  percent: number;
  inRange: number;
  total: number;
  rangeLabel: string;
}

export interface ProgressionSuggestion {
  action: "increase_weight" | "decrease_weight" | "decrease_sets" | null;
  message: string;
}

/** Per-session data point for charts (max weight, volume per session) */
export interface ExerciseDataPoint {
  date: string;
  sessionId: string;
  maxWeight: number;
  volume: number;
  avgReps: number;
  setCount: number;
}

export interface ExerciseAnalysis {
  exerciseName: string;
  bestSet: BestSet | null;
  volumePerWeek: VolumePerWeek[];
  dataPoints: ExerciseDataPoint[];
  avgWeight: number;
  totalReps: number;
  rangeCompliance: RangeCompliance | null;
  progressionSuggestion: ProgressionSuggestion | null;
  strengthChangePercent: number | null;
  volumeChangePercent: number | null;
  periodLabel: string;
}

function normalizeExerciseKey(name: string): string {
  return name.trim();
}

/** Get Monday of week as YYYY-MM-DD for grouping */
function getWeekKey(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return d.toISOString().split("T")[0];
}

const SUGGESTED_WEIGHT_DELTA = 2.5;

/**
 * Compute detailed per-exercise analysis:
 * - Best set (by e1RM)
 * - Volume per week and changes
 * - Range compliance (when targetRepsRange is defined)
 * - Progression suggestion (add/reduce weight based on rep range)
 */
export function computeExerciseAnalysis(
  sessions: WorkoutSession[],
  options?: { lastDays?: number }
): ExerciseAnalysis[] {
  const lastDays = options?.lastDays ?? 90;
  const now = new Date();
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - lastDays);

  const completed = sessions.filter((s) => {
    if (!s.endTime) return false;
    const d = new Date(s.date || s.startTime);
    return d >= cutoff && d <= now;
  });

  type Agg = {
    displayName: string;
    allSets: { reps: number; weight: number; date: string; sessionId: string }[];
    volumeByWeek: Map<string, number>;
    rangeChecks: { inRange: number; total: number; rangeLabel: string }[];
    sessionsWithRange: { date: string; aboveRange: boolean; belowRange: boolean; repsPerSet: number[] }[];
    volumePoints: {
      date: string;
      sessionId: string;
      volume: number;
      maxWeight: number;
      totalReps: number;
      setCount: number;
    }[];
  };

  const byExercise = new Map<string, Agg>();

  for (const session of completed) {
    const sessionDate = (session.date || session.startTime || "")
      .toString()
      .split("T")[0];
    if (!session.exercises?.length) continue;

    for (const ex of session.exercises) {
      const name = (
        ex.exerciseName ??
        (ex as unknown as { exercise_name?: string }).exercise_name ??
        ""
      ).trim();
      if (!name) continue;

      const key = normalizeExerciseKey(name);
      if (!byExercise.has(key)) {
        byExercise.set(key, {
          displayName: name,
          allSets: [],
          volumeByWeek: new Map(),
          rangeChecks: [],
          sessionsWithRange: [],
          volumePoints: [],
        });
      }
      const entry = byExercise.get(key)!;

      const sets: SetRecord[] = ex.sets || [];
      let sessionVolume = 0;
      let maxWeight = 0;
      const repsPerSet: number[] = [];
      const repsRange = parseRepsRange(
        ex.targetRepsRange ?? (ex as { target_reps_range?: string }).target_reps_range
      );
      let inRangeCount = 0;
      let totalWithRange = 0;

      for (const s of sets) {
        const w = s.weight ?? 0;
        const r = s.reps ?? 0;
        if (w > maxWeight) maxWeight = w;
        const vol = w * r;
        sessionVolume += vol;
        entry.allSets.push({
          reps: r,
          weight: w,
          date: sessionDate,
          sessionId: session.id,
        });
        repsPerSet.push(r);

        if (repsRange && r > 0) {
          totalWithRange++;
          if (r >= repsRange.min && r <= repsRange.max) inRangeCount++;
        }
      }

      const weekKey = getWeekKey(sessionDate);
      const prev = entry.volumeByWeek.get(weekKey) ?? 0;
      entry.volumeByWeek.set(weekKey, prev + sessionVolume);

      const totalReps = repsPerSet.reduce((a, b) => a + b, 0);
      const setCount = repsPerSet.length;
      entry.volumePoints.push({
        date: sessionDate,
        sessionId: session.id,
        volume: sessionVolume,
        maxWeight,
        totalReps,
        setCount,
      });

      if (repsRange && totalWithRange > 0) {
        entry.rangeChecks.push({
          inRange: inRangeCount,
          total: totalWithRange,
          rangeLabel: `${repsRange.min}-${repsRange.max}`,
        });
      }

      if (repsRange && repsPerSet.length > 0) {
        const allAbove = repsPerSet.every((r) => r > repsRange.max);
        const anyBelow = repsPerSet.some((r) => r < repsRange.min);
        entry.sessionsWithRange.push({
          date: sessionDate,
          aboveRange: allAbove,
          belowRange: anyBelow,
          repsPerSet,
        });
      }
    }
  }

  const result: ExerciseAnalysis[] = [];

  for (const [, agg] of byExercise.entries()) {
    agg.volumePoints.sort((a, b) => a.date.localeCompare(b.date));

    // Dedupe by date: if same exercise twice in one day, take max
    const byDate = new Map<
      string,
      (typeof agg.volumePoints)[0]
    >();
    for (const p of agg.volumePoints) {
      const existing = byDate.get(p.date);
      if (
        !existing ||
        p.maxWeight > existing.maxWeight ||
        p.volume > existing.volume
      ) {
        byDate.set(p.date, p);
      }
    }
    const dataPoints: ExerciseDataPoint[] = Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((p) => ({
        date: p.date,
        sessionId: p.sessionId,
        maxWeight: p.maxWeight,
        volume: p.volume,
        avgReps: p.setCount > 0 ? Math.round((p.totalReps / p.setCount) * 10) / 10 : 0,
        setCount: p.setCount,
      }));

    let bestSet: BestSet | null = null;
    for (const s of agg.allSets) {
      if (s.weight <= 0 || s.reps < 1) continue;
      const e1RM = calculateE1RM(s.weight, s.reps);
      const vol = s.weight * s.reps;
      if (
        !bestSet ||
        e1RM > bestSet.e1RM ||
        (e1RM === bestSet.e1RM && vol > bestSet.volume)
      ) {
        bestSet = {
          reps: s.reps,
          weight: s.weight,
          volume: vol,
          e1RM,
          date: s.date,
          sessionId: s.sessionId,
        };
      }
    }

    const volumePerWeek: VolumePerWeek[] = Array.from(
      agg.volumeByWeek.entries()
    ).map(([weekLabel, volume]) => ({
      weekLabel,
      weekStart: weekLabel,
      volume,
    }));
    volumePerWeek.sort((a, b) => a.weekLabel.localeCompare(b.weekLabel));

    let rangeCompliance: RangeCompliance | null = null;
    if (agg.rangeChecks.length > 0) {
      const totalIn = agg.rangeChecks.reduce((s, c) => s + c.inRange, 0);
      const totalAll = agg.rangeChecks.reduce((s, c) => s + c.total, 0);
      const rangeLabel =
        agg.rangeChecks[agg.rangeChecks.length - 1]?.rangeLabel ?? "";
      rangeCompliance = {
        percent: totalAll > 0 ? Math.round((totalIn / totalAll) * 100) : 0,
        inRange: totalIn,
        total: totalAll,
        rangeLabel,
      };
    }

    let progressionSuggestion: ProgressionSuggestion | null = null;
    agg.sessionsWithRange.sort((a, b) => a.date.localeCompare(b.date));
    if (agg.sessionsWithRange.length >= 2) {
      const last2 = agg.sessionsWithRange.slice(-2);
      const bothAbove = last2.every((s) => s.aboveRange);
      const lastBelow = last2[last2.length - 1]?.belowRange ?? false;

      if (bothAbove) {
        progressionSuggestion = {
          action: "increase_weight",
          message: `2 sessions in a row above rep range → add +${SUGGESTED_WEIGHT_DELTA} kg`,
        };
      } else if (lastBelow) {
        progressionSuggestion = {
          action: "decrease_weight",
          message: `Below rep range last session → reduce weight by ${SUGGESTED_WEIGHT_DELTA} kg or do 1 fewer set`,
        };
      }
    }

    let strengthChangePercent: number | null = null;
    let volumeChangePercent: number | null = null;
    const periodLabel = "Last 3 months";

    if (dataPoints.length >= 2) {
      const mid = Math.floor(dataPoints.length / 2);
      const firstHalf = dataPoints.slice(0, mid);
      const secondHalf = dataPoints.slice(mid);
      const avgMaxFirst =
        firstHalf.reduce((s, p) => s + p.maxWeight, 0) / firstHalf.length;
      const avgMaxSecond =
        secondHalf.reduce((s, p) => s + p.maxWeight, 0) / secondHalf.length;
      const avgVolFirst =
        firstHalf.reduce((s, p) => s + p.volume, 0) / firstHalf.length;
      const avgVolSecond =
        secondHalf.reduce((s, p) => s + p.volume, 0) / secondHalf.length;

      if (avgMaxFirst > 0) {
        strengthChangePercent = Math.round(
          ((avgMaxSecond - avgMaxFirst) / avgMaxFirst) * 100
        );
      }
      if (avgVolFirst > 0) {
        volumeChangePercent = Math.round(
          ((avgVolSecond - avgVolFirst) / avgVolFirst) * 100
        );
      }
    }

    const totalWeight = agg.allSets.reduce((s, x) => s + x.weight, 0);
    const totalReps = agg.allSets.reduce((s, x) => s + x.reps, 0);
    const setCount = agg.allSets.length;
    const avgWeight =
      setCount > 0 ? Math.round((totalWeight / setCount) * 10) / 10 : 0;

    result.push({
      exerciseName: agg.displayName,
      bestSet,
      volumePerWeek,
      dataPoints,
      avgWeight,
      totalReps,
      rangeCompliance,
      progressionSuggestion,
      strengthChangePercent,
      volumeChangePercent,
      periodLabel,
    });
  }

  result.sort((a, b) => a.exerciseName.localeCompare(b.exerciseName));
  return result;
}
