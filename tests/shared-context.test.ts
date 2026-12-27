// The app-level contexts (finance, membership, tour) must resolve to ONE object
// per key, even when the module that declares them is evaluated twice — which
// is what a dev-server hot reload or a duplicated chunk does. When they don't,
// a route component reads a context the mounted provider never filled and the
// whole page dies with "useFinance must be used within FinanceProvider".
//
// Run with: bun test tests/

import { expect, test } from "bun:test";
import { sharedContext } from "../src/lib/shared-context";

test("the same key always returns the same context object", () => {
  const first = sharedContext<{ value: number }>("__test_shared_ctx__");
  const second = sharedContext<{ value: number }>("__test_shared_ctx__");
  expect(second).toBe(first);
});

test("the context is registered on globalThis, so a second module copy finds it", () => {
  const ctx = sharedContext<{ value: number }>("__test_shared_ctx_registry__");
  const registry = globalThis as unknown as Record<string, unknown>;
  // This is the mechanism that survives re-evaluation: a fresh module instance
  // looks the key up here instead of creating a second, empty context.
  expect(registry["__test_shared_ctx_registry__"]).toBe(ctx);
});

test("different keys stay independent", () => {
  const a = sharedContext<{ value: number }>("__test_shared_ctx_a__");
  const b = sharedContext<{ value: number }>("__test_shared_ctx_b__");
  expect(a).not.toBe(b);
});
