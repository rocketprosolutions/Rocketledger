// Hook that returns the onInlineEdit handler for the ledger, so the route
// module stays lean. Routes to the correct underlying record by entry type.
import { toast } from "sonner";
import { useFinance } from "@/lib/finance/store";
import type { LedgerEntry } from "@/lib/finance/ledger";
import type { InlineField } from "@/components/finance/LedgerInlineTypes";

export function useLedgerInlineEdit() {
  const {
    state,
    updateIncome,
    updateExpense,
    updateBill,
    updateTransfer,
    updateRefund,
  } = useFinance();

  return (entry: LedgerEntry, field: InlineField, value: string | number) => {
    const amt = typeof value === "number" ? value : Math.round((parseFloat(value) || 0) * 100);
    switch (entry.type) {
      case "income": {
        const rec = state.income.find((i) => i.id === entry.refId);
        if (rec) {
          updateIncome(rec.id, {
            grossAmount:
              field === "amount" ? amt + rec.taxesWithheld + rec.otherDeductions : rec.grossAmount,
            expectedDate: field === "date" ? String(value) : rec.expectedDate,
            actualDate: field === "date" && rec.status === "received" ? String(value) : rec.actualDate,
            source: field === "description" ? String(value) : rec.source,
          });
          toast.success("Income updated");
        }
        break;
      }
      case "expense": {
        const rec = state.expenses.find((e) => e.id === entry.refId);
        if (rec) {
          updateExpense(rec.id, {
            amount: field === "amount" ? amt : rec.amount,
            date: field === "date" ? String(value) : rec.date,
            name: field === "description" ? String(value) : rec.name,
          });
          toast.success("Expense updated");
        }
        break;
      }
      case "bill": {
        const bill = state.bills.find((b) => b.id === entry.refId);
        if (bill) {
          updateBill(bill.id, {
            amountDue: field === "amount" ? amt : bill.amountDue,
            dueDate: field === "date" ? String(value) : bill.dueDate,
            name: field === "description" ? String(value) : bill.name,
          });
          toast.success("Bill updated");
        }
        break;
      }
      case "transfer-out":
      case "transfer-in": {
        const t = state.transfers.find((tr) => tr.id === entry.refId);
        if (t) {
          updateTransfer(t.id, {
            amount: field === "amount" ? amt : t.amount,
            date: field === "date" ? String(value) : t.date,
            notes: field === "description" ? String(value) : t.notes,
          });
          toast.success("Transfer updated");
        }
        break;
      }
      case "refund": {
        const rec = state.refunds.find((r) => r.id === entry.refId);
        if (rec) {
          updateRefund(rec.id, {
            amount: field === "amount" ? amt : rec.amount,
            date: field === "date" ? String(value) : rec.date,
            description: field === "description" ? String(value) : rec.description,
          });
          toast.success("Refund updated");
        }
        break;
      }
    }
  };
}