// Timestamp comparison for cloud sync.
//
// The server returns PostgREST timestamps such as
// "2026-12-30T20:57:08.411698+00:00", while older builds persisted
// client-generated stamps such as "2026-12-30T20:57:08.411Z".
//
// Comparing those two as STRINGS is wrong: 'Z' (0x5A) sorts after '+' (0x2B),
// so a "+00:00" server timestamp always looked OLDER than a "Z" client stamp
// for the same instant. A device that had persisted an old-format stamp
// therefore rejected every genuinely-newer remote row and silently stopped
// pulling changes made on another device — "I entered it on the web and my
// phone never got it". Always compare parsed epoch milliseconds instead.

export function tsMs(v: string | null | undefined): number | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

/** True when `a` is strictly newer than `b`. A missing value counts as oldest. */
export function isNewer(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a) return false;
  if (!b) return true;
  const ta = tsMs(a);
  const tb = tsMs(b);
  if (ta !== null && tb !== null) return ta > tb;
  // Unparseable on either side: fall back to a string compare so a malformed
  // timestamp can never wedge a device out of sync forever.
  return a > b;
}
