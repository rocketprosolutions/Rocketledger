import { useMemo, useState } from "react";
import {
  Bell,
  AlertTriangle,
  TrendingUp,
  Wallet,
  PiggyBank,
  CreditCard,
  CheckCircle2,
  X,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useFinance } from "@/lib/finance/store";
import {
  deriveAlerts,
  alertCount,
  type AppAlert,
  type AlertSeverity,
} from "@/lib/finance/notifications";
import { money, shortDate } from "@/lib/finance/money";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const SEV_STYLE: Record<AlertSeverity, { dot: string; ring: string; icon: string }> = {
  critical: { dot: "bg-destructive", ring: "border-destructive/40", icon: "text-destructive" },
  warning: { dot: "bg-warning", ring: "border-warning/40", icon: "text-warning" },
  info: { dot: "bg-info", ring: "border-info/40", icon: "text-info" },
  positive: { dot: "bg-success", ring: "border-success/40", icon: "text-success" },
};

const CAT_ICON: Record<AppAlert["category"], React.ComponentType<{ className?: string }>> = {
  Bill: AlertTriangle,
  Budget: PiggyBank,
  "Cash Flow": Wallet,
  Savings: TrendingUp,
  Debt: CreditCard,
};

export function NotificationBell() {
  const { state } = useFinance();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const alerts = useMemo(() => deriveAlerts(state), [state]);
  const count = alertCount(alerts);

  const goto = (a: AppAlert) => {
    setOpen(false);
    if (a.category === "Bill") navigate({ to: "/bills" });
    else if (a.category === "Budget") navigate({ to: "/budget" });
    else if (a.category === "Cash Flow") navigate({ to: "/forecast" });
    else if (a.category === "Savings") navigate({ to: "/savings" });
    else if (a.category === "Debt") navigate({ to: "/debt" });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
          <Bell className="h-5 w-5" />
          {count > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0 sm:w-96">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">Alerts</span>
            {count > 0 && (
              <Badge variant="secondary" className="bg-destructive/15 text-destructive">
                {count} active
              </Badge>
            )}
          </div>
          {count > 0 && (
            <button
              onClick={() => setOpen(false)}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="max-h-[60vh] overflow-y-auto scrollbar-thin">
          {alerts.length === 0 ? (
            <div className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-success" /> No active alerts.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {alerts.map((a) => {
                const sev = SEV_STYLE[a.severity];
                const CatIcon = CAT_ICON[a.category] ?? AlertTriangle;
                return (
                  <button
                    key={a.id}
                    onClick={() => goto(a)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 ${sev.ring} border-l-2`}
                  >
                    <CatIcon className={`mt-0.5 h-4 w-4 shrink-0 ${sev.icon}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground">{a.title}</span>
                        {a.amount !== undefined && (
                          <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                            {money(a.amount)}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{a.detail}</p>
                      {a.dueDate && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          due {shortDate(a.dueDate)}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="border-t border-border px-4 py-2 text-center">
          <span className="text-[11px] text-muted-foreground">
            Auto-generated from your data. Click an alert to jump to its record.
          </span>
        </div>
      </PopoverContent>
    </Popover>
  );
}
