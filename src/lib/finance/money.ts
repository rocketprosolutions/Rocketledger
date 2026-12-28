// Money helpers — all values are integer cents.

export function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function money(cents: number, currency = "USD"): string {
  const negative = cents < 0;
  const abs = Math.abs(cents) / 100;
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return negative ? `-${formatted}` : formatted;
}

export function moneyShort(cents: number, currency = "USD"): string {
  const abs = Math.abs(cents);
  const sign = cents < 0 ? "-" : "";
  if (abs >= 1_000_000_00) return `${sign}$${(abs / 100_000_00).toFixed(1)}M`;
  if (abs >= 1_000_00) return `${sign}$${(abs / 1_000_00).toFixed(1)}K`;
  return money(cents, currency);
}

export function percent(part: number, whole: number): number {
  if (whole === 0) return 0;
  return (part / whole) * 100;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function nowISO(): string {
  return new Date().toISOString();
}

/**
 * Format a Date as YYYY-MM-DD in LOCAL time.
 *
 * `toISOString()` always formats in UTC, so a local-midnight date in any
 * timezone east of UTC (e.g. UTC+5) serialized to the PREVIOUS day. Every
 * forecast date, "next N days" window and affordability result was therefore
 * shifted one day for those users. Format the local calendar fields instead.
 */
export function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayISO(): string {
  return isoDate(new Date());
}

export function monthKey(date: string | Date): string {
  const d =
    typeof date === "string" ? new Date(date.length <= 10 ? date + "T00:00:00" : date) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

export function shortDate(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function daysBetween(a: string | Date, b: string | Date): number {
  const da = typeof a === "string" ? new Date(a + "T00:00:00") : a;
  const db = typeof b === "string" ? new Date(b + "T00:00:00") : b;
  return Math.round((db.getTime() - da.getTime()) / 86_400_000);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + days);
  return isoDate(d);
}

export function addMonths(iso: string, months: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setMonth(d.getMonth() + months);
  return isoDate(d);
}

export function isSameMonth(a: string, year: number, month: number): boolean {
  const d = new Date(a + "T00:00:00");
  return d.getFullYear() === year && d.getMonth() === month;
}

export function monthsBetween(a: string, b: string): number {
  const da = new Date(a + "T00:00:00");
  const db = new Date(b + "T00:00:00");
  return (db.getFullYear() - da.getFullYear()) * 12 + (db.getMonth() - da.getMonth());
}
