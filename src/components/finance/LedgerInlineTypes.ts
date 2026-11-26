// Shared types for the ledger inline-edit feature, kept in a tiny module so
// both LedgerInlineCell and LedgerViews can import them without a cycle.
import type { LedgerEntry } from "@/lib/finance/ledger";

export type InlineField = "description" | "amount" | "date";

export type { LedgerEntry };
