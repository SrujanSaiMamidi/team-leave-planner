/**
 * My leave: the signed-in person's balance, a form to request leave, and their own
 * requests with a cancel button where the rules allow it.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { RequestForm, type LeaveFormValues } from "@/components/RequestForm";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { EmptyState } from "@/components/states/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Status = "pending" | "approved" | "declined" | "cancelled";

type LeaveItem = {
  id: number;
  startDate: string;
  endDate: string;
  reason: string;
  status: Status;
  decisionNote: string;
  days: number;
};

type LeaveData = {
  balance: { year: number; totalDays: number; usedDays: number; pendingDays: number; daysLeft: number };
  requests: LeaveItem[];
};

// The rules are checked on the server; this reads the message it sends back.
async function send<T>(body?: unknown, path = "/leave"): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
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
  return JSON.parse(text) as T;
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function canCancel(item: LeaveItem): boolean {
  return item.status === "pending" || (item.status === "approved" && item.startDate > todayIso());
}

const STATUS_LABEL: Record<Status, string> = {
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
  cancelled: "Cancelled",
};

function formatRange(start: string, end: string): string {
  const fmt = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return start === end ? fmt(start) : `${fmt(start)} to ${fmt(end)}`;
}

export default function MyLeave() {
  const queryClient = useQueryClient();
  const year = new Date().getFullYear();
  const [formError, setFormError] = useState<string | undefined>();
  const [cancelError, setCancelError] = useState<string | undefined>();

  const query = useQuery({
    queryKey: ["leave", year],
    queryFn: () => send<LeaveData>(undefined, `/leave?year=${year}`),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["leave"] });

  const request = useMutation({
    mutationFn: (values: LeaveFormValues) => send<LeaveItem>(values),
    onSuccess: () => {
      setFormError(undefined);
      invalidate();
    },
    onError: (error: Error) => setFormError(error.message),
  });

  const cancel = useMutation({
    mutationFn: (id: number) => send<LeaveItem>({ cancelId: id }),
    onSuccess: () => {
      setCancelError(undefined);
      invalidate();
    },
    onError: (error: Error) => setCancelError(error.message),
  });

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-4 py-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">My leave</h1>
        <p className="text-muted-foreground">Your leave balance for {year} and your requests.</p>
      </div>

      {query.isPending ? (
        <LoadingState variant="cards" count={4} />
      ) : query.isError ? (
        <ErrorState message="We could not load your leave. Please try again." onRetry={() => query.refetch()} />
      ) : (
        <>
          <section aria-label="Leave balance" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Total days" value={query.data.balance.totalDays} />
            <Stat label="Used by approved leave" value={query.data.balance.usedDays} />
            <Stat label="In pending requests" value={query.data.balance.pendingDays} />
            <Stat label="Days left" value={query.data.balance.daysLeft} emphasis />
          </section>

          <Card>
            <CardHeader>
              <CardTitle>Request leave</CardTitle>
            </CardHeader>
            <CardContent>
              <RequestForm
                onSubmit={(values) => request.mutate(values)}
                isSaving={request.isPending}
                error={formError}
              />
            </CardContent>
          </Card>

          <section aria-label="My requests" className="space-y-3">
            <h2 className="text-lg font-semibold">My requests</h2>
            {cancelError ? (
              <p role="alert" className="text-sm text-destructive">
                {cancelError}
              </p>
            ) : null}
            {query.data.requests.length === 0 ? (
              <EmptyState title="No leave requested yet" description="Requests you make will appear here." />
            ) : (
              <ul className="space-y-3">
                {query.data.requests.map((item) => (
                  <li key={item.id} className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <p className="font-medium">
                        {formatRange(item.startDate, item.endDate)}
                        <span className="ml-2 text-sm font-normal text-muted-foreground">
                          {item.days} {item.days === 1 ? "day" : "days"}
                        </span>
                      </p>
                      <p className="truncate text-sm text-muted-foreground">{item.reason}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <Badge variant={item.status === "approved" ? "default" : "secondary"}>
                        {STATUS_LABEL[item.status]}
                      </Badge>
                      {canCancel(item) ? (
                        <Button variant="outline" size="sm" onClick={() => cancel.mutate(item.id)} disabled={cancel.isPending}>
                          Cancel
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, emphasis = false }: { label: string; value: number; emphasis?: boolean }) {
  return (
    <Card>
      <CardContent className="space-y-1 p-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className={emphasis ? "text-3xl font-semibold text-primary" : "text-3xl font-semibold"}>{value}</p>
      </CardContent>
    </Card>
  );
}
