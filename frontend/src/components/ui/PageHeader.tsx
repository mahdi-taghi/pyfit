interface PageHeaderProps {
  title: string;
  description?: string | React.ReactNode;
  children?: React.ReactNode;
  compact?: boolean;
}

export default function PageHeader({
  title,
  description,
  children,
  compact = false,
}: PageHeaderProps) {
  return (
    <div className="space-y-1 min-w-0">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h1
            className={`font-semibold font-display tracking-tight text-foreground overflow-wrap-anywhere ${
              compact ? "text-base" : "text-xl sm:text-2xl"
            }`}
            style={{ overflowWrap: "anywhere" }}
          >
            {title}
          </h1>
          {description && (
            <div className="text-muted-foreground text-sm mt-1">{description}</div>
          )}
        </div>
        {children && <div className="shrink-0">{children}</div>}
      </div>
    </div>
  );
}
