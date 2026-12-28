// Swipe-to-act wrapper for a list row.
//
// On a phone the ledger's row actions live behind a tap target at the far right
// of a horizontally scrolling table, which is the least reachable place on the
// screen. Swiping the row itself is the gesture people expect: right to confirm,
// left to delete.
//
// Only touch pointers drive it — a mouse drag would fight text selection and the
// inline-edit cells — and vertical movement is handed back to the page so
// scrolling a long ledger still works. `touch-action: pan-y` is what makes the
// browser leave horizontal gestures to us.
import { useRef, useState, type ReactNode } from "react";
import { Check, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** How far a row must travel before the gesture counts. */
const THRESHOLD = 72;
/** Cap on how far the row can be dragged. */
const MAX = 112;

export function SwipeRow({
  children,
  onSwipeRight,
  onSwipeLeft,
  rightLabel = "Confirm",
  leftLabel = "Delete",
  disabled = false,
  className,
}: {
  children: ReactNode;
  /** Swipe right (row moves right) — reveal on the left edge. */
  onSwipeRight?: (() => void) | undefined;
  /** Swipe left (row moves left) — reveal on the right edge. */
  onSwipeLeft?: (() => void) | undefined;
  rightLabel?: string;
  leftLabel?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  // Mirrors `dx` so pointerup reads the distance travelled even if React has
  // not re-rendered since the last pointermove.
  const dxRef = useRef(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const axis = useRef<"none" | "x" | "y">("none");
  // Set when a gesture ends in an action, so the click that follows the
  // pointerup does not also open the row's edit dialog.
  const swiped = useRef(false);

  const reset = () => {
    start.current = null;
    axis.current = "none";
    dxRef.current = 0;
    setDragging(false);
    setDx(0);
  };

  const enabled = !disabled && (!!onSwipeRight || !!onSwipeLeft);

  return (
    <div className={cn("relative overflow-hidden", className)}>
      {/* Action hints, revealed as the row slides. */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-between px-3">
        <span
          className={cn(
            "flex items-center gap-1.5 text-xs font-medium text-success transition-opacity",
            dx > 8 ? "opacity-100" : "opacity-0",
          )}
        >
          <Check className="h-4 w-4" /> {rightLabel}
        </span>
        <span
          className={cn(
            "flex items-center gap-1.5 text-xs font-medium text-destructive transition-opacity",
            dx < -8 ? "opacity-100" : "opacity-0",
          )}
        >
          {leftLabel} <Trash2 className="h-4 w-4" />
        </span>
      </div>
      <div
        style={{
          transform: dx ? `translateX(${dx}px)` : undefined,
          transition: dragging ? "none" : "transform 180ms ease-out",
          touchAction: "pan-y",
        }}
        onPointerDown={(e) => {
          if (!enabled || e.pointerType !== "touch") return;
          start.current = { x: e.clientX, y: e.clientY };
          axis.current = "none";
          swiped.current = false;
        }}
        onPointerMove={(e) => {
          if (!enabled || !start.current) return;
          const mx = e.clientX - start.current.x;
          const my = e.clientY - start.current.y;
          if (axis.current === "none") {
            if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
            // Vertical wins ties: a scroll should never turn into a delete.
            axis.current = Math.abs(mx) > Math.abs(my) ? "x" : "y";
            if (axis.current === "x") setDragging(true);
          }
          if (axis.current !== "x") return;
          // Only allow the direction that has an action behind it.
          if (mx > 0 && !onSwipeRight) return;
          if (mx < 0 && !onSwipeLeft) return;
          const clamped = Math.max(-MAX, Math.min(MAX, mx));
          dxRef.current = clamped;
          setDx(clamped);
        }}
        onPointerUp={() => {
          if (!enabled || !start.current) return;
          const travelled = dxRef.current;
          reset();
          if (travelled >= THRESHOLD && onSwipeRight) {
            swiped.current = true;
            onSwipeRight();
          } else if (travelled <= -THRESHOLD && onSwipeLeft) {
            swiped.current = true;
            onSwipeLeft();
          }
        }}
        onPointerCancel={reset}
        onClickCapture={(e) => {
          if (!swiped.current) return;
          swiped.current = false;
          e.stopPropagation();
          e.preventDefault();
        }}
      >
        {children}
      </div>
    </div>
  );
}
