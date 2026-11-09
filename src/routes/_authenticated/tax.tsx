import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Landmark, Trash2, Info } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, shortDate, todayISO } from "@/lib/finance/money";
import { taxData } from "@/lib/finance/selectors";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard } from "@/components/finance/widgets";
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

export const Route = createFileRoute("/_authenticated/tax")({
  head: () => ({
    meta: [
      { title: "Tax Planning — MyFinance Pro" },
      {
        name: "description",
        content:
          "Track self-employment income, estimate tax reserves, and record quarterly payments.",
      },
      { property: "og:title", content: "Tax Planning — MyFinance Pro" },
      { property: "og:description", content: "Plan and track tax reserves." },
    ],
  }),
  component: TaxPage,
});

function TaxPage() {
  const { state, addTaxPayment, deleteTaxPayment, updatePreferences } = useFinance();
  const [year, setYear] = useState(new Date().getFullYear());
  const [adding, setAdding] = useState(false);
  const [payAmount, setPayAmount] = useState(0);
  const [payType, setPayType] = useState("quarterly");
  const [payDate, setPayDate] = useState(todayISO());

  const data = taxData(state, year);
  const payments = state.taxPayments
    .filter((t) => t.year === year)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <AppLayout title="Tax Planning" description="Reserves & estimated payments">
      <div className="mb-4 flex items-center gap-2">
        <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
          <SelectTrigger className="w-[120px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i).map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard
          label="YTD Gross Income"
          value={money(data.ytdGross)}
          tone="default"
          icon={<Landmark className="h-5 w-5" />}
        />
        <StatCard
          label="SE / 1099 Income"
          value={money(data.seGross)}
          tone="info"
          sub={`Net: ${money(data.netSe)}`}
        />
        <StatCard
          label="Tax Reserve Target"
          value={money(data.reserveTarget)}
          tone="warning"
          sub={`${state.preferences.taxReservePercent + state.preferences.stateTaxReservePercent}% of SE`}
        />
        <StatCard label="Payments Made" value={money(data.paymentsMade)} tone="default" />
        <StatCard
          label="Remaining Reserve"
          value={money(data.remaining)}
          tone={data.remaining > 0 ? "negative" : "positive"}
          sub={data.remaining > 0 ? "Still to save" : "Target met"}
        />
        <StatCard label="Withheld" value={money(data.seTaxWithheld)} tone="default" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <SectionCard title="Reserve Calculator">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Federal reserve %</Label>
              <Input
                type="number"
                step="1"
                min="0"
                max="50"
                value={state.preferences.taxReservePercent}
                onChange={(e) =>
                  updatePreferences({ taxReservePercent: Number(e.target.value) || 0 })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">State reserve %</Label>
              <Input
                type="number"
                step="1"
                min="0"
                max="50"
                value={state.preferences.stateTaxReservePercent}
                onChange={(e) =>
                  updatePreferences({ stateTaxReservePercent: Number(e.target.value) || 0 })
                }
              />
            </div>
            <div className="rounded-lg bg-muted p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Qualifying SE income</span>
                <span className="font-medium">{money(data.seGross)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Combined rate</span>
                <span className="font-medium">
                  {state.preferences.taxReservePercent + state.preferences.stateTaxReservePercent}%
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-1">
                <span className="text-muted-foreground">Target reserve</span>
                <span className="font-semibold">{money(data.reserveTarget)}</span>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-lg border border-info/30 bg-info/5 px-3 py-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
              These are planning estimates, not final tax liabilities or tax advice. Consult a tax
              professional for filing.
            </div>
          </div>
        </SectionCard>
        <SectionCard
          title="Payment History"
          action={
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" /> Add Payment
            </Button>
          }
        >
          {payments.length ? (
            <div className="space-y-2">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                >
                  <div>
                    <div className="text-sm font-medium capitalize text-foreground">
                      {p.type} payment
                    </div>
                    <div className="text-xs text-muted-foreground">{shortDate(p.date)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold tabular-nums">{money(p.amount)}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        deleteTaxPayment(p.id);
                        toast.success("Deleted");
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-24 items-center justify-center text-sm text-muted-foreground">
              No payments recorded for {year}
            </div>
          )}
        </SectionCard>
      </div>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Tax Payment</DialogTitle>
            <DialogDescription>
              Log a federal, state, or quarterly estimated payment.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Amount</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={payAmount ? payAmount / 100 : ""}
                  onChange={(e) =>
                    setPayAmount(Math.round((parseFloat(e.target.value) || 0) * 100))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Type</Label>
                <Select value={payType} onValueChange={setPayType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="federal">Federal</SelectItem>
                    <SelectItem value="state">State</SelectItem>
                    <SelectItem value="quarterly">Quarterly Estimated</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Date</Label>
              <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (payAmount <= 0) {
                  toast.error("Enter an amount");
                  return;
                }
                addTaxPayment({ year, amount: payAmount, type: payType as never, date: payDate });
                toast.success("Payment recorded");
                setAdding(false);
                setPayAmount(0);
                setPayDate(todayISO());
              }}
            >
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
