// LedgerConfirmButton — the per-row confirm/unconfirm control. Confirming
// a row moves the running balance; unconfirming reverts it. The confirm
// action opens a small popover so the user can pick the date the
// transaction was actually paid / received (defaults to today) instead of
// silently stamping today.
import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { todayISO } from "@/lib/finance/money";

export function ConfirmButton({
  confirmed,
  defaultDate,
  onConfirm,
  onUnconfirm,
}: {
  confirmed: boolean;
  defaultDate?: string;
  onConfirm: (datePaid?: string) => void;
  onUnconfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [datePaid, setDatePaid] = useState(defaultDate ?? todayISO());

  if (confirmed) {
    return (
      <Button
        size="icon"
        variant="secondary"
        className="h-6 w-6 shrink-0 bg-success/20 text-success ring-1 ring-success/40 hover:bg-success/30"
        onClick={(e) => {
          e.stopPropagation();
          onUnconfirm();
        }}
        title="Confirmed — click to unconfirm"
        aria-pressed={confirmed}
      >
        <Check className="h-3.5 w-3.5" />
      </Button>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          size="icon"
          variant="outline"
          className="h-6 w-6 shrink-0 text-muted-foreground hover:bg-accent"
          onClick={(e) => {
            e.stopPropagation();
            setDatePaid(defaultDate ?? todayISO());
          }}
          title="Mark as paid / received"
          aria-pressed={false}
        >
          <Check className="h-3.5 w-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-3" align="start" onClick={(e) => e.stopPropagation()}>
        <div className="space-y-2">
          <p className="text-xs font-medium text-foreground">Date paid / received</p>
          <Input type="date" value={datePaid} onChange={(e) => setDatePaid(e.target.value)} />
          <Button
            size="sm"
            className="w-full"
            onClick={() => {
              onConfirm(datePaid);
              setOpen(false);
            }}
          >
            <Check className="h-3.5 w-3.5" /> Confirm
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
