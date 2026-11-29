import { Card, Button } from "@/components/ui";
import type { WorkoutSession } from "@/utils/workoutSessions";

type FinishWorkoutModalProps = {
  isOpen: boolean;
  session: WorkoutSession | null;
  overallScore: number | null;
  onScoreChange: (value: number | null) => void;
  sessionNotes: string;
  onNotesChange: (value: string) => void;
  onClose: () => void;
  onFinalize: () => void;
  isFinishing: boolean;
};

export function FinishWorkoutModal({
  isOpen,
  session,
  overallScore,
  onScoreChange,
  sessionNotes,
  onNotesChange,
  onClose,
  onFinalize,
  isFinishing,
}: FinishWorkoutModalProps) {
  if (!isOpen || !session) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center px-0 sm:px-4 py-0 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="finish-workout-title"
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={isFinishing ? undefined : onClose}
      />
      <Card className="z-10 w-full max-w-lg rounded-t-2xl sm:rounded-2xl border-b-0 sm:border-b">
        <div className="relative p-5 sm:p-6 space-y-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={isFinishing}
            className="absolute right-4 top-4 min-h-10 min-w-10 rounded-xl border border-border bg-muted/40 text-muted-foreground hover:text-foreground disabled:opacity-40 inline-flex items-center justify-center"
            aria-label="Close"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <div className="space-y-1.5 pr-10">
            <h3
              id="finish-workout-title"
              className="text-xl font-semibold font-display text-foreground"
            >
              Finish session
            </h3>
            <p className="text-sm text-muted-foreground">
              Optional score and notes — then lock this workout.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="workout-score" className="text-sm font-medium text-foreground">
              Score (optional)
            </label>
            <select
              id="workout-score"
              value={overallScore === null ? "" : overallScore.toString()}
              onChange={(e) => {
                const value = e.target.value;
                onScoreChange(value ? parseInt(value, 10) : null);
              }}
              className="input-field"
            >
              <option value="">Skip score</option>
              {Array.from({ length: 10 }, (_, idx) => idx + 1).map((scoreOption) => (
                <option key={scoreOption} value={scoreOption} className="text-background">
                  {scoreOption} / 10
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="workout-notes" className="text-sm font-medium text-foreground">
              Notes
            </label>
            <textarea
              id="workout-notes"
              value={sessionNotes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="How did it feel? Cues for next time?"
              className="input-field min-h-[100px] py-3"
            />
          </div>

          <Button type="button" fullWidth size="lg" onClick={onFinalize} disabled={isFinishing}>
            {isFinishing ? "Saving…" : "Finish workout"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
