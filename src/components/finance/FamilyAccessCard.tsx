import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
// (no-op import grouping preserved)
import {
  inviteFamilyMember,
  listFamilyMembers,
  updateFamilyMember,
  removeFamilyMember,
  type FamilyMemberDTO,
} from "@/lib/finance/family.functions";
import { useMembership } from "@/lib/finance/membership";
import { SectionCard } from "@/components/finance/widgets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Users, UserPlus, Trash2, Eye, Pencil, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

export function FamilyAccessCard() {
  const { membership } = useMembership();
  const inviteFn = useServerFn(inviteFamilyMember);
  const listFn = useServerFn(listFamilyMembers);
  const updateFn = useServerFn(updateFamilyMember);
  const removeFn = useServerFn(removeFamilyMember);

  const [members, setMembers] = useState<FamilyMemberDTO[] | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"viewer" | "editor">("viewer");
  const [busy, setBusy] = useState(false);

  // Viewers are read-only; owners and editor members can invite/manage.
  const canManage = membership?.role === "owner" || membership?.access === "editor";

  if (!canManage) {
    return (
      <SectionCard
        title="Family Access"
        action={<Users className="h-4 w-4 text-muted-foreground" />}
      >
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>You are viewing this account as a read-only family member.</p>
          <p className="text-xs">Ask the owner or an editor to invite new family members.</p>
        </div>
      </SectionCard>
    );
  }

  const load = async () => {
    try {
      const list = (await listFn()) as FamilyMemberDTO[];
      setMembers(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load members");
    }
  };

  // Lazy-load on first expand
  if (members === null) {
    void load();
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    try {
      const m = (await inviteFn({ data: { email: email.trim(), role } })) as FamilyMemberDTO;
      setMembers((prev) => (prev ? [m, ...prev] : [m]));
      setEmail("");
      toast.success(
        `Invitation email sent to ${m.email}. They'll create their own password and be linked to your account when they sign in.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invite failed");
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (id: string, newRole: "viewer" | "editor") => {
    try {
      const m = (await updateFn({ data: { id, role: newRole } })) as FamilyMemberDTO;
      setMembers((prev) => (prev ? prev.map((x) => (x.id === id ? m : x)) : prev));
      toast.success("Access level updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  };

  const handleRemove = async (id: string, emailAddr: string) => {
    if (!confirm(`Remove ${emailAddr}? They will lose access immediately.`)) return;
    try {
      await removeFn({ data: { id } });
      setMembers((prev) => (prev ? prev.filter((x) => x.id !== id) : prev));
      toast.success("Member removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Remove failed");
    }
  };

  return (
    <SectionCard title="Family Access" action={<Users className="h-4 w-4 text-muted-foreground" />}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Invite a family member by email. When they create a RocketLedger account with that exact
          email, they'll be automatically linked to your shared financial data. Choose whether they
          can only view, or view and edit.
        </p>

        <form onSubmit={handleInvite} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label className="text-xs font-medium">Email address</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="family@example.com"
                className="pl-10"
              />
            </div>
          </div>
          <div className="w-full space-y-1.5 sm:w-36">
            <Label className="text-xs font-medium">Access</Label>
            <Select value={role} onValueChange={(v) => setRole(v as "viewer" | "editor")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="viewer">View only</SelectItem>
                <SelectItem value="editor">Full access</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={busy} className="sm:mb-0">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            Invite
          </Button>
        </form>

        <div className="space-y-2">
          {members === null ? (
            <p className="text-xs text-muted-foreground">Loading members…</p>
          ) : members.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No family members yet. Invite someone to share your account.
            </p>
          ) : (
            members.map((m) => (
              <div
                key={m.id}
                className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground">{m.email}</span>
                    <Badge
                      variant="secondary"
                      className={
                        m.status === "active"
                          ? "bg-success/15 text-success-foreground"
                          : m.status === "pending"
                            ? "bg-warning/15 text-warning-foreground"
                            : "bg-destructive/15 text-destructive"
                      }
                    >
                      {m.status === "active"
                        ? "Active"
                        : m.status === "pending"
                          ? "Pending"
                          : "Revoked"}
                    </Badge>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    {m.role === "viewer" ? (
                      <>
                        <Eye className="h-3 w-3" /> View only
                      </>
                    ) : (
                      <>
                        <Pencil className="h-3 w-3" /> Full access
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Select
                    value={m.role}
                    onValueChange={(v) => handleRoleChange(m.id, v as "viewer" | "editor")}
                  >
                    <SelectTrigger className="h-8 w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="viewer">View only</SelectItem>
                      <SelectItem value="editor">Full access</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => handleRemove(m.id, m.email)}
                    aria-label="Remove member"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </SectionCard>
  );
}
