// Tests for the cloud-sync timestamp comparison.
//
// The server stamps rows with PostgREST timestamps ("…+00:00") while older
// builds persisted client stamps ("…Z"). Comparing those as strings is wrong
// and made a device reject every genuinely-newer remote row, so it stopped
// pulling changes made on another device.
// Run with: bun test tests/

import { expect, test } from "bun:test";
import { isNewer, tsMs } from "../src/lib/finance/sync-time";

test("a server stamp with fractional seconds is newer than a whole-second Z stamp", () => {
  // As strings, "…08.411698+00:00" sorts BEFORE "…08Z" ('6' < 'Z'), so the old
  // string comparison said the newer row was older and the device never pulled.
  const remote = "2026-12-30T20:57:08.411698+00:00";
  const persisted = "2026-12-30T20:57:08Z";
  expect(remote > persisted).toBe(false); // the broken string comparison
  expect(isNewer(remote, persisted)).toBe(true);
});

test("a genuinely older remote is not newer", () => {
  expect(isNewer("2026-12-29T20:00:00.000Z", "2026-12-30T20:57:08.411698+00:00")).toBe(false);
});

test("a missing value counts as oldest", () => {
  expect(isNewer("2026-12-30T20:57:08Z", null)).toBe(true);
  expect(isNewer(null, "2026-12-30T20:57:08Z")).toBe(false);
  expect(isNewer(null, null)).toBe(false);
});

test("an unparseable timestamp falls back to a string compare", () => {
  expect(isNewer("not-a-date", "2026-12-30T20:57:08Z")).toBe(true);
  expect(tsMs("not-a-date")).toBeNull();
});
