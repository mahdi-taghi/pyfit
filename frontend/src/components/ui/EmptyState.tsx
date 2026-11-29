import { ReactNode } from "react";
import Card from "./Card";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export default function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  const defaultIcon = (
    <svg
      className="w-7 h-7 text-muted-foreground"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.75}
        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
      />
    </svg>
  );

  return (
    <Card className="p-8 text-center">
      <div className="space-y-4">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 border border-border flex items-center justify-center">
          {icon || defaultIcon}
        </div>
        <h3 className="text-lg font-semibold font-display text-foreground">
          {title}
        </h3>
        <p className="text-sm text-muted-foreground max-w-xs mx-auto">
          {description}
        </p>
        {action && <div className="pt-1">{action}</div>}
      </div>
    </Card>
  );
}
