import { Link } from "@tanstack/react-router";
import { type ReactNode } from "react";

/**
 * A StatCard wrapper that renders children inside a router Link so dashboard
 * cards are clickable and navigate to the relevant page. Adds a subtle lift
 * on hover.
 */
export function DashboardLinkCard({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to as never}
      className="block transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
    >
      {children}
    </Link>
  );
}
