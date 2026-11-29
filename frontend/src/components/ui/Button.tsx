import { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "outline" | "ghost";
  size?: "sm" | "md" | "lg" | "icon";
  fullWidth?: boolean;
  children: ReactNode;
}

export default function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className = "",
  children,
  ...props
}: ButtonProps) {
  const baseClasses =
    "inline-flex items-center justify-center font-semibold font-display tracking-tight transition-[transform,opacity,background-color,border-color] duration-[var(--dur-short)] ease-[var(--ease-out)] disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer active:scale-[0.98]";

  const variantClasses = {
    primary:
      "bg-primary text-primary-foreground hover:opacity-92 shadow-[var(--shadow-glow)]",
    secondary:
      "bg-surface-elevated text-foreground border border-border hover:bg-muted",
    danger:
      "border border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20",
    outline:
      "border border-border bg-transparent text-foreground hover:bg-surface",
    ghost: "text-muted-foreground hover:text-foreground hover:bg-surface",
  };

  const sizeClasses = {
    sm: "min-h-10 px-3.5 py-2 text-sm rounded-[var(--radius)]",
    md: "min-h-11 px-5 py-2.5 text-sm rounded-[var(--radius)]",
    lg: "min-h-12 px-6 py-3 text-base rounded-[var(--radius)]",
    icon: "w-11 h-11 min-h-11 rounded-[var(--radius)]",
  };

  return (
    <button
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
