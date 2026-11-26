// Weekly summary card — shows the weekly financial digest in-app and
// provides a copy-to-clipboard / email-ready export. All figures are
// derived from real stored data.
import { useState } from "react";
import { Mail, Copy, FileText, Check } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { weeklySummary } from "@/lib/finance/weekly-summary";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function WeeklySummaryCard() {
  const { state } = useFinance();
  const [copied, setCopied] = useState(false);
  const summary = weeklySummary(state);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary.text);
      setCopied(true);
      toast.success("Weekly summary copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy — try selecting the text manually");
    }
  };

  const emailMailto = `mailto:?subject=${encodeURIComponent(
    "Weekly Financial Summary — RocketLedger",
  )}&body=${encodeURIComponent(summary.text)}`;

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" />
          <h3 className="font-display text-sm font-semibold text-foreground">
            Weekly Financial Summary
          </h3>
        </div>
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" onClick={copy} className="gap-1.5">
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">Copy</span>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <a href={emailMailto} className="gap-1.5">
              <Mail className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Email</span>
            </a>
          </Button>
        </div>
      </div>
      <div className="max-h-[50vh] overflow-y-auto bg-muted/20 p-4">
        <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-foreground">
          {summary.text}
        </pre>
      </div>
    </Card>
  );
}
