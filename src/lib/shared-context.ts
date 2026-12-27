import { createContext, type Context } from "react";

/**
 * A React context that is shared across every copy of the module that declares
 * it.
 *
 * A plain `createContext()` at module scope breaks when the module is evaluated
 * twice: the provider holds one context object while a route component loaded
 * from another copy reads a *different* one, so `useFinance()` throws
 * "must be used within FinanceProvider" even though the provider is mounted
 * right above it. That happens in two real situations:
 *
 *  - the dev server hot-reloads the module (Vite appends `?t=…`, producing a
 *    fresh module instance while the mounted provider keeps the old context),
 *  - a bundler emits the module into more than one chunk.
 *
 * Keying the context on `globalThis` means every instance resolves the same
 * object, so a hot reload or a duplicated chunk can never orphan a consumer.
 */
export function sharedContext<T>(key: string): Context<T | null> {
  const registry = globalThis as unknown as Record<string, Context<T | null> | undefined>;
  const existing = registry[key];
  if (existing) return existing;
  const created = createContext<T | null>(null);
  registry[key] = created;
  return created;
}
