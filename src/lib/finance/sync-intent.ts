// Detecting local edits the cloud row has not recorded yet.
//
// Deletions and unconfirms are the two edits a merge cannot reconstruct: if a
// device drops them, whatever they removed comes back. They are also the edits
// most likely to be made right before an app is backgrounded or killed, so the
// save that carries them can fail.
//
// The "unsaved changes" marker is deliberately allowed to EXPIRE (a marker that
// never clears would wedge a device out of sync forever). But expiring it must
// not throw away a delete: after the marker went stale, the next load treated
// the cloud copy as authoritative and resurrected the deleted record — "I
// removed it on my phone and the web still shows it".
//
// The check below is the guard. While local carries a delete (or an unconfirm)
// the cloud row has not seen, local wins regardless of how old the marker is.
// It is self-healing: once the delete is pushed, the row records the same
// tombstone and the check goes quiet.

import { tsMs } from "./sync-time";

/**
 * Either side of a comparison: a full state, a partial remote payload, or
 * nothing at all. Deliberately loose (`object`, not `Record<string, unknown>`)
 * so a `FinanceState` interface — which has no index signature — can be passed
 * straight in without a cast at every call site.
 */
type AnyState = object | null | undefined;

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

/** Read an id -> ISO timestamp map, ignoring anything malformed. */
function stampMap(v: unknown): Record<string, string> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: Record<string, string> = {};
  for (const [id, ts] of Object.entries(v as Record<string, unknown>)) {
    if (typeof ts === "string") out[id] = ts;
  }
  return out;
}

/**
 * True when `local` carries a delete or unconfirm that `remote` has not
 * recorded. Both sides are plain finance-state blobs.
 */
export function hasUnpushedIntent(local: AnyState, remote: AnyState): boolean {
  if (!local) return false;
  const localState = asRecord(local);
  const remoteState = asRecord(remote);

  // A record deleted here that the row still has no tombstone for.
  const localDeletes = stampMap(localState["deletedIds"]);
  const remoteDeletes = stampMap(remoteState["deletedIds"]);
  for (const id of Object.keys(localDeletes)) {
    if (!(id in remoteDeletes)) return true;
  }

  // An unconfirm newer than the row's unconfirm for the same ledger id.
  const localUnconfirms = stampMap(localState["unconfirmedIds"]);
  const remoteUnconfirms = stampMap(remoteState["unconfirmedIds"]);
  for (const [id, ts] of Object.entries(localUnconfirms)) {
    const mine = tsMs(ts);
    if (mine === null) continue;
    const theirs = tsMs(remoteUnconfirms[id]);
    if (theirs === null || mine > theirs) return true;
  }

  return false;
}
