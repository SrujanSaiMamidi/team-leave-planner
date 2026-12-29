/**
 * Manager approval queue: the pending leave requests from the manager's own team.
 * A manager can approve a request, or decline it with a note. Their own request
 * is listed but cannot be decided by them.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ClipboardCheck, Loader2, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";

import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { apiJson, formatLeaveRange, initialsOf } from "@/lib/leave-ui";

type QueueItem = {
  id: number;
  personName: string;
  startDate: string;
  endDate: string;
  reason: string;
  days: number;
  isOwn: boolean;
};

export default function Approvals() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isManager = user?.role === "manager";
  const [decliningId, setDecliningId] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [actionError, setActionError] = useState<string | undefined>();

  const query = useQuery({
    queryKey: ["approvals"],
    queryFn: () => apiJson<QueueItem[]>("/api/approvals"),
    enabled: isManager,
  });

  const decide = useMutation({
    mutationFn: (input: { id: number; action: "approve" | "decline"; note?: string }) =>
      apiJson<{ id: number; status: string }>("/api/approvals", input),
    onSuccess: (res) => {
      setActionError(undefined);
      setDecliningId(null);
      setNote("");
      toast.success(res.status === "approved" ? "Leave request approved." : "Leave request declined.");
      queryClient.invalidateQueries({ queryKey: ["approvals"] });
    },
    onError: (error: Error) => {
      setActionError(error.message);
      toast.error(error.message);
    },
  });

  function startDecline(id: number) {
    setDecliningId(id);
    setNote("");
    setActionError(undefined);
  }

  if (!user) return null;

  if (!isManager) {
    return (
      <PageContainer className="max-w-5xl">
        <EmptyState
          icon={ClipboardCheck}
          title="Only managers can review leave"
          description="Ask a manager to approve or decline your requests."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader
        title="Approvals"
        description="Pending leave requests from your team, oldest first."
      />

      {query.isPending ? (
        <LoadingState variant="list" count={3} />
      ) : query.isError ? (
        <ErrorState
          message="We could not load the approval queue. Please try again."
          onRetry={() => query.refetch()}
        />
      ) : query.data.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No requests waiting for you"
          description="New requests from your team will appear here."
        />
      ) : (
        <section aria-label="Pending requests" className="space-y-4">
          {actionError ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {actionError}
            </p>
          ) : null}
          <ul className="space-y-3">
            {query.data.map((item) => (
              <li key={item.id}>
                <Card className="transition-colors hover:border-primary/30">
                  <CardContent className="flex flex-col gap-4 p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <Avatar className="mt-0.5 size-9 shrink-0 border">
                          <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                            {initialsOf(item.personName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-foreground">{item.personName}</p>
                            <StatusBadge status="pending" />
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {formatLeaveRange(item.startDate, item.endDate)} · {item.days}{" "}
                            {item.days === 1 ? "day" : "days"}
                          </p>
                          <p className="text-sm text-foreground/90">{item.reason}</p>
                        </div>
                      </div>

                      {item.isOwn ? (
                        <div className="flex items-center gap-2 rounded-md border bg-muted/50 px-3 py-2 text-xs text-muted-foreground sm:max-w-xs">
                          <ShieldAlert className="size-4 shrink-0 text-primary" aria-hidden="true" />
                          <span>Your own request. Another manager has to decide it.</span>
                        </div>
                      ) : decliningId !== item.id ? (
                        <div className="flex shrink-0 gap-2">
                          <Button
                            size="sm"
                            onClick={() => decide.mutate({ id: item.id, action: "approve" })}
                            disabled={decide.isPending}
                          >
                            <Check className="size-4" aria-hidden="true" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => startDecline(item.id)}
                            disabled={decide.isPending}
                          >
                            <X className="size-4" aria-hidden="true" />
                            Decline
                          </Button>
                        </div>
                      ) : null}
                    </div>

                    {!item.isOwn && decliningId === item.id ? (
                      <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                        <label htmlFor={`decline-note-${item.id}`} className="block text-sm font-medium">
                          Note for {item.personName}
                        </label>
                        <Textarea
                          id={`decline-note-${item.id}`}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Say why this request is declined (required)"
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => decide.mutate({ id: item.id, action: "decline", note })}
                            disabled={note.trim() === "" || decide.isPending}
                          >
                            {decide.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                            Confirm decline
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setDecliningId(null)}
                            disabled={decide.isPending}
                          >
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
    </PageContainer>
  );
}
