"use client";

interface BackgroundGradientProps {
  variant?: "page" | "fixed";
}

/** Single atmospheric bloom — atmospheric genre allowance, no animation. */
export default function BackgroundGradient({
  variant = "page",
}: BackgroundGradientProps) {
  const position = variant === "fixed" ? "fixed" : "absolute";

  return (
    <div
      className={`pointer-events-none inset-0 ${position} z-0`}
      aria-hidden="true"
    >
      <div
        className="absolute inset-x-0 top-0 h-72 opacity-100"
        style={{ background: "var(--gradient-glow)" }}
      />
    </div>
  );
}
