// Thumb-friendly bottom navigation for mobile — surfaces the five core
// sections so users don't need to open the hamburger menu for every jump.
// Hidden on lg+ where the sidebar is always visible.
import { Link, useRouterState } from "@tanstack/react-router";
import { LayoutDashboard, BookOpen, Plus, Receipt, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, type ComponentType } from "react";

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  center?: boolean;
}

const ITEMS: NavItem[] = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/ledger", label: "Ledger", icon: BookOpen },
  { to: "/expenses", label: "Add", icon: Plus, center: true },
  { to: "/bills", label: "Bills", icon: Receipt },
  { to: "/accounts", label: "Accounts", icon: Wallet },
];

export function MobileBottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [pressed, setPressed] = useState<string | null>(null);

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch border-t border-border bg-background/95 backdrop-blur-md lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Mobile navigation"
    >
      {ITEMS.map((item) => {
        const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
        const Icon = item.icon;
        if (item.center) {
          return (
            <Link
              key={item.to}
              to={item.to}
              onPointerDown={() => setPressed(item.to)}
              onPointerUp={() => setPressed(null)}
              className="relative flex flex-1 items-start justify-center"
            >
              <span
                className={`-mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-background transition-transform active:scale-90 ${
                  pressed === item.to ? "scale-90" : ""
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="sr-only">{item.label}</span>
            </Link>
          );
        }
        return (
          <Link
            key={item.to}
            to={item.to}
            onPointerDown={() => setPressed(item.to)}
            onPointerUp={() => setPressed(null)}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
              active ? "text-primary" : "text-muted-foreground hover:text-foreground",
              pressed === item.to && "scale-95",
            )}
          >
            <Icon className="h-5 w-5" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
