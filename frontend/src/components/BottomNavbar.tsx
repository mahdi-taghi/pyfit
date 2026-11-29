"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ClipboardList, Plus, BarChart3, User } from "lucide-react";

const navItems = [
  { label: "Home", href: "/app", icon: Home, exact: true },
  { label: "Plans", href: "/app/plans", icon: ClipboardList, exact: false },
  { label: "Stats", href: "/app/analysis", icon: BarChart3, exact: false },
  { label: "You", href: "/app/settings", icon: User, exact: false },
];

function NavBtn({
  href,
  icon: Icon,
  active,
  label,
}: {
  href: string;
  icon: typeof Home;
  active: boolean;
  label: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={`flex flex-col items-center justify-center gap-0.5 min-w-14 min-h-11 px-1 rounded-lg transition-colors duration-[var(--dur-short)] ${
        active
          ? "text-primary"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} />
      <span className="text-[10px] font-medium font-display tracking-tight leading-none">
        {label}
      </span>
    </Link>
  );
}

export default function BottomNavbar() {
  const pathname = usePathname();

  const isActive = (href: string, exact: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(href + "/");
  };

  const hideNav =
    pathname.startsWith("/app/workout/") ||
    pathname.startsWith("/app/create/") ||
    pathname.startsWith("/app/history/");

  if (hideNav) return null;

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-50 flex justify-center pb-[max(0.75rem,env(safe-area-inset-bottom))] px-4 pointer-events-none"
      aria-label="Primary"
    >
      <div className="pointer-events-auto relative w-full max-w-md">
        <div className="bg-surface-elevated/95 backdrop-blur-xl border border-border rounded-2xl h-[4.25rem] flex items-center justify-around px-2 shadow-[0_-8px_32px_-16px_oklch(0_0_0/0.5)]">
          {navItems.slice(0, 2).map((item) => (
            <NavBtn
              key={item.href}
              href={item.href}
              icon={item.icon}
              label={item.label}
              active={isActive(item.href, item.exact)}
            />
          ))}

          <div className="w-14" aria-hidden />

          {navItems.slice(2).map((item) => (
            <NavBtn
              key={item.href}
              href={item.href}
              icon={item.icon}
              label={item.label}
              active={isActive(item.href, item.exact)}
            />
          ))}
        </div>

        <Link
          href="/app/create"
          aria-label="Create workout plan"
          className="absolute left-1/2 -translate-x-1/2 -top-5 w-14 h-14 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center border-4 border-background transition-transform duration-[var(--dur-short)] ease-[var(--ease-out)] hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          style={{ boxShadow: "var(--shadow-glow)" }}
        >
          <Plus className="w-6 h-6" />
        </Link>
      </div>
    </nav>
  );
}
