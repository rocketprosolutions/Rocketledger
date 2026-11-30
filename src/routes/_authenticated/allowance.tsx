import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  RotateCcw,
  Banknote,
  Users,
  CheckCircle2,
  Circle,
  Gift,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, todayISO, shortDate } from "@/lib/finance/money";
import {
  kidAge,
  choresForKid,
  earnedPending,
  totalPaid,
  paymentsForKid,
} from "@/lib/finance/allowance-ops";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { Kid, Chore } from "@/lib/finance/types";
import { GreenlightSyncCard } from "@/components/finance/GreenlightSyncCard";

export const Route = createFileRoute("/_authenticated/allowance")({
  head: () => ({
    meta: [
      { title: "Kids Allowance — RocketLedger" },
      {
        name: "description",
        content:
          "Track kids' chores, chore pay amounts, and allowance payouts for children under 18.",
      },
      { property: "og:title", content: "Kids Allowance — RocketLedger" },
      {
        property: "og:description",
        content: "Track chores, chore pay, and allowance for kids under 18.",
      },
    ],
  }),
  component: AllowancePage,
});

const KID_COLORS = [
  "#5b8def",
  "#10b981",
  "#f59e0b",
  "#a855f7",
  "#ef4444",
  "#0ea5e9",
  "#ec4899",
  "#84cc16",
];

const CADENCE_LABELS: Record<Chore["cadence"], string> = {
  "one-time": "One-time",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

function AllowancePage() {
  const {
    state,
    addKid,
    updateKid,
    deleteKid,
    addChore,
    updateChore,
    deleteChore,
    toggleChore,
    payAllowance,
    deleteAllowancePayment,
  } = useFinance();
  const kids = state.kids ?? [];
  const [kidDialog, setKidDialog] = useState(false);
  const [editingKid, setEditingKid] = useState<Kid | null>(null);
  const [confirmDelKid, setConfirmDelKid] = useState<string | null>(null);
  const [choreDialog, setChoreDialog] = useState<{ kidId: string; chore: Chore | null } | null>(
    null,
  );
  const [payDialog, setPayDialog] = useState<Kid | null>(null);
  const [payAmt, setPayAmt] = useState(0);

  const totalEarnedAll = kids.reduce((sum, k) => sum + earnedPending(state, k.id), 0);
  const totalPaidAll = kids.reduce((sum, k) => sum + totalPaid(state, k.id), 0);

  return (
    <AppLayout
      title="Kids Allowance"
      description="Chores & allowance for kids under 18"
      actions={
        <Button
          size="sm"
          onClick={() => {
            setEditingKid(null);
            setKidDialog(true);
          }}
        >
          <Plus className="h-4 w-4" /> Add Kid
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Active Kids"
          value={String(kids.length)}
          tone="info"
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Pending Payout"
          value={money(totalEarnedAll)}
          tone="positive"
          sub="From completed chores"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <StatCard
          label="Total Paid Out"
          value={money(totalPaidAll)}
          tone="default"
          sub="All time"
          icon={<Banknote className="h-5 w-5" />}
        />
        <StatCard
          label="Chores Tracked"
          value={String(state.chores?.length ?? 0)}
          tone="default"
          icon={<Gift className="h-5 w-5" />}
        />
      </div>

      {kids.length === 0 ? (
        <div className="mt-6">
          <SectionCard title="Kids">
            <EmptyState
              title="No kids added yet"
              description="Add a child to start tracking chores, chore pay, and allowance payouts."
              action={
                <Button
                  onClick={() => {
                    setEditingKid(null);
                    setKidDialog(true);
                  }}
                >
                  <Plus className="h-4 w-4" /> Add Kid
                </Button>
              }
            />
          </SectionCard>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {kids.map((kid) => {
            const chores = choresForKid(state, kid.id);
            const pending = earnedPending(state, kid.id);
            const paid = totalPaid(state, kid.id);
            const doneCount = chores.filter((c) => c.status === "done").length;
            const totalChores = chores.length;
            const pct = totalChores > 0 ? (doneCount / totalChores) * 100 : 0;
            const age = kidAge(kid);
            const history = paymentsForKid(state, kid.id);
            return (
              <SectionCard
                key={kid.id}
                title={
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: kid.color }}
                    >
                      {kid.name.charAt(0).toUpperCase()}
                    </span>
                    <span>{kid.name}</span>
                    <Badge variant="outline" className="text-[10px]">
                      Age {age}
                    </Badge>
                  </div>
                }
                action={
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      onClick={() => {
                        setPayDialog(kid);
                        setPayAmt(pending);
                      }}
                    >
                      <Banknote className="h-4 w-4" /> Pay {money(pending)}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        setEditingKid(kid);
                        setKidDialog(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => setConfirmDelKid(kid.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                }
              >
                {/* Summary strip */}
                <div className="mb-4 grid grid-cols-3 gap-3">
                  <div className="rounded-lg bg-muted px-3 py-2">
                    <div className="text-xs text-muted-foreground">Chores done</div>
                    <div className="text-sm font-semibold">
                      {doneCount} / {totalChores}
                    </div>
                  </div>
                  <div className="rounded-lg bg-muted px-3 py-2">
                    <div className="text-xs text-muted-foreground">Pending payout</div>
                    <div className="text-sm font-semibold text-success">{money(pending)}</div>
                  </div>
                  <div className="rounded-lg bg-muted px-3 py-2">
                    <div className="text-xs text-muted-foreground">Total paid</div>
                    <div className="text-sm font-semibold">{money(paid)}</div>
                  </div>
                </div>
                <Progress value={pct} className="mb-4 h-2" />

                {/* Chores list */}
                {chores.length > 0 ? (
                  <div className="space-y-1.5">
                    {chores.map((c) => (
                      <div
                        key={c.id}
                        className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                          c.status === "done"
                            ? "border-success/30 bg-success/5"
                            : "border-border bg-background"
                        }`}
                      >
                        <button
                          onClick={() => toggleChore(c.id)}
                          className="shrink-0"
                          aria-label={c.status === "done" ? "Mark pending" : "Mark done"}
                        >
                          {c.status === "done" ? (
                            <CheckCircle2 className="h-5 w-5 text-success" />
                          ) : (
                            <Circle className="h-5 w-5 text-muted-foreground hover:text-foreground" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`truncate text-sm font-medium ${
                              c.status === "done"
                                ? "text-muted-foreground line-through"
                                : "text-foreground"
                            }`}
                          >
                            {c.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {CADENCE_LABELS[c.cadence]}
                            {c.dueDate ? ` · due ${shortDate(c.dueDate)}` : ""}
                            {c.lastCompletedAt && c.cadence !== "one-time"
                              ? ` · last ${shortDate(c.lastCompletedAt.slice(0, 10))}`
                              : ""}
                          </div>
                        </div>
                        <div className="shrink-0 text-sm font-semibold text-success">
                          {money(c.payAmount)}
                        </div>
                        <div className="flex shrink-0 gap-0.5">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => setChoreDialog({ kidId: kid.id, chore: c })}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => deleteChore(c.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    No chores yet — add one below.
                  </p>
                )}

                <div className="mt-3">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setChoreDialog({ kidId: kid.id, chore: null })}
                  >
                    <Plus className="h-4 w-4" /> Add Chore
                  </Button>
                </div>

                {/* Payment history */}
                {history.length > 0 && (
                  <div className="mt-5 border-t border-border pt-4">
                    <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <RotateCcw className="h-3.5 w-3.5" /> Allowance History
                    </div>
                    <div className="space-y-1">
                      {history.slice(0, 5).map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-muted/50"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground">{shortDate(p.date)}</span>
                            {p.note && (
                              <span className="text-xs text-muted-foreground">· {p.note}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-success">{money(p.amount)}</span>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-6 w-6"
                              onClick={() => deleteAllowancePayment(p.id)}
                            >
                              <Trash2 className="h-3 w-3 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <GreenlightSyncCard kid={kid} />
              </SectionCard>
            );
          })}
        </div>
      )}

      {/* Add/Edit Kid dialog */}
      <KidDialog
        open={kidDialog}
        editing={editingKid}
        onOpenChange={(v) => {
          setKidDialog(v);
          if (!v) setEditingKid(null);
        }}
        onAdd={addKid}
        onUpdate={updateKid}
      />

      {/* Add/Edit Chore dialog */}
      <ChoreDialog
        open={!!choreDialog}
        kidId={choreDialog?.kidId ?? null}
        editing={choreDialog?.chore ?? null}
        onOpenChange={(v) => {
          if (!v) setChoreDialog(null);
        }}
        onAdd={addChore}
        onUpdate={updateChore}
      />

      {/* Pay allowance dialog */}
      <Dialog open={!!payDialog} onOpenChange={(v) => !v && setPayDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pay Allowance — {payDialog?.name}</DialogTitle>
            <DialogDescription>
              Records a payout. Pending chore earnings stay tracked separately.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Amount</Label>
            <Input
              type="number"
              step="0.01"
              value={payAmt ? payAmt / 100 : ""}
              onChange={(e) => setPayAmt(Math.round((parseFloat(e.target.value) || 0) * 100))}
              placeholder="0.00"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayDialog(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!payDialog) return;
                if (payAmt <= 0) {
                  toast.error("Enter an amount");
                  return;
                }
                payAllowance(payDialog.id, payAmt, todayISO());
                toast.success(`Paid ${money(payAmt)} to ${payDialog.name}`);
                setPayDialog(null);
                setPayAmt(0);
              }}
            >
              Pay {payAmt ? money(payAmt) : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete kid confirm */}
      <Dialog open={!!confirmDelKid} onOpenChange={(v) => !v && setConfirmDelKid(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete kid?</DialogTitle>
            <DialogDescription>
              This removes the kid, their chores, and all allowance history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelKid(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (confirmDelKid) {
                  deleteKid(confirmDelKid);
                  toast.success("Kid deleted");
                  setConfirmDelKid(null);
                }
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}

function KidDialog({
  open,
  editing,
  onOpenChange,
  onAdd,
  onUpdate,
}: {
  open: boolean;
  editing: Kid | null;
  onOpenChange: (v: boolean) => void;
  onAdd: (k: Omit<Kid, "id" | "createdAt" | "updatedAt">) => void;
  onUpdate: (id: string, patch: Partial<Kid>) => void;
}) {
  const [name, setName] = useState(editing?.name || "");
  const [birthdate, setBirthdate] = useState(editing?.birthdate || "");
  const [color, setColor] = useState<string>(editing?.color ?? KID_COLORS[0] ?? "#5b8def");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Kid" : "Add Kid"}</DialogTitle>
          <DialogDescription>Track chores and allowance for a child under 18.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Name *</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Child's name"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Birthdate *</Label>
            <Input type="date" value={birthdate} onChange={(e) => setBirthdate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Color</Label>
            <div className="flex flex-wrap gap-2">
              {KID_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`h-8 w-8 rounded-full border-2 transition-transform ${
                    color === c ? "scale-110 border-foreground" : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Pick color ${c}`}
                />
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!name.trim()) {
                toast.error("Enter a name");
                return;
              }
              if (!birthdate) {
                toast.error("Enter a birthdate");
                return;
              }
              if (editing) {
                onUpdate(editing.id, { name: name.trim(), birthdate, color });
                toast.success("Kid updated");
              } else {
                onAdd({ name: name.trim(), birthdate, color });
                toast.success("Kid added");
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

function ChoreDialog({
  open,
  kidId,
  editing,
  onOpenChange,
  onAdd,
  onUpdate,
}: {
  open: boolean;
  kidId: string | null;
  editing: Chore | null;
  onOpenChange: (v: boolean) => void;
  onAdd: (c: Omit<Chore, "id" | "createdAt" | "updatedAt">) => void;
  onUpdate: (id: string, patch: Partial<Chore>) => void;
}) {
  const [name, setName] = useState(editing?.name || "");
  const [payAmount, setPayAmount] = useState(editing?.payAmount || 0);
  const [cadence, setCadence] = useState<Chore["cadence"]>(editing?.cadence || "weekly");
  const [dueDate, setDueDate] = useState(editing?.dueDate || todayISO());
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Chore" : "Add Chore"}</DialogTitle>
          <DialogDescription>Set a chore and how much it pays to complete.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Chore *</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Take out trash"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Pay Amount *</Label>
              <Input
                type="number"
                step="0.01"
                value={payAmount ? payAmount / 100 : ""}
                onChange={(e) => setPayAmount(Math.round((parseFloat(e.target.value) || 0) * 100))}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Resets</Label>
              <Select value={cadence} onValueChange={(v) => setCadence(v as Chore["cadence"])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CADENCE_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {cadence !== "one-time" && (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Due Date</Label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!kidId) return;
              if (!name.trim()) {
                toast.error("Enter a chore name");
                return;
              }
              if (payAmount <= 0) {
                toast.error("Enter a pay amount");
                return;
              }
              if (editing) {
                onUpdate(editing.id, {
                  name: name.trim(),
                  payAmount,
                  cadence,
                  dueDate: cadence === "one-time" ? null : dueDate,
                });
                toast.success("Chore updated");
              } else {
                onAdd({
                  kidId,
                  name: name.trim(),
                  payAmount,
                  cadence,
                  status: "pending",
                  lastCompletedAt: null,
                  dueDate: cadence === "one-time" ? null : dueDate,
                });
                toast.success("Chore added");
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
