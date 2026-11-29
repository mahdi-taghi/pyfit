import { PageHeader, Button } from "@/components/ui";
import type { WorkoutSession } from "@/utils/workoutSessions";

type WorkoutHeaderProps = {
  session: WorkoutSession;
  onFinish: () => void;
};

export function WorkoutHeader({ session, onFinish }: WorkoutHeaderProps) {
  const title = session.workoutDayName || session.planName;
  const started = new Date(session.startTime).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="sticky top-0 z-30 -mx-4 px-4 py-3 sm:-mx-6 sm:px-6 bg-background/90 backdrop-blur-md border-b border-border mb-2">
      <PageHeader
        title={title}
        compact
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            {session.workoutDayName && (
              <span className="truncate max-w-[12rem]">{session.planName}</span>
            )}
            <span className="font-mono tabular-nums">Started {started}</span>
          </span>
        }
      >
        <Button onClick={onFinish} variant="secondary" size="sm">
          Finish
        </Button>
      </PageHeader>
    </div>
  );
}
