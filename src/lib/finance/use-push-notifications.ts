// Browser push notifications for time-sensitive finance alerts.
// Requests Notification permission and fires local notifications when
// bills come due, cash runway drops, budgets breach, or spending alerts
// trigger. Runs as a hook inside the app root so it stays active across
// navigation. Notification bodies are generic — no PII.
//
// NOTE: iOS Safari does NOT support the `new Notification(title)` constructor
// — it throws "Failed to construct 'Notification': Illegal constructor". It
// only supports `ServiceWorkerRegistration.showNotification()`. We try the
// SW path first (when a registration is available) and guard the `new
// Notification` fallback so a constructor failure can NEVER bubble up to the
// root error boundary ("Something went wrong").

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

/** Best-effort local notification that never throws. */
function notify(title: string, body: string) {
  if (typeof window === "undefined") return;
  try {
    // Preferred path: service-worker showNotification (works on iOS Safari
    // when the app is installed as a PWA + permission is granted).
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then((registration) => {
          try {
            void registration.showNotification(title, { body });
          } catch {
            tryConstruct(title, body);
          }
        })
        .catch(() => {
          tryConstruct(title, body);
        });
      return;
    }
    tryConstruct(title, body);
  } catch {
    // never let a notification error escape to the error boundary
  }
}

function tryConstruct(title: string, body: string) {
  try {
    if (typeof Notification === "undefined") return;
    // eslint-disable-next-line no-new
    new Notification(title, { body });
  } catch {
    // Some browsers (notably iOS Safari) reject the constructor — swallow it.
  }
}

export function usePushNotifications() {
  const { state } = useFinance();
  const enabled = state.preferences.notificationsEnabled ?? false;
  const lastCount = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      if (Notification.permission === "default") {
        void Notification.requestPermission();
      }
    } catch {
      // requestPermission can also throw on unsupported browsers — ignore.
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;

    try {
      const today = todayISO();
      const fired = loadFired();

      // Bill due-soon / overdue notifications
      for (const b of state.bills) {
        const st = billStatus(b);
        if (st === "paid" || st === "skipped") continue;
        const diff = daysBetween(today, b.dueDate);
        const key = `bill-${b.id}-${b.dueDate}`;
        if (diff < 0 && fired[key] !== today) {
          notify("Overdue bill", `${b.name} is past due.`);
          fired[key] = today;
        } else if (diff >= 0 && diff <= 3 && fired[key] !== today) {
          notify("Bill due soon", `${b.name} is due in ${diff} day${diff === 1 ? "" : "s"}.`);
          fired[key] = today;
        }
      }

      // Critical alerts summary (only once per day when count increases)
      const alerts = deriveAlerts(state);
      const critical = alertCount(alerts);
      if (critical > lastCount.current && fired["alerts"] !== today) {
        notify(
          "RocketLedger alert",
          `You have ${critical} item${critical === 1 ? "" : "s"} needing attention.`,
        );
        fired["alerts"] = today;
        lastCount.current = critical;
      } else if (critical < lastCount.current) {
        lastCount.current = critical;
      }

      saveFired(fired);
    } catch {
      // Never let an alert-derivation or storage error escape to the boundary.
    }
  }, [state, enabled]);
}
