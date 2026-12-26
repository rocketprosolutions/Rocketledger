// Record-level merge for the single-blob finance_state row.
//
// The whole finance state is one JSONB document written last-writer-wins, so a
// device holding an older copy would otherwise DELETE everything another device
// added since it last synced. That is exactly how "I added a transaction on my
// phone and it never showed up on the web" happens: the phone saved it, then a
// stale browser tab saved its own older blob over the top and the transaction
// was gone from the cloud.
//
// The merge keeps the client's intent while refusing to drop records it never
// saw. `baseUpdatedAt` is the row version the client last read or wrote, so any
// record in the stored row that the client does not have:
//   - was created/changed AFTER that version  -> another device added it, keep it
//   - existed BEFORE that version             -> the client deleted it, drop it
// Records present on both sides resolve to the newer edit.
//
// Deliberately NOT merged: `confirmedLedgerIds` and the other plain arrays.
// A union there can only ever ADD ids, which would re-add an id the user just
// unconfirmed and revert the unconfirm. The editing device stays authoritative
// for those, which is what makes confirm/unconfirm stick.

type AnyRecord = Record<string, unknown>;

function isIdRecordArray(v: unknown): v is Array<{ id: string }> {
  return (
    Array.isArray(v) &&
    v.every((x) => !!x && typeof x === "object" && typeof (x as AnyRecord)["id"] === "string")
  );
}

/** Best-effort "when was this record last touched" in ms (0 when unknown). */
function recordTime(r: AnyRecord): number {
  const raw = r["updatedAt"] ?? r["createdAt"];
  if (typeof raw !== "string") return 0;
  const t = Date.parse(raw);
  return Number.isFinite(t) ? t : 0;
}

function mergeRecords<T extends { id: string }>(
  incoming: T[],
  stored: T[],
  baseMs: number | null,
): T[] {
  const byId = new Map<string, T>();
  for (const r of incoming) byId.set(r.id, r);
  for (const r of stored) {
    const mine = byId.get(r.id);
    if (!mine) {
      // The client never saw this record. Keep it only if it appeared after the
      // client's snapshot; otherwise the client deleted it on purpose.
      if (baseMs === null || recordTime(r as AnyRecord) > baseMs) byId.set(r.id, r);
      continue;
    }
    // Both sides have it — the newer edit wins.
    if (recordTime(r as AnyRecord) > recordTime(mine as AnyRecord)) byId.set(r.id, r);
  }
  return Array.from(byId.values());
}

/**
 * Merge the state a client is saving (`incoming`) with the row currently stored
 * (`stored`), using `baseUpdatedAt` (the version the client last saw) as the
 * watermark for deletions.
 */
export function mergeFinanceState(
  incoming: unknown,
  stored: unknown,
  baseUpdatedAt: string | null,
): unknown {
  if (!incoming || typeof incoming !== "object") return stored ?? incoming;
  if (!stored || typeof stored !== "object") return incoming;

  const parsed = baseUpdatedAt ? Date.parse(baseUpdatedAt) : NaN;
  const baseMs = Number.isFinite(parsed) ? parsed : null;

  const out: AnyRecord = { ...(incoming as AnyRecord) };
  for (const key of Object.keys(stored as AnyRecord)) {
    const cur = (stored as AnyRecord)[key];
    const inc = (incoming as AnyRecord)[key];
    if (inc === undefined) {
      // The client doesn't carry this key at all — keep the stored copy.
      out[key] = cur;
      continue;
    }
    if (isIdRecordArray(cur) && isIdRecordArray(inc)) {
      out[key] = mergeRecords(inc, cur, baseMs);
    }
    // Everything else (plain arrays, maps, scalars) stays as the client sent it.
  }
  return out;
}
