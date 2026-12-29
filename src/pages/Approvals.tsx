/**
 * Manager approval queue: the pending leave requests from the manager's own team.
 * A manager can approve a request, or decline it with a note. Their own request
 * is listed but cannot be decided by them.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { EmptyState } from "@/components/states/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type QueueItem = {
  id: number;
  personName: string;
  startDate: string;
  endDate: string;
  reason: string;
  days: number;
  isOwn: boolean;
};

async function request<T>(path: string, body?: unknown): Promise<T> {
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

function formatRange(start: string, end: string): string {
  const fmt = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return start === end ? fmt(start) : `${fmt(start)} to ${fmt(end)}`;
}

export default function Approvals() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isManager = user?.role === "manager";
  const [decliningId, setDecliningId] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [actionError, setActionError] = useState<string | undefined>();

  const query = useQuery({
    queryKey: ["approvals"],
    queryFn: () => request<QueueItem[]>("/api/approvals"),
    enabled: isManager,
  });

  const decide = useMutation({
    mutationFn: (input: { id: number; action: "approve" | "decline"; note?: string }) =>
      request<{ id: number; status: string }>("/api/approvals", input),
    onSuccess: () => {
      setActionError(undefined);
      setDecliningId(null);
      setNote("");
      queryClient.invalidateQueries({ queryKey: ["approvals"] });
    },
    onError: (error: Error) => setActionError(error.message),
  });

  function startDecline(id: number) {
    setDecliningId(id);
    setNote("");
    setActionError(undefined);
  }

  if (!user) return null;

  if (!isManager) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8">
        <EmptyState title="Only managers can review leave" description="Ask a manager to approve or decline your requests." />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-4 py-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Approvals</h1>
        <p className="text-muted-foreground">Pending leave requests from your team, oldest first.</p>
      </div>

      {query.isPending ? (
        <LoadingState variant="list" count={3} />
      ) : query.isError ? (
        <ErrorState message="We could not load the approval queue. Please try again." onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState title="No requests waiting for you" description="New requests from your team will appear here." />
      ) : (
        <section aria-label="Pending requests" className="space-y-3">
          {actionError ? (
            <p role="alert" className="text-sm text-destructive">
              {actionError}
            </p>
          ) : null}
          <ul className="space-y-3">
            {query.data.map((item) => (
              <li key={item.id}>
                <Card>
                  <CardContent className="flex flex-col gap-4 p-5">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <p className="font-medium">
                          {item.personName}
                          <span className="ml-2 text-sm font-normal text-muted-foreground">
                            {formatRange(item.startDate, item.endDate)} · {item.days} {item.days === 1 ? "day" : "days"}
                          </span>
                        </p>
                        <p className="text-sm text-muted-foreground">{item.reason}</p>
                      </div>
                      {item.isOwn ? (
                        <p className="text-sm text-muted-foreground">Your own request. Another manager has to decide it.</p>
                      ) : decliningId !== item.id ? (
                        <div className="flex shrink-0 gap-2">
                          <Button size="sm" onClick={() => decide.mutate({ id: item.id, action: "approve" })} disabled={decide.isPending}>
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => startDecline(item.id)} disabled={decide.isPending}>
                            Decline
                          </Button>
                        </div>
                      ) : null}
                    </div>

                    {!item.isOwn && decliningId === item.id ? (
                      <div className="space-y-3">
                        <label htmlFor={`decline-note-${item.id}`} className="text-sm font-medium">
                          Note for {item.personName}
                        </label>
                        <Textarea
                          id={`decline-note-${item.id}`}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Say why this request is declined"
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => decide.mutate({ id: item.id, action: "decline", note })}
                            disabled={note.trim() === "" || decide.isPending}
                          >
                            Confirm decline
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setDecliningId(null)} disabled={decide.isPending}>
                            Back
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
