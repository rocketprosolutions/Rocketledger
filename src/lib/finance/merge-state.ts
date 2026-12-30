// Record-level merge for the single-blob finance_state row.
//
// The whole finance state is one JSONB document written last-writer-wins, so a
// device holding an older copy would otherwise DELETE everything another device
// added since it last synced. That is exactly how "I added a transaction on my
// phone and it never showed up on the web" happens: the phone saved it, then a
// stale browser tab saved its own older blob over the top and the transaction
// was gone from the cloud.
//
// Two mechanisms keep a merge from losing data:
//
// 1. DELETION TOMBSTONES (`deletedIds`). When a device removes a record it
//    records the id and the time. A record that is only in the stored row is
//    dropped only when a tombstone says somebody actually deleted it — never
//    because of a timestamp guess. Guessing used to compare a record's
//    CLIENT-clock `createdAt` against the SERVER row version, so a device whose
//    clock ran a few minutes behind the server silently deleted records another
//    device had just added.
//
// 2. CONFIRMATION UNION (`confirmedLedgerIds` + `confirmedAt` /
//    `unconfirmedIds`). Confirmations merge as a union so a confirm made on the
//    web is never wiped by a phone's save, while an unconfirm still wins when
//    it is newer than the confirm for that same id — so unconfirming keeps
//    working.
//
// Records present on both sides resolve to the newer edit.

import { tsMs } from "./sync-time";

type AnyRecord = Record<string, unknown>;

/**
 * How far a record's client-clock timestamp may sit behind the server's row
 * version before its absence is treated as a deliberate deletion. Device clocks
 * drift; without this tolerance a phone a few minutes behind the server would
 * delete records another device had just added.
 */
const CLOCK_SKEW_MS = 15 * 60 * 1000;

/** Tombstones older than this are pruned so the blob cannot grow forever. */
const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;

function isIdRecordArray(v: unknown): v is Array<{ id: string }> {
  return (
    Array.isArray(v) &&
    v.every((x) => !!x && typeof x === "object" && typeof (x as AnyRecord)["id"] === "string")
  );
}

/** Best-effort "when was this record last touched" in ms (0 when unknown). */
function recordTime(r: AnyRecord): number {
  const raw = r["updatedAt"] ?? r["createdAt"];
  return tsMs(typeof raw === "string" ? raw : null) ?? 0;
}

function isStampMap(v: unknown): v is Record<string, string> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/** Union two id -> ISO maps, newest stamp wins, dropping expired entries. */
function mergeStampMaps(a: unknown, b: unknown, nowMs: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const src of [b, a]) {
    if (!isStampMap(src)) continue;
    for (const [id, ts] of Object.entries(src)) {
      if (typeof ts !== "string") continue;
      const t = tsMs(ts);
      if (t === null) continue;
      if (nowMs - t > TOMBSTONE_TTL_MS) continue;
      const prev = tsMs(out[id]);
      if (prev === null || t > prev) out[id] = ts;
    }
  }
  return out;
}

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

function mergeRecords<T extends { id: string }>(
  incoming: T[],
  stored: T[],
  baseMs: number | null,
  tombstones: Record<string, string>,
): T[] {
  const byId = new Map<string, T>();
  for (const r of incoming) byId.set(r.id, r);
  for (const r of stored) {
    const mine = byId.get(r.id);
    if (!mine) {
      // An explicit delete on either device wins over a stale copy.
      if (tombstones[r.id]) continue;
      // Legacy inference, for states written before tombstones existed: a
      // record clearly older than our snapshot was deleted by us. The skew
      // tolerance keeps a slow device clock from dropping a fresh record.
      if (baseMs !== null && recordTime(r as AnyRecord) < baseMs - CLOCK_SKEW_MS) continue;
      byId.set(r.id, r);
      continue;
    }
    // Both sides have it — the newer edit wins.
    if (recordTime(r as AnyRecord) > recordTime(mine as AnyRecord)) byId.set(r.id, r);
  }
  // A record the other device deleted is not resurrected by our stale copy.
  for (const id of [...byId.keys()]) {
    if (tombstones[id]) byId.delete(id);
  }
  return Array.from(byId.values());
}

/**
 * Merge the state a client is saving (`incoming`) with the row currently stored
 * (`stored`), using `baseUpdatedAt` (the version the client last saw) as the
 * watermark for legacy deletion inference.
 */
export function mergeFinanceState(
  incoming: unknown,
  stored: unknown,
  baseUpdatedAt: string | null,
): unknown {
  if (!incoming || typeof incoming !== "object") return stored ?? incoming;
  if (!stored || typeof stored !== "object") return incoming;

  const baseMs = tsMs(baseUpdatedAt);
  const nowMs = Date.now();
  const inc = incoming as AnyRecord;
  const sto = stored as AnyRecord;

  const deleted = mergeStampMaps(inc["deletedIds"], sto["deletedIds"], nowMs);
  const confirmedAt = mergeStampMaps(inc["confirmedAt"], sto["confirmedAt"], nowMs);
  const unconfirmed = mergeStampMaps(inc["unconfirmedIds"], sto["unconfirmedIds"], nowMs);

  const out: AnyRecord = { ...inc };
  for (const key of Object.keys(sto)) {
    if (key === "deletedIds" || key === "confirmedAt" || key === "unconfirmedIds") continue;
    if (key === "confirmedLedgerIds") continue;
    const cur = sto[key];
    const mine = inc[key];
    if (mine === undefined) {
      // The client doesn't carry this key at all — keep the stored copy.
      out[key] = cur;
      continue;
    }
    if (isIdRecordArray(cur) && isIdRecordArray(mine)) {
      out[key] = mergeRecords(mine, cur, baseMs, deleted);
    }
    // Everything else (plain arrays, maps, scalars) stays as the client sent it.
  }

  // Ledger confirmations: union both sides so a confirm made on one device is
  // never wiped by another device's save. An unconfirm still wins when it is
  // newer than the confirm for that same id.
  const confirmed = new Set<string>([
    ...asStringArray(inc["confirmedLedgerIds"]),
    ...asStringArray(sto["confirmedLedgerIds"]),
  ]);
  for (const id of [...confirmed]) {
    const u = tsMs(unconfirmed[id]);
    if (u === null) continue;
    const c = tsMs(confirmedAt[id]);
    if (c === null || u > c) confirmed.delete(id);
  }
  out["confirmedLedgerIds"] = [...confirmed];

  out["deletedIds"] = deleted;
  out["confirmedAt"] = confirmedAt;
  out["unconfirmedIds"] = unconfirmed;

  return out;
}
