// The one section system every page uses.
//
// RocketLedger pages are long: a page header, then several bands of cards.
// Before this, each page invented its own rhythm (`mt-4` here, `mt-7` there,
// a bare <h2> on one page and a SectionCard title on the next), so the same
// kind of group looked different depending on which page you were on.
//
// `PageSection` gives every band the same spacing, the same heading, an
// anchor id so it can be linked to, and an optional collapse that remembers
// the choice per browser. `SectionJumpNav` is the sticky pill bar that lets
// you jump between the bands instead of scrolling a wall of cards.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/finance/widgets";

const COLLAPSE_KEY = "rocketledger-section-collapsed";

function loadCollapsed(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(COLLAPSE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function saveCollapsed(next: Record<string, boolean>) {
  try {
    window.localStorage.setItem(COLLAPSE_KEY, JSON.stringify(next));
  } catch {
    /* private mode — the toggle still works for this visit */
  }
}

export interface PageSectionProps {
  /** Anchor id — also the key used to remember the collapsed state. */
  id: string;
  title: string;
  description?: string;
  action?: ReactNode;
  /** Show the collapse chevron. Off by default so short bands stay simple. */
  collapsible?: boolean;
  /** Start collapsed the first time this section is seen. */
  defaultCollapsed?: boolean;
  /** Pass-through for the guided tour's spotlight selector. */
  dataTour?: string;
  className?: string;
  children: ReactNode;
}

export function PageSection({
  id,
  title,
  description,
  action,
  collapsible = false,
  defaultCollapsed = false,
  dataTour,
  className,
  children,
}: PageSectionProps) {
  const [collapsed, setCollapsed] = useState(false);

  // Read the stored preference after mount: reading localStorage during render
  // would hydration-mismatch the server-rendered markup.
  useEffect(() => {
    if (!collapsible) return;
    const stored = loadCollapsed()[id];
    setCollapsed(stored === undefined ? defaultCollapsed : stored);
  }, [id, collapsible, defaultCollapsed]);

  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      const all = loadCollapsed();
      all[id] = next;
      saveCollapsed(all);
      return next;
    });
  };

  return (
    <section
      id={id}
      data-tour={dataTour}
      className={cn("mt-6 scroll-mt-24 first:mt-0", className)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <SectionHeading title={title} description={description} action={action} />
        </div>
        {collapsible && (
          <button
            type="button"
            onClick={toggle}
            aria-expanded={!collapsed}
            aria-controls={`${id}-body`}
            aria-label={collapsed ? `Expand ${title}` : `Collapse ${title}`}
            className="-mt-1 shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronDown
              className={cn("h-4 w-4 transition-transform", collapsed && "-rotate-90")}
            />
          </button>
        )}
      </div>
      {!collapsed && (
        <div id={`${id}-body`} className="min-w-0">
          {children}
        </div>
      )}
    </section>
  );
}

export interface JumpTarget {
  id: string;
  label: string;
}

/**
 * Sticky jump bar for a long page. Highlights the band you are looking at and
 * scrolls to a band on click, so the dashboard's seven groups are reachable
 * without a long scroll.
 */
export function SectionJumpNav({
  sections,
  className,
}: {
  sections: JumpTarget[];
  className?: string;
}) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const ids = useMemo(() => sections.map((s) => s.id), [sections]);
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!elements.length) return;

    observerRef.current?.disconnect();
    const observer = new IntersectionObserver(
      (entries) => {
        // Pick the topmost band currently in the viewport's upper half.
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActive(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -60% 0px", threshold: 0 },
    );
    elements.forEach((el) => observer.observe(el));
    observerRef.current = observer;
    return () => observer.disconnect();
  }, [ids]);

  const jump = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    setActive(id);
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <nav
      aria-label="Jump to section"
      className={cn(
        "sticky top-14 z-20 -mx-3 mb-4 border-b border-border/60 bg-background/85 px-3 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:top-16 sm:mx-0 sm:rounded-lg sm:border sm:px-2",
        className,
      )}
    >
      <div className="flex gap-1.5 overflow-x-auto pb-0.5 touch-scroll">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => jump(s.id)}
            aria-current={active === s.id ? "true" : undefined}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors",
              active === s.id
                ? "bg-primary text-primary-foreground"
                : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
