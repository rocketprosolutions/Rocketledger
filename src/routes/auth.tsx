import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Mail, Lock, ArrowRight, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { InstallAppButton } from "@/components/finance/InstallAppButton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign in — RocketLedger" },
      {
        name: "description",
        content: "Sign in to your private RocketLedger finance dashboard.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Redirect already-signed-in users home (e.g. after accepting an invite).
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
        void navigate({ to: "/" });
      }
    });
    return () => data.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Enter email and password");
      return;
    }
    if (mode === "signup") {
      if (password.length < 6) {
        toast.error("Password must be at least 6 characters");
        return;
      }
      if (password !== confirm) {
        toast.error("Passwords don't match");
        return;
      }
    }
    setLoading(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        toast.success("Account created — signing you in…");
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      toast.success("Signed in");
      await navigate({ to: "/" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Authentication failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dark relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[oklch(0.12_0.03_260)] via-[oklch(0.14_0.035_260)] to-[oklch(0.1_0.03_260)] p-4 text-foreground">
      {/* Orbiting background stars */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {[
          { top: "12%", left: "18%", s: 2, d: "0s" },
          { top: "22%", left: "78%", s: 1, d: "0.5s" },
          { top: "35%", left: "8%", s: 1.5, d: "1s" },
          { top: "48%", left: "88%", s: 2, d: "1.5s" },
          { top: "62%", left: "12%", s: 1, d: "0.8s" },
          { top: "72%", left: "82%", s: 1.5, d: "2s" },
          { top: "85%", left: "28%", s: 2, d: "1.2s" },
          { top: "15%", left: "52%", s: 1, d: "2.5s" },
          { top: "58%", left: "62%", s: 1.5, d: "0.3s" },
          { top: "88%", left: "68%", s: 1, d: "1.8s" },
        ].map((st, i) => (
          <span
            key={i}
            className="orbit-twinkle absolute rounded-full bg-primary"
            style={{
              top: st.top,
              left: st.left,
              width: `${st.s * 3}px`,
              height: `${st.s * 3}px`,
              animationDelay: st.d,
            }}
          />
        ))}
      </div>
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="orbit-float relative mb-4 flex h-20 w-20 items-center justify-center">
            {/* Orbit ring 1 */}
            <div className="orbit-spin absolute -inset-5 rounded-full border border-primary/25">
              <span className="orbit-pulse absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_8px_var(--color-primary)]" />
            </div>
            {/* Orbit ring 2 (reverse) */}
            <div className="orbit-spin-reverse absolute -inset-9 rounded-full border border-info/20">
              <span className="orbit-pulse absolute left-1/2 top-0 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-info shadow-[0_0_6px_var(--color-info)]" />
            </div>
            {/* Logo */}
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-black p-1 shadow-xl ring-2 ring-primary/40">
              <img
                src="https://vibe.filesafe.space/1794182658360137575/attachments/27f8abec-b6e5-46b0-a737-ccaf8237b8fa.webp"
                alt="RocketLedger"
                className="h-full w-full rounded-xl object-contain"
              />
            </div>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
            RocketLedger
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your private financial life, all in one place.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-xl">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => setMode("signin")}
              className={cn(
                "rounded-md py-2 text-sm font-medium transition-colors",
                mode === "signin"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setMode("signup")}
              className={cn(
                "rounded-md py-2 text-sm font-medium transition-colors",
                mode === "signup"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Create account
            </button>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="pl-10"
                  autoComplete="email"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-10"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                />
              </div>
            </div>
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Confirm password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="••••••••"
                    className="pl-10"
                    autoComplete="new-password"
                  />
                </div>
              </div>
            )}
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  {mode === "signup" ? "Create account" : "Sign in"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            Email &amp; password only. Your financial data is private to your account.
          </p>
          <div className="mt-5 flex items-center justify-center border-t border-border pt-4">
            <InstallAppButton variant="outline" size="sm" showLabel />
          </div>
        </div>
      </div>
    </div>
  );
}
