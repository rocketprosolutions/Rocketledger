import { useState } from "react";
import { Paperclip, X, ImageIcon } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { addFavoriteOp } from "@/lib/finance/favorites-ops";
import { money, todayISO } from "@/lib/finance/money";
import { useReceiptUpload } from "@/lib/finance/use-receipt-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { Expense, Frequency } from "@/lib/finance/types";

const RECURRING_FREQS: Frequency[] = [
  "weekly",
  "biweekly",
  "semimonthly",
  "monthly",
  "quarterly",
  "annual",
];

export function ExpenseDialog({
  open,
  editing,
  onOpenChange,
}: {
  open: boolean;
  editing: Expense | null;
  onOpenChange: (v: boolean) => void;
}) {
  const { state, addExpense, updateExpense, setState } = useFinance();
  const [name, setName] = useState(editing?.name || "");
  const [amount, setAmount] = useState(editing?.amount || 0);
  const [date, setDate] = useState(editing?.date || todayISO());
  const [merchant, setMerchant] = useState(editing?.merchant || "");
  const [categoryId, setCategoryId] = useState(editing?.categoryId || "");
  const [accountId, setAccountId] = useState<string | null>(editing?.accountId || null);
  const [essential, setEssential] = useState(editing?.essential ?? false);
  const [recurring, setRecurring] = useState(editing?.recurring ?? false);
  const [recurringFreq, setRecurringFreq] = useState<Frequency>(
    editing?.recurringFrequency || "monthly",
  );
  const [notes, setNotes] = useState(editing?.notes || "");
  const [receiptPath, setReceiptPath] = useState<string | null>(editing?.receiptPath ?? null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(editing?.receiptUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const uploadReceipt = useReceiptUpload();
  const [starFav, setStarFav] = useState(false);
  const groups = [...new Set(state.categories.map((c) => c.group))];

  const onReceiptFile = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Receipt must be under 10MB.");
      return;
    }
    setUploading(true);
    try {
      const path = await uploadReceipt(file);
      setReceiptPath(path);
      try {
        const supabase = await import("@/integrations/supabase/client").then((m) => m.supabase);
        const { data } = await supabase.storage.from("receipts").createSignedUrl(path, 60);
        setReceiptUrl(data?.signedUrl ?? null);
      } catch {
        setReceiptUrl(null);
      }
      toast.success("Receipt attached");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Expense" : "Add Expense"}</DialogTitle>
          <DialogDescription>Record a spending transaction.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Name *</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Groceries"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Amount *</Label>
              <Input
                type="number"
                step="0.01"
                value={amount ? amount / 100 : ""}
                onChange={(e) => setAmount(Math.round((parseFloat(e.target.value) || 0) * 100))}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Date *</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Merchant</Label>
            <Input value={merchant} onChange={(e) => setMerchant(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Category *</Label>
            <Select
              value={categoryId || "none"}
              onValueChange={(v) => setCategoryId(v === "none" ? "" : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {groups.map((g) => (
                  <span key={g}>
                    {state.categories
                      .filter((c) => c.group === g)
                      .map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                  </span>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Account</Label>
            <Select
              value={accountId || "none"}
              onValueChange={(v) => setAccountId(v === "none" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {state.accounts
                  .filter((a) => a.active)
                  .map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={starFav}
                onChange={(e) => setStarFav(e.target.checked)}
                className="size-4 rounded border-input"
              />{" "}
              ★ Favorite
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={essential}
                onChange={(e) => setEssential(e.target.checked)}
                className="size-4 rounded border-input"
              />{" "}
              Essential
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={recurring}
                onChange={(e) => setRecurring(e.target.checked)}
                className="size-4 rounded border-input"
              />{" "}
              Recurring
            </label>
            {recurring && (
              <div className="flex items-center gap-2">
                <Label className="text-xs font-medium">Every</Label>
                <Select
                  value={recurringFreq}
                  onValueChange={(v) => setRecurringFreq(v as Frequency)}
                >
                  <SelectTrigger className="w-[130px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RECURRING_FREQS.map((f) => (
                      <SelectItem key={f} value={f} className="capitalize">
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Notes</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {/* Receipt attachment */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Receipt</Label>
            {receiptPath ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex items-center gap-2 text-sm text-foreground">
                  <ImageIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="truncate">Receipt attached</span>
                </div>
                <div className="flex items-center gap-2">
                  {receiptUrl && (
                    <a
                      href={receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-info underline"
                    >
                      View
                    </a>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setReceiptPath(null);
                      setReceiptUrl(null);
                      if (editing?.receiptPath)
                        updateExpense(editing.id, { receiptPath: null, receiptUrl: null });
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground hover:bg-muted/40">
                <Paperclip className="h-4 w-4" />
                {uploading ? "Uploading…" : "Attach receipt image (≤10MB)"}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onReceiptFile(f);
                  }}
                />
              </label>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!name) {
                toast.error("Enter a name");
                return;
              }
              if (amount <= 0) {
                toast.error("Enter an amount");
                return;
              }
              if (!categoryId) {
                toast.error("Select a category");
                return;
              }
              const data: Omit<Expense, "id" | "createdAt" | "updatedAt"> = {
                name,
                amount,
                date,
                merchant,
                categoryId,
                subcategory: "",
                accountId,
                paymentMethod: "Debit",
                recurring,
                essential,
                notes,
                receiptPath,
                receiptUrl: receiptPath ? receiptUrl : null,
              };
              if (recurring) data.recurringFrequency = recurringFreq;
              if (editing) {
                updateExpense(editing.id, data);
                toast.success("Expense updated");
              } else {
                addExpense(data);
                toast.success("Expense added");
              }
              if (starFav) {
                setState((s) =>
                  addFavoriteOp(s, {
                    kind: "expense",
                    label: name,
                    amount,
                    categoryId,
                    accountId,
                    essential,
                    notes,
                  }),
                );
                toast.success("Added to favorites");
              }
              onOpenChange(false);
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Keep money import referenced for tree-shaking safety in shared builds.
void money;
