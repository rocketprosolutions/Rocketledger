// Tests for the record-level merge that protects the single-blob finance_state
// row from being clobbered by a device holding an older copy.
//
// The rule under test: a device may only delete a record it actually knew
// about. Anything another device added after this device's snapshot survives.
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
  // "b" existed before our snapshot (02:00) and our copy no longer has it, so
  // the deletion is honoured rather than undone.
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

test("unconfirmed ledger ids stay unconfirmed — no union", () => {
  // A union here would re-add the id the user just unconfirmed and revert it.
  const mine = { confirmedLedgerIds: ["keep"] };
  const theirs = { confirmedLedgerIds: ["keep", "unconfirmed-on-purpose"] };
  const merged = mergeFinanceState(mine, theirs, BASE) as { confirmedLedgerIds: string[] };
  expect(merged.confirmedLedgerIds).toEqual(["keep"]);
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
