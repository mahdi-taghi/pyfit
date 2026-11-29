"use client";

interface ProgressStepsProps {
  steps: string[];
  activeIndex: number;
}

export function ProgressSteps({ steps, activeIndex }: ProgressStepsProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-surface px-5 py-6">
      <div className="relative space-y-4">
        <div className="flex items-center">
          {steps.map((_, index) => {
            const state =
              index < activeIndex
                ? "completed"
                : index === activeIndex
                  ? "active"
                  : "upcoming";
            const isLast = index === steps.length - 1;
            const circleClasses =
              state === "completed"
                ? "bg-primary text-primary-foreground"
                : state === "active"
                  ? "border border-primary bg-surface text-foreground"
                  : "border border-border bg-surface text-muted-foreground";

            return (
              <div key={index} className="flex items-center flex-1 min-w-0">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-semibold font-display text-sm transition-colors ${circleClasses}`}
                >
                  {state === "completed" ? (
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    index + 1
                  )}
                </div>
                {!isLast && (
                  <div
                    className={`mx-2 h-0.5 flex-1 rounded-full transition-colors ${
                      index < activeIndex ? "bg-primary" : "bg-border"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
        <div
          className="grid text-center text-[10px] font-semibold font-display uppercase tracking-wider text-muted-foreground"
          style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
        >
          {steps.map((label, index) => (
            <span
              key={label}
              className={
                index === activeIndex
                  ? "text-foreground"
                  : index < activeIndex
                    ? "text-primary"
                    : ""
              }
            >
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
