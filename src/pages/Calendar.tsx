/**
 * Team calendar: which people are away on each day of a month, from approved
 * leave only. Reasons are never shown. A person can pick another team.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { EmptyState } from "@/components/states/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type CalendarResponse = {
  teams: string[];
  team: string;
  month: string;
  rows: { personName: string; startDate: string; endDate: string }[];
};

async function fetchCalendar(team: string, month: string): Promise<CalendarResponse> {
  const params = new URLSearchParams({ team, month });
  const res = await fetch(`/api/calendar?${params.toString()}`);
  const text = await res.text();
  if (!res.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      const data = JSON.parse(text) as { statusMessage?: string; message?: string };
      message = data.statusMessage ?? data.message ?? message;
    } catch {
      // Keep the generic message when the server did not send JSON.
    }
    throw new Error(message);
  }
  return JSON.parse(text) as CalendarResponse;
}

function monthLabel(year: number, monthIndex: number): string {
  return new Date(Date.UTC(year, monthIndex, 1)).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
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

  const query = useQuery({
    queryKey: ["calendar", team, month],
    queryFn: () => fetchCalendar(team, month),
    enabled: team !== "",
  });

  function shiftMonth(step: number) {
    const next = new Date(Date.UTC(year, monthIndex + step, 1));
    setYear(next.getUTCFullYear());
    setMonthIndex(next.getUTCMonth());
  }

  if (!user) return null;

  // Each bar covers the days of one approved leave that fall inside this month.
  const people = new Map<string, { startDay: number; endDay: number; startDate: string; endDate: string }[]>();
  for (const row of query.data?.rows ?? []) {
    const startDay = row.startDate < `${month}-01` ? 1 : Number(row.startDate.slice(8, 10));
    const endDay = row.endDate > `${month}-${String(daysInMonth).padStart(2, "0")}` ? daysInMonth : Number(row.endDate.slice(8, 10));
    const bars = people.get(row.personName) ?? [];
    bars.push({ startDay, endDay, startDate: row.startDate, endDate: row.endDate });
    people.set(row.personName, bars);
  }

  const gridTemplate = `minmax(9rem, 12rem) repeat(${daysInMonth}, minmax(1.25rem, 1fr))`;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Team calendar</h1>
        <p className="text-muted-foreground">Approved leave for each person. Reasons are not shown.</p>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Previous month" onClick={() => shiftMonth(-1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <h2 className="min-w-[12rem] text-center text-lg font-medium">{monthLabel(year, monthIndex)}</h2>
          <Button variant="outline" size="icon" aria-label="Next month" onClick={() => shiftMonth(1)}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <div className="space-y-1">
          <label htmlFor="calendar-team" className="text-sm font-medium">
            Team
          </label>
          <select
            id="calendar-team"
            value={team}
            onChange={(e) => setPickedTeam(e.target.value)}
            className="block h-9 rounded-md border border-input bg-background px-3 text-sm"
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

      {query.isPending ? (
        <LoadingState variant="list" count={3} />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : query.data.rows.length === 0 ? (
        <EmptyState title="Nobody is away this month" description="Approved leave for this team will appear here." />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-4">
            <div role="table" aria-label={`Approved leave for ${team}, ${monthLabel(year, monthIndex)}`} className="min-w-max space-y-2">
              <div role="row" className="grid items-center gap-px text-xs text-muted-foreground" style={{ gridTemplateColumns: gridTemplate }}>
                <div role="columnheader" className="px-2">
                  Person
                </div>
                {Array.from({ length: daysInMonth }, (_, i) => (
                  <div key={i} role="columnheader" className="text-center">
                    {i + 1}
                  </div>
                ))}
              </div>
              {[...people.entries()].map(([personName, bars]) => (
                <div
                  key={personName}
                  role="row"
                  className="grid items-center gap-px rounded-md py-1"
                  style={{ gridTemplateColumns: gridTemplate }}
                >
                  <div role="cell" className="truncate px-2 text-sm font-medium">
                    {personName}
                  </div>
                  {bars.map((bar) => (
                    <div
                      key={`${bar.startDate}-${bar.endDate}`}
                      role="cell"
                      aria-label={`${personName} away ${formatDate(bar.startDate)} to ${formatDate(bar.endDate)}`}
                      title={`${formatDate(bar.startDate)} to ${formatDate(bar.endDate)}`}
                      className="h-6 rounded bg-primary/80"
                      style={{ gridColumn: `${bar.startDay + 1} / ${bar.endDay + 2}`, gridRow: 1 }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
