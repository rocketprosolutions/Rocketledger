// Tests for the record-level merge that protects the single-blob finance_state
// row from being clobbered by a device holding an older copy.
//
// The rules under test:
//  - a device may only delete a record it actually knew about, and a delete is
//    honoured through an explicit tombstone (never a timestamp guess);
//  - device clock skew must not make a merge drop another device's new record;
//  - ledger confirmations merge as a union so a confirm made on one device is
//    never wiped by another device's save, while a newer unconfirm still wins.
// Run with: bun test tests/

import { expect, test } from "bun:test";
import { mergeFinanceState } from "../src/lib/finance/merge-state";

const BASE = "2026-12-26T02:00:00.000Z";

function expense(id: string, name: string, createdAt: string) {
  return { id, name, amount: 100, date: "2026-12-26", createdAt, updatedAt: createdAt };
}

test("a record another device added after our snapshot is kept", () => {
  // Phone added "Phone purchase" at 02:30; the web tab's snapshot is 02:00.
  const web = { expenses: [expense("a", "Rent", "2026-12-01T00:00:00.000Z")] };
  const stored = {
    expenses: [
      expense("a", "Rent", "2026-12-01T00:00:00.000Z"),
      expense("b", "Phone purchase", "2026-12-26T02:30:00.000Z"),
    ],
  };
  const merged = mergeFinanceState(web, stored, BASE) as { expenses: { id: string }[] };
  expect(merged.expenses.map((e) => e.id).sort()).toEqual(["a", "b"]);
});

test("a record we deleted is not resurrected", () => {
  // "b" existed long before our snapshot (02:00) and our copy no longer has it,
  // so the deletion is honoured rather than undone.
  const web = { expenses: [expense("a", "Rent", "2026-12-01T00:00:00.000Z")] };
  const stored = {
    expenses: [
      expense("a", "Rent", "2026-12-01T00:00:00.000Z"),
      expense("b", "Old gym", "2026-12-20T00:00:00.000Z"),
    ],
  };
  const merged = mergeFinanceState(web, stored, BASE) as { expenses: { id: string }[] };
  expect(merged.expenses.map((e) => e.id)).toEqual(["a"]);
});

test("device clock skew does not delete another device's fresh record", () => {
  // The phone's clock runs 5 minutes behind the server, so a record it created
  // "now" carries a timestamp 5 minutes older than the row version we last saw.
  // It must still survive the merge — this is the bug that silently dropped
  // transactions entered on one device.
  const web = { expenses: [expense("a", "Rent", "2026-12-01T00:00:00.000Z")] };
  const stored = {
    expenses: [
      expense("a", "Rent", "2026-12-01T00:00:00.000Z"),
      expense("b", "Phone purchase", "2026-12-26T01:55:00.000Z"),
    ],
  };
  const merged = mergeFinanceState(web, stored, BASE) as { expenses: { id: string }[] };
  expect(merged.expenses.map((e) => e.id).sort()).toEqual(["a", "b"]);
});

test("a tombstone deletes a record even when its timestamp looks recent", () => {
  const web = { expenses: [expense("a", "Rent", "2026-12-01T00:00:00.000Z")] };
  const stored = {
    expenses: [
      expense("a", "Rent", "2026-12-01T00:00:00.000Z"),
      expense("b", "Phone purchase", "2026-12-26T02:30:00.000Z"),
    ],
    deletedIds: { b: "2026-12-26T02:45:00.000Z" },
  };
  const merged = mergeFinanceState(web, stored, BASE) as { expenses: { id: string }[] };
  expect(merged.expenses.map((e) => e.id)).toEqual(["a"]);
});

test("a record the other device deleted is not resurrected by our stale copy", () => {
  const web = {
    expenses: [
      expense("a", "Rent", "2026-12-01T00:00:00.000Z"),
      expense("b", "Phone purchase", "2026-12-26T02:30:00.000Z"),
    ],
  };
  const stored = {
    expenses: [expense("a", "Rent", "2026-12-01T00:00:00.000Z")],
    deletedIds: { b: "2026-12-26T02:45:00.000Z" },
  };
  const merged = mergeFinanceState(web, stored, BASE) as { expenses: { id: string }[] };
  expect(merged.expenses.map((e) => e.id)).toEqual(["a"]);
});

test("when both sides have a record the newer edit wins", () => {
  const mine = { expenses: [expense("a", "Rent (mine)", "2026-12-26T02:10:00.000Z")] };
  const theirs = { expenses: [expense("a", "Rent (theirs)", "2026-12-26T02:20:00.000Z")] };
  const merged = mergeFinanceState(mine, theirs, BASE) as { expenses: { name: string }[] };
  expect(merged.expenses[0]?.name).toBe("Rent (theirs)");
});

test("our own newer edit is not overwritten by an older stored copy", () => {
  const mine = { expenses: [expense("a", "Rent (mine)", "2026-12-26T02:40:00.000Z")] };
  const theirs = { expenses: [expense("a", "Rent (theirs)", "2026-12-26T02:20:00.000Z")] };
  const merged = mergeFinanceState(mine, theirs, BASE) as { expenses: { name: string }[] };
  expect(merged.expenses[0]?.name).toBe("Rent (mine)");
});

test("confirmations merge as a union so a confirm made elsewhere survives", () => {
  // The web confirmed "web-confirm"; the phone's copy never saw it. The phone's
  // save must not wipe it — that is the "I confirmed it on the web and my phone
  // lost it" bug.
  const phone = { confirmedLedgerIds: ["phone-confirm"] };
  const stored = { confirmedLedgerIds: ["phone-confirm", "web-confirm"] };
  const merged = mergeFinanceState(phone, stored, BASE) as { confirmedLedgerIds: string[] };
  expect(merged.confirmedLedgerIds.sort()).toEqual(["phone-confirm", "web-confirm"]);
});

test("a newer unconfirm still wins over an older confirm", () => {
  const phone = {
    confirmedLedgerIds: [] as string[],
    confirmedAt: { "bill-1": "2026-12-26T01:00:00.000Z" },
    unconfirmedIds: { "bill-1": "2026-12-26T02:30:00.000Z" },
  };
  const stored = { confirmedLedgerIds: ["bill-1"] };
  const merged = mergeFinanceState(phone, stored, BASE) as { confirmedLedgerIds: string[] };
  expect(merged.confirmedLedgerIds).toEqual([]);
});

test("a re-confirm newer than the unconfirm is kept", () => {
  const phone = {
    confirmedLedgerIds: ["bill-1"],
    confirmedAt: { "bill-1": "2026-12-26T02:30:00.000Z" },
    unconfirmedIds: { "bill-1": "2026-12-26T01:00:00.000Z" },
  };
  const stored = { confirmedLedgerIds: [] as string[] };
  const merged = mergeFinanceState(phone, stored, BASE) as { confirmedLedgerIds: string[] };
  expect(merged.confirmedLedgerIds).toEqual(["bill-1"]);
});

test("scalars and preference objects come from the saving device", () => {
  const mine = { preferences: { theme: "dark" }, demoMode: false };
  const theirs = { preferences: { theme: "light" }, demoMode: true };
  const merged = mergeFinanceState(mine, theirs, BASE) as {
    preferences: { theme: string };
    demoMode: boolean;
  };
  expect(merged.preferences.theme).toBe("dark");
  expect(merged.demoMode).toBe(false);
});

test("with no base version every stored record is kept", () => {
  const mine = { expenses: [] as ReturnType<typeof expense>[] };
  const theirs = { expenses: [expense("b", "Phone purchase", "2026-12-26T02:30:00.000Z")] };
  const merged = mergeFinanceState(mine, theirs, null) as { expenses: { id: string }[] };
  expect(merged.expenses.map((e) => e.id)).toEqual(["b"]);
});

test("a delete carried by the saving device drops the stored record", () => {
  // The phone deleted "b" and saved; the stored row (written by the web) still
  // has it. The phone's tombstone must win, even with no base version.
  const phone = {
    expenses: [expense("a", "Rent", "2026-12-01T00:00:00.000Z")],
    deletedIds: { b: "2026-12-30T21:17:02.294Z" },
  };
  const stored = {
    expenses: [
      expense("a", "Rent", "2026-12-01T00:00:00.000Z"),
      expense("b", "Phone purchase", "2026-12-26T02:30:00.000Z"),
    ],
  };
  const merged = mergeFinanceState(phone, stored, null) as { expenses: { id: string }[] };
  expect(merged.expenses.map((e) => e.id)).toEqual(["a"]);
});
