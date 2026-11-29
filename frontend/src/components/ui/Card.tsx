import { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
  variant?: "default" | "highlight" | "surface";
  onClick?: () => void;
}

export default function Card({
  children,
  className = "",
  variant = "default",
  onClick,
}: CardProps) {
  const variantClasses = {
    default: "bg-surface border-border hover:border-primary/25",
    highlight: "bg-primary text-primary-foreground border-primary/40",
    surface: "bg-surface border-border",
  };

  const interactiveClass = onClick
    ? "cursor-pointer transition-[transform,border-color] duration-[var(--dur-short)] ease-[var(--ease-out)] hover:-translate-y-0.5 active:scale-[0.99]"
    : "";

  return (
    <div
      className={`relative overflow-hidden rounded-[var(--radius-card,1rem)] border ${variantClasses[variant]} ${interactiveClass} ${className}`}
      onClick={onClick}
      style={
        variant === "highlight" ? { boxShadow: "var(--shadow-glow)" } : undefined
      }
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      {children}
    </div>
  );
}
