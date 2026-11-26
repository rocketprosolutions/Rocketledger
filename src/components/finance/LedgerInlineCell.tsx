// Click-to-edit inline cell for the ledger. Commits on blur/Enter, cancels on
// Escape. Extracted from LedgerViews to keep that module lean.
import { useEffect, useRef, useState } from "react";
import type { LedgerEntry, InlineField } from "./LedgerInlineTypes";

/** Whether a ledger entry supports inline editing of a given field. */
export function canInlineEdit(e: LedgerEntry, field: InlineField): boolean {
  if (e.type === "opening" || e.type === "adjustment" || e.type === "tax") return false;
  if (e.type === "debt-payment" || e.type === "savings") return field === "date";
  return true;
}

export function InlineCell({
  entry,
  field,
  children,
  align = "left",
  onCommit,
  className = "",
}: {
  entry: LedgerEntry;
  field: InlineField;
  children: React.ReactNode;
  align?: "left" | "right";
  onCommit: (value: string | number) => void;
  className?: string;
}) {
  const editable = canInlineEdit(entry, field);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string>("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  if (!editable) return <span className={className}>{children}</span>;

  const start = () => {
    if (field === "amount") {
      setDraft((entry.amount / 100).toString());
    } else if (field === "date") {
      setDraft(entry.date);
    } else {
      setDraft(entry.description);
    }
    setEditing(true);
  };

  const commit = () => {
    setEditing(false);
    let value: string | number = draft;
    if (field === "amount") {
      const cents = Math.round((parseFloat(draft) || 0) * 100);
      if (cents === entry.amount) return;
      value = cents;
    } else if (field === "date") {
      if (!draft || draft === entry.date) return;
      value = draft;
    } else {
      if (!draft.trim() || draft === entry.description) return;
      value = draft.trim();
    }
    onCommit(value);
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        type={field === "amount" ? "number" : field === "date" ? "date" : "text"}
        step={field === "amount" ? "0.01" : undefined}
        min={field === "amount" ? "0" : undefined}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            setEditing(false);
          }
        }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full rounded border border-primary bg-background px-1 py-0.5 text-sm outline-none ring-2 ring-primary/40 ${
          align === "right" ? "text-right tabular-nums" : ""
        }`}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        start();
      }}
      title={`Click to edit ${field}`}
      className={`-mx-1 rounded px-1 py-0.5 text-left transition-colors hover:bg-accent/60 hover:outline hover:outline-1 hover:outline-primary/40 ${
        align === "right" ? "text-right tabular-nums" : ""
      } ${className}`}
    >
      {children}
    </button>
  );
}
