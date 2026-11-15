import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalIcon } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, todayISO, shortDate, daysBetween } from "@/lib/finance/money";
import { calendarEvents, upcomingBills } from "@/lib/finance/selectors";
import { AppLayout } from "@/components/finance/AppLayout";
import { SectionCard, EmptyState } from "@/components/finance/widgets";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { CalEvent } from "@/lib/finance/selectors";

export const Route = createFileRoute("/_authenticated/calendar")({
  head: () => ({
    meta: [
      { title: "Financial Calendar — MyFinance Pro" },
      {
        name: "description",
        content:
          "View paydays, bill due dates, debt payments, and savings contributions on a calendar.",
      },
      { property: "og:title", content: "Financial Calendar — MyFinance Pro" },
      { property: "og:description", content: "Financial calendar of upcoming events." },
    ],
  }),
  component: CalendarPage,
});

const TYPE_COLORS: Record<CalEvent["type"], string> = {
  income: "bg-success/20 text-success border-success/30",
  bill: "bg-destructive/20 text-destructive border-destructive/30",
  debt: "bg-warning/20 text-warning border-warning/30",
  savings: "bg-info/20 text-info border-info/30",
  tax: "bg-chart-5/20 text-chart-5 border-chart-5/30",
  goal: "bg-chart-2/20 text-chart-2 border-chart-2/30",
};

function CalendarPage() {
  const { state } = useFinance();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const events = useMemo(() => calendarEvents(state, year, month), [state, year, month]);

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const eventsByDay = useMemo(() => {
    const map = new Map<number, CalEvent[]>();
    for (const e of events) {
      const d = new Date(e.date + "T00:00:00").getDate();
      if (!map.has(d)) map.set(d, []);
      map.get(d)!.push(e);
    }
    return map;
  }, [events]);

  const prevMonth = () => {
    if (month === 0) {
      setYear(year - 1);
      setMonth(11);
    } else setMonth(month - 1);
  };
  const nextMonth = () => {
    if (month === 11) {
      setYear(year + 1);
      setMonth(0);
    } else setMonth(month + 1);
  };

  const upcoming7 = upcomingBills(state, 7);
  const upcoming14 = upcomingBills(state, 14);
  const upcoming30 = upcomingBills(state, 30);

  return (
    <AppLayout title="Financial Calendar" description="Paydays, bills & obligations">
      <div className="mb-4 flex items-center gap-2">
        <Button size="icon" variant="outline" onClick={prevMonth}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button size="icon" variant="outline" onClick={nextMonth}>
          <ChevronRight className="h-4 w-4" />
        </Button>
        <h2 className="font-display text-lg font-semibold">
          {new Date(year, month, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
        </h2>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setYear(today.getFullYear());
            setMonth(today.getMonth());
          }}
        >
          Today
        </Button>
      </div>

      <Tabs defaultValue="month">
        <TabsList>
          <TabsTrigger value="month">Month</TabsTrigger>
          <TabsTrigger value="agenda">Agenda</TabsTrigger>
        </TabsList>
        <TabsContent value="month">
          <SectionCard title="Calendar">
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-muted-foreground sm:text-xs">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-2">
                  <span className="sm:hidden">{d[0]}</span>
                  <span className="hidden sm:inline">{d}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
              {cells.map((day, i) => {
                const isToday =
                  day === today.getDate() &&
                  month === today.getMonth() &&
                  year === today.getFullYear();
                const dayEvents = day ? eventsByDay.get(day) || [] : [];
                return (
                  <div
                    key={i}
                    className={`min-h-[48px] rounded-lg border p-1 sm:min-h-[72px] ${day ? "border-border" : "border-transparent"} ${isToday ? "bg-primary/5 ring-1 ring-primary" : ""}`}
                  >
                    {day && (
                      <div className="mb-0.5 text-[10px] font-medium text-foreground sm:mb-1 sm:text-xs">
                        {day}
                      </div>
                    )}
                    <div className="space-y-0.5">
                      {dayEvents.slice(0, 2).map((e) => (
                        <div
                          key={e.id}
                          className={`truncate rounded border px-1 py-0.5 text-[9px] sm:text-[10px] ${TYPE_COLORS[e.type]}`}
                          title={`${e.title} · ${money(e.amount)}`}
                        >
                          {e.title}
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <div className="text-[9px] text-muted-foreground sm:text-[10px]">
                          +{dayEvents.length - 2} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionCard>
        </TabsContent>
        <TabsContent value="agenda">
          <div className="grid gap-4 lg:grid-cols-3">
            <SectionCard title="Next 7 Days">
              <AgendaList events={upcoming7} />
            </SectionCard>
            <SectionCard title="Next 14 Days">
              <AgendaList events={upcoming14} />
            </SectionCard>
            <SectionCard title="Next 30 Days">
              <AgendaList events={upcoming30} />
            </SectionCard>
          </div>
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}

function AgendaList({
  events,
}: {
  events: { id: string; name: string; dueDate: string; amountDue: number; status: string }[];
}) {
  if (!events.length)
    return (
      <div className="flex h-24 items-center justify-center text-sm text-muted-foreground">
        <CalIcon className="mr-2 h-4 w-4" /> Nothing scheduled
      </div>
    );
  return (
    <div className="space-y-2">
      {events.map((e) => (
        <div
          key={e.id}
          className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
        >
          <div>
            <div className="text-sm font-medium text-foreground">{e.name}</div>
            <div className="text-xs text-muted-foreground">
              {shortDate(e.dueDate)} · {daysBetween(todayISO(), e.dueDate)}d
            </div>
          </div>
          <span className="text-sm font-semibold tabular-nums">{money(e.amountDue)}</span>
        </div>
      ))}
    </div>
  );
}
