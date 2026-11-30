// A compact calculator dialog accessible from the header on every page.
// Standard arithmetic with a running tape history, themed to the design system.
import { useEffect, useState, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { Delete, Equal } from "lucide-react";

type Op = "+" | "−" | "×" | "÷" | null;

interface TapeEntry {
  expr: string;
  result: string;
}

export function CalculatorDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [display, setDisplay] = useState("0");
  const [previous, setPrevious] = useState<number | null>(null);
  const [op, setOp] = useState<Op>(null);
  const [waitingForOperand, setWaitingForOperand] = useState(false);
  const [tape, setTape] = useState<TapeEntry[]>([]);

  // Reset on open
  useEffect(() => {
    if (open) {
      setDisplay("0");
      setPrevious(null);
      setOp(null);
      setWaitingForOperand(false);
    }
  }, [open]);

  const compute = (a: number, b: number, operator: Op): number => {
    switch (operator) {
      case "+":
        return a + b;
      case "−":
        return a - b;
      case "×":
        return a * b;
      case "÷":
        return b === 0 ? NaN : a / b;
      default:
        return b;
    }
  };

  const inputDigit = (d: string) => {
    if (waitingForOperand) {
      setDisplay(d);
      setWaitingForOperand(false);
    } else {
      setDisplay(display === "0" ? d : display + d);
    }
  };

  const inputDecimal = () => {
    if (waitingForOperand) {
      setDisplay("0.");
      setWaitingForOperand(false);
      return;
    }
    if (!display.includes(".")) setDisplay(display + ".");
  };

  const clearAll = () => {
    setDisplay("0");
    setPrevious(null);
    setOp(null);
    setWaitingForOperand(false);
  };

  const clearEntry = () => {
    setDisplay("0");
  };

  const backspace = () => {
    if (waitingForOperand) return;
    setDisplay(display.length > 1 ? display.slice(0, -1) : "0");
  };

  const toggleSign = () => {
    setDisplay(display.startsWith("-") ? display.slice(1) : display === "0" ? "0" : "-" + display);
  };

  const percent = () => {
    const val = parseFloat(display) / 100;
    setDisplay(String(val));
  };

  const applyOp = (nextOp: Op) => {
    const current = parseFloat(display);
    if (previous === null) {
      setPrevious(current);
    } else if (op) {
      const result = compute(previous, current, op);
      setPrevious(result);
      setDisplay(formatNum(result));
    }
    setOp(nextOp);
    setWaitingForOperand(true);
  };

  const equals = useCallback(() => {
    if (op === null || previous === null) return;
    const current = parseFloat(display);
    const result = compute(previous, current, op);
    const resultStr = Number.isNaN(result) ? "Error" : formatNum(result);
    setTape((t) => [
      ...t,
      { expr: `${formatNum(previous)} ${op} ${formatNum(current)} =`, result: resultStr },
    ]);
    setDisplay(resultStr);
    setPrevious(null);
    setOp(null);
    setWaitingForOperand(true);
  }, [display, op, previous]);

  // Keyboard support while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (k >= "0" && k <= "9") inputDigit(k);
      else if (k === ".") inputDecimal();
      else if (k === "+") applyOp("+");
      else if (k === "-") applyOp("−");
      else if (k === "*") applyOp("×");
      else if (k === "/") {
        e.preventDefault();
        applyOp("÷");
      } else if (k === "Enter" || k === "=") {
        e.preventDefault();
        equals();
      } else if (k === "Backspace") backspace();
      else if (k === "Escape") clearAll();
      else if (k === "%") percent();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, display, op, previous, waitingForOperand]);

  const clearTape = () => setTape([]);

  const Key = ({
    label,
    onClick,
    variant = "default",
    className,
    wide,
  }: {
    label: React.ReactNode;
    onClick: () => void;
    variant?: "default" | "primary" | "ghost";
    className?: string;
    wide?: boolean;
  }) => (
    <Button
      variant={variant === "primary" ? "default" : variant === "ghost" ? "ghost" : "secondary"}
      onClick={onClick}
      className={cn(
        "h-12 text-base font-semibold transition-colors",
        variant === "primary" && "bg-primary text-primary-foreground hover:bg-primary/90",
        wide && "col-span-2",
        className,
      )}
    >
      {label}
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs gap-0 p-0 sm:max-w-sm">
        <DialogHeader className="px-4 pt-4">
          <DialogTitle className="font-display text-base">Calculator</DialogTitle>
        </DialogHeader>

        {/* Display */}
        <div className="px-4 pt-1">
          <div className="rounded-lg border border-border bg-muted/40 px-3 py-3 text-right">
            <div className="min-h-5 truncate text-xs text-muted-foreground">
              {previous !== null && op ? `${formatNum(previous)} ${op}` : "\u00A0"}
            </div>
            <div className="truncate font-display text-3xl font-bold tracking-tight text-foreground">
              {display}
            </div>
          </div>
        </div>

        {/* Tape */}
        {tape.length > 0 && (
          <div className="px-4 pt-2">
            <ScrollArea className="h-16 rounded-lg border border-border bg-muted/20 px-2">
              <div className="py-1 text-right text-xs">
                {tape.map((t, i) => (
                  <div key={i} className="text-muted-foreground">
                    <span>{t.expr} </span>
                    <span className="font-semibold text-foreground">{t.result}</span>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <button
              onClick={clearTape}
              className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground hover:text-foreground"
            >
              Clear history
            </button>
          </div>
        )}

        {/* Keypad */}
        <div className="grid grid-cols-4 gap-1.5 p-4">
          <Key label="AC" onClick={clearAll} variant="ghost" />
          <Key label="±" onClick={toggleSign} variant="ghost" />
          <Key label="%" onClick={percent} variant="ghost" />
          <Key label="÷" onClick={() => applyOp("÷")} variant="primary" />

          <Key label="7" onClick={() => inputDigit("7")} />
          <Key label="8" onClick={() => inputDigit("8")} />
          <Key label="9" onClick={() => inputDigit("9")} />
          <Key label="×" onClick={() => applyOp("×")} variant="primary" />

          <Key label="4" onClick={() => inputDigit("4")} />
          <Key label="5" onClick={() => inputDigit("5")} />
          <Key label="6" onClick={() => inputDigit("6")} />
          <Key label="−" onClick={() => applyOp("−")} variant="primary" />

          <Key label="1" onClick={() => inputDigit("1")} />
          <Key label="2" onClick={() => inputDigit("2")} />
          <Key label="3" onClick={() => inputDigit("3")} />
          <Key label="+" onClick={() => applyOp("+")} variant="primary" />

          <Key label="0" onClick={() => inputDigit("0")} wide />
          <Key label="." onClick={inputDecimal} />
          <Key label={<Equal className="mx-auto h-4 w-4" />} onClick={equals} variant="primary" />

          <Key
            label={<Delete className="mx-auto h-4 w-4" />}
            onClick={backspace}
            variant="ghost"
            className="col-span-2"
          />
          <Key label="CE" onClick={clearEntry} variant="ghost" className="col-span-2" />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function formatNum(n: number): string {
  if (!Number.isFinite(n)) return "Error";
  // Trim long decimals but keep integers clean
  const rounded = Math.round((n + Number.EPSILON) * 1e8) / 1e8;
  return String(rounded);
}
