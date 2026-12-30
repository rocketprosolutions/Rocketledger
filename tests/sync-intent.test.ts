// Tests for the guard that stops a pending delete from being discarded.
//
// The bug this covers: a delete made on the phone is saved locally and marked
// "unsaved". If that save never reaches the cloud (offline, app killed), the
// marker eventually expires. Without this guard the next load treated the cloud
// copy as authoritative and brought the deleted record back — the web kept
// showing a row the phone had removed.
//
// Run with: bun test tests/

import { expect, test } from "bun:test";
import { hasUnpushedIntent } from "../src/lib/finance/sync-intent";

test("a delete the cloud row has not recorded is unpushed", () => {
  const local = { deletedIds: { "exp-1": "2026-12-30T21:17:02.294Z" } };
  const remote = { deletedIds: {} };
  expect(hasUnpushedIntent(local, remote)).toBe(true);
});

test("a delete the cloud row already recorded is not unpushed", () => {
  const local = { deletedIds: { "exp-1": "2026-12-30T21:17:02.294Z" } };
  const remote = { deletedIds: { "exp-1": "2026-12-30T21:17:02.294Z" } };
  expect(hasUnpushedIntent(local, remote)).toBe(false);
});

test("a row with no tombstones at all still counts as unpushed", () => {
  const local = { deletedIds: { "bill-9": "2026-12-30T21:17:02.294Z" } };
  const remote = {};
  expect(hasUnpushedIntent(local, remote)).toBe(true);
});

test("an unconfirm newer than the row's unconfirm is unpushed", () => {
  const local = { unconfirmedIds: { "bill-1": "2026-12-30T22:00:00.000Z" } };
  const remote = { unconfirmedIds: { "bill-1": "2026-12-30T21:00:00.000Z" } };
  expect(hasUnpushedIntent(local, remote)).toBe(true);
});

test("an unconfirm the row already has is not unpushed", () => {
  const local = { unconfirmedIds: { "bill-1": "2026-12-30T22:00:00.000Z" } };
  const remote = { unconfirmedIds: { "bill-1": "2026-12-30T22:00:00.000Z" } };
  expect(hasUnpushedIntent(local, remote)).toBe(false);
});

test("an older unconfirm does not outrank the row", () => {
  const local = { unconfirmedIds: { "bill-1": "2026-12-30T21:00:00.000Z" } };
  const remote = { unconfirmedIds: { "bill-1": "2026-12-30T22:00:00.000Z" } };
  expect(hasUnpushedIntent(local, remote)).toBe(false);
});

test("a plain edit with no deletes is not unpushed intent", () => {
  const local = { deletedIds: {}, unconfirmedIds: {}, expenses: [{ id: "e1" }] };
  const remote = { deletedIds: {}, unconfirmedIds: {} };
  expect(hasUnpushedIntent(local, remote)).toBe(false);
});

test("a missing local state never claims intent", () => {
  expect(hasUnpushedIntent(null, { deletedIds: {} })).toBe(false);
});
