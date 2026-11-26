// Browser push notifications for time-sensitive finance alerts.
// Requests Notification permission and fires local notifications when
// bills come due, cash runway drops, budgets breach, or spending alerts
// trigger. Runs as a hook inside the app root so it stays active across
// navigation. Notification bodies are generic — no PII.

import { useEffect, useRef } from "react";
import { useFinance } from "./store";
import { deriveAlerts, alertCount } from "./notifications";
import { billStatus } from "./bill-status";
import { todayISO, daysBetween } from "./money";

const DISMISS_KEY = "rl-push-fired";

function loadFired(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(DISMISS_KEY) || "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

function saveFired(map: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DISMISS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function usePushNotifications() {
  const { state } = useFinance();
  const enabled = state.preferences.notificationsEnabled ?? false;
  const lastCount = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission === "default") {
      void Notification.requestPermission();
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;

    const today = todayISO();
    const fired = loadFired();

    // Bill due-soon / overdue notifications
    for (const b of state.bills) {
      const st = billStatus(b);
      if (st === "paid" || st === "skipped") continue;
      const diff = daysBetween(today, b.dueDate);
      const key = `bill-${b.id}-${b.dueDate}`;
      if (diff < 0 && fired[key] !== today) {
        new Notification("Overdue bill", { body: `${b.name} is past due.` });
        fired[key] = today;
      } else if (diff >= 0 && diff <= 3 && fired[key] !== today) {
        new Notification("Bill due soon", {
          body: `${b.name} is due in ${diff} day${diff === 1 ? "" : "s"}.`,
        });
        fired[key] = today;
      }
    }

    // Critical alerts summary (only once per day when count increases)
    const alerts = deriveAlerts(state);
    const critical = alertCount(alerts);
    if (critical > lastCount.current && fired["alerts"] !== today) {
      new Notification("RocketLedger alert", {
        body: `You have ${critical} item${critical === 1 ? "" : "s"} needing attention.`,
      });
      fired["alerts"] = today;
      lastCount.current = critical;
    } else if (critical < lastCount.current) {
      lastCount.current = critical;
    }

    saveFired(fired);
  }, [state, enabled]);
}
