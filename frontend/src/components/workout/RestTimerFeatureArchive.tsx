"use client";

/**
 * Placeholder component to preserve the previous rest timer implementation.
 * The app no longer uses rest timers, but this archive keeps the original code
 * within the repository so it can be revived without digging through history.
 */
export function RestTimerFeatureArchive() {
  return null;
}

/*
// Constants
const DEFAULT_REST_SECONDS = 60;
const MIN_REST_SECONDS = 10;

// State
const [restDurationInputs, setRestDurationInputs] = useState<Record<number, string>>({});
const [restTimer, setRestTimer] = useState({
  exerciseIndex: null as number | null,
  remaining: 0,
  duration: 0,
  isRunning: false,
});
const restTimerRef = useRef<NodeJS.Timeout | null>(null);

// Defaults bootstrap
const restDefaults: Record<number, string> = {};
workoutSession.exercises.forEach((exercise, index) => {
  if (typeof exercise.targetRestSeconds === "number" && exercise.targetRestSeconds > 0) {
    restDefaults[index] = exercise.targetRestSeconds.toString();
  }
});
setRestDurationInputs(restDefaults);

// Helpers
const formatRestTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const secs = Math.max(0, seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${secs}`;
};

const handleRestDurationChange = (exerciseIndex: number, value: string) => {
  setRestDurationInputs((prev) => ({
    ...prev,
    [exerciseIndex]: value,
  }));
};

const startRestTimer = (exerciseIndex: number) => {
  const planRest = session?.exercises?.[exerciseIndex]?.targetRestSeconds;
  const fallbackValue =
    typeof planRest === "number" && planRest > 0
      ? planRest.toString()
      : DEFAULT_REST_SECONDS.toString();
  const storedValue = restDurationInputs[exerciseIndex];
  const rawValue =
    storedValue && storedValue !== "" ? storedValue : fallbackValue;
  const parsed = parseInt(rawValue, 10);
  const sanitized = Number.isFinite(parsed)
    ? Math.max(MIN_REST_SECONDS, parsed)
    : DEFAULT_REST_SECONDS;

  if (restTimerRef.current) {
    clearInterval(restTimerRef.current);
    restTimerRef.current = null;
  }

  setRestDurationInputs((prev) => ({
    ...prev,
    [exerciseIndex]: sanitized.toString(),
  }));

  setRestTimer({
    exerciseIndex,
    remaining: sanitized,
    duration: sanitized,
    isRunning: true,
  });
};

const stopRestTimer = () => {
  if (restTimerRef.current) {
    clearInterval(restTimerRef.current);
    restTimerRef.current = null;
  }
  setRestTimer({
    exerciseIndex: null,
    remaining: 0,
    duration: 0,
    isRunning: false,
  });
};

useEffect(() => {
  if (!restTimer.isRunning || restTimer.exerciseIndex === null) {
    if (restTimerRef.current) {
      clearInterval(restTimerRef.current);
      restTimerRef.current = null;
    }
    return;
  }

  restTimerRef.current = setInterval(() => {
    setRestTimer((prev) => {
      if (!prev.isRunning) {
        return prev;
      }
      if (prev.remaining <= 1) {
        if (restTimerRef.current) {
          clearInterval(restTimerRef.current);
          restTimerRef.current = null;
        }
        return {
          ...prev,
          remaining: 0,
          isRunning: false,
        };
      }
      return {
        ...prev,
        remaining: prev.remaining - 1,
      };
    });
  }, 1000);

  return () => {
    if (restTimerRef.current) {
      clearInterval(restTimerRef.current);
      restTimerRef.current = null;
    }
  };
}, [restTimer.isRunning, restTimer.exerciseIndex]);

useEffect(() => {
  return () => {
    if (restTimerRef.current) {
      clearInterval(restTimerRef.current);
    }
  };
}, []);

// Exercise UI segment
{recommendedRestSeconds && (
  <p className="text-[11px] text-muted-foreground/70 mt-1">
    Suggested: {recommendedRestSeconds} sec from your plan
  </p>
)}
<div className="flex flex-col gap-3 sm:flex-row">
  <div className="flex-1">
    <label className="block text-xs text-muted-foreground mb-1">
      Rest duration (seconds)
    </label>
    <input
      type="number"
      min={MIN_REST_SECONDS}
      value={restInputValue}
      onChange={(e) => handleRestDurationChange(exerciseIndex, e.target.value)}
      className="w-full rounded-lg border border-border bg-muted/40 px-3 py-2 text-foreground placeholder:text-foreground/30 focus:border-primary/50 focus:outline-none"
    />
  </div>
  <div className="flex gap-2">
    <Button
      type="button"
      size="sm"
      onClick={() => startRestTimer(exerciseIndex)}
      disabled={restTimer.isRunning && timerExerciseMatch}
      className="flex-1"
    >
      {restTimer.isRunning && timerExerciseMatch ? "Counting..." : "Start timer"}
    </Button>
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={stopRestTimer}
      disabled={!restTimer.isRunning && restTimer.exerciseIndex === null}
    >
      Reset
    </Button>
  </div>
</div>
{timerExerciseMatch && restTimer.duration > 0 && (
  <div className="rounded-lg border border-border bg-black/30 px-4 py-3">
    <div className="flex items-center justify-between text-foreground">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        Time remaining
      </span>
      <span className="text-2xl font-mono">
        {formatRestTime(restTimer.remaining)}
      </span>
    </div>
    {restTimer.remaining === 0 && !restTimer.isRunning && (
      <p className="mt-2 text-xs text-primary">Rest complete. Ready for the next set!</p>
    )}
  </div>
)}
*/
