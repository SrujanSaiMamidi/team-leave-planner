/**
 * Team calendar: which people are away on each day of a month, from approved
 * leave only. Reasons are never shown. A person can pick another team.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { apiJson, formatShortDate } from "@/lib/leave-ui";
import { cn } from "@/lib/utils";

type CalendarResponse = {
  teams: string[];
  team: string;
  month: string;
  rows: { personName: string; startDate: string; endDate: string }[];
};

function monthLabel(year: number, monthIndex: number): string {
  return new Date(Date.UTC(year, monthIndex, 1)).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function Calendar() {
  const { user } = useAuth();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [monthIndex, setMonthIndex] = useState(today.getMonth());
  const [pickedTeam, setPickedTeam] = useState<string | null>(null);

  const month = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  const team = pickedTeam ?? user?.team ?? "";
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const isCurrentMonth = year === today.getFullYear() && monthIndex === today.getMonth();
  const todayDay = today.getDate();

  const query = useQuery({
    queryKey: ["calendar", team, month],
    queryFn: () => {
      const params = new URLSearchParams({ team, month });
      return apiJson<CalendarResponse>(`/api/calendar?${params.toString()}`);
    },
    enabled: team !== "",
  });

  function shiftMonth(step: number) {
    const next = new Date(Date.UTC(year, monthIndex + step, 1));
    setYear(next.getUTCFullYear());
    setMonthIndex(next.getUTCMonth());
  }

  if (!user) return null;

  const dayMeta = Array.from({ length: daysInMonth }, (_, idx) => {
    const day = idx + 1;
    const weekday = new Date(Date.UTC(year, monthIndex, day)).getUTCDay();
    return {
      day,
      isWeekend: weekday === 0 || weekday === 6,
      isToday: isCurrentMonth && day === todayDay,
    };
  });

  // Each bar covers the days of one approved leave that fall inside this month.
  const people = new Map<string, { startDay: number; endDay: number; startDate: string; endDate: string }[]>();
  for (const row of query.data?.rows ?? []) {
    const startDay = row.startDate < `${month}-01` ? 1 : Number(row.startDate.slice(8, 10));
    const endDay =
      row.endDate > `${month}-${String(daysInMonth).padStart(2, "0")}`
        ? daysInMonth
        : Number(row.endDate.slice(8, 10));
    const bars = people.get(row.personName) ?? [];
    bars.push({ startDay, endDay, startDate: row.startDate, endDate: row.endDate });
    people.set(row.personName, bars);
  }

  const gridTemplate = `minmax(9.5rem, 12.5rem) repeat(${daysInMonth}, minmax(1.5rem, 1fr))`;

  return (
    <PageContainer>
      <PageHeader
        title="Team calendar"
        description="Approved leave for each person. Reasons are not shown."
      />

      <div className="flex flex-col gap-4 rounded-lg border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Previous month" onClick={() => shiftMonth(-1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <h2 className="min-w-[12rem] text-center text-base font-semibold sm:text-lg">
            {monthLabel(year, monthIndex)}
          </h2>
          <Button variant="outline" size="icon" aria-label="Next month" onClick={() => shiftMonth(1)}>
            <ChevronRight className="size-4" />
          </Button>
          {!isCurrentMonth ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setYear(today.getFullYear());
                setMonthIndex(today.getMonth());
              }}
            >
              Today
            </Button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-end gap-4">
          <div className="hidden items-center gap-3 text-xs text-muted-foreground sm:flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block size-3 rounded-sm bg-primary" aria-hidden="true" />
              Approved leave
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block size-3 rounded-sm border bg-muted" aria-hidden="true" />
              Weekend
            </span>
          </div>
          <div className="space-y-1">
            <label htmlFor="calendar-team" className="block text-sm font-medium">
              Team
            </label>
            <select
              id="calendar-team"
              value={team}
              onChange={(e) => setPickedTeam(e.target.value)}
              className="block h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              disabled={!query.data}
            >
              {(query.data?.teams ?? [user.team]).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {query.isPending ? (
        <LoadingState variant="table" count={4} />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : query.data.rows.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Nobody is away this month"
          description="Approved leave for this team will appear here."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="overflow-x-auto p-0">
            <div
              role="table"
              aria-label={`Approved leave for ${team}, ${monthLabel(year, monthIndex)}`}
              className="min-w-max divide-y divide-border"
            >
              <div
                role="row"
                className="grid items-center bg-muted/50 text-xs font-medium text-muted-foreground"
                style={{ gridTemplateColumns: gridTemplate }}
              >
                <div
                  role="columnheader"
                  className="sticky left-0 z-10 border-r bg-muted/95 px-4 py-2.5 text-left font-semibold text-foreground backdrop-blur"
                >
                  Person
                </div>
                {dayMeta.map((d) => (
                  <div
                    key={d.day}
                    role="columnheader"
                    className={cn(
                      "py-2.5 text-center tabular-nums",
                      d.isWeekend && "bg-muted/70 text-muted-foreground/80",
                      d.isToday && "bg-primary/15 font-semibold text-primary",
                    )}
                  >
                    {d.day}
                  </div>
                ))}
              </div>
              {[...people.entries()].map(([personName, bars]) => (
                <div
                  key={personName}
                  role="row"
                  className="grid items-center py-2"
                  style={{ gridTemplateColumns: gridTemplate }}
                >
                  <div
                    role="cell"
                    className="sticky left-0 z-10 truncate border-r bg-card/95 px-4 py-1 text-sm font-medium text-foreground backdrop-blur"
                  >
                    {personName}
                  </div>
                  {dayMeta.map((d) => (
                    <div
                      key={`bg-${d.day}`}
                      aria-hidden="true"
                      className={cn(
                        "h-7 border-l border-border/30",
                        d.isWeekend && "bg-muted/40",
                        d.isToday && "bg-primary/5",
                      )}
                      style={{ gridColumn: `${d.day + 1} / ${d.day + 2}`, gridRow: 1 }}
                    />
                  ))}
                  {bars.map((bar) => (
                    <div
                      key={`${bar.startDate}-${bar.endDate}`}
                      role="cell"
                      aria-label={`${personName} away ${formatShortDate(bar.startDate)} to ${formatShortDate(bar.endDate)}`}
                      title={`${formatShortDate(bar.startDate)} to ${formatShortDate(bar.endDate)}`}
                      className="z-[1] mx-0.5 flex h-6 items-center overflow-hidden rounded-md bg-primary px-1.5 text-[11px] font-medium text-primary-foreground shadow-sm"
                      style={{ gridColumn: `${bar.startDay + 1} / ${bar.endDay + 2}`, gridRow: 1 }}
                    >
                      <span className="truncate">
                        {formatShortDate(bar.startDate)} – {formatShortDate(bar.endDate)}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </PageContainer>
  );
}
