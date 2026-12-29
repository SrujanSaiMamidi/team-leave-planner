/**
 * My leave: the signed-in person's balance, a form to request leave, and their own
 * requests with a confirmation before cancelling where the rules allow it.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck2, CalendarDays, Clock, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Section } from "@/components/layout/Section";
import { StatCard } from "@/components/layout/StatCard";
import { RequestForm, type LeaveFormValues } from "@/components/RequestForm";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiJson, formatLeaveRange, todayIso, type LeaveItem, type LeaveResponse } from "@/lib/leave-ui";

function canCancel(item: LeaveItem): boolean {
  return item.status === "pending" || (item.status === "approved" && item.startDate > todayIso());
}

export default function MyLeave() {
  const queryClient = useQueryClient();
  const year = new Date().getFullYear();
  const [formError, setFormError] = useState<string | undefined>();
  const [formSuccess, setFormSuccess] = useState<string | undefined>();
  const [resetSignal, setResetSignal] = useState(0);
  const [cancelError, setCancelError] = useState<string | undefined>();
  const [confirmCancelItem, setConfirmCancelItem] = useState<LeaveItem | null>(null);

  const query = useQuery({
    queryKey: ["leave", year],
    queryFn: () => apiJson<LeaveResponse>(`/leave?year=${year}`),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["leave"] });

  const request = useMutation({
    mutationFn: (values: LeaveFormValues) => apiJson<LeaveItem>("/leave", values),
    onSuccess: (created) => {
      setFormError(undefined);
      const msg = `Submitted request for ${formatLeaveRange(created.startDate, created.endDate)}.`;
      setFormSuccess(msg);
      setResetSignal((n) => n + 1);
      toast.success(msg);
      invalidate();
    },
    onError: (error: Error) => {
      setFormSuccess(undefined);
      setFormError(error.message);
    },
  });

  const cancel = useMutation({
    mutationFn: (id: number) => apiJson<LeaveItem>("/leave", { cancelId: id }),
    onSuccess: (updated) => {
      setCancelError(undefined);
      setConfirmCancelItem(null);
      toast.success(`Cancelled leave for ${formatLeaveRange(updated.startDate, updated.endDate)}.`);
      invalidate();
    },
    onError: (error: Error) => {
      setConfirmCancelItem(null);
      setCancelError(error.message);
      toast.error(error.message);
    },
  });

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader
        title="My leave"
        description={`Your leave balance for ${year} and your requests.`}
      />

      {query.isPending ? (
        <LoadingState variant="cards" count={4} />
      ) : query.isError ? (
        <ErrorState
          message="We could not load your leave. Please try again."
          onRetry={() => query.refetch()}
        />
      ) : (
        <>
          <section aria-label="Leave balance" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total days"
              value={query.data.balance.totalDays}
              hint={`${year} annual allowance`}
              icon={CalendarDays}
            />
            <StatCard
              label="Used by approved leave"
              value={query.data.balance.usedDays}
              hint="Confirmed days"
              icon={CalendarCheck2}
            />
            <StatCard
              label="In pending requests"
              value={query.data.balance.pendingDays}
              hint="Awaiting review"
              icon={Clock}
            />
            <StatCard
              label="Days left"
              value={query.data.balance.daysLeft}
              hint="Remaining balance"
              icon={Sparkles}
              emphasis
            />
          </section>

          <Section>
            <Card>
              <CardHeader>
                <CardTitle>Request leave</CardTitle>
                <CardDescription>
                  Requests are saved as pending for your team manager to review.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <RequestForm
                  onSubmit={(values) => request.mutate(values)}
                  isSaving={request.isPending}
                  error={formError}
                  successMessage={formSuccess}
                  resetSignal={resetSignal}
                />
              </CardContent>
            </Card>
          </Section>

          <section aria-label="My requests" className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold tracking-tight">My requests</h2>
              <p className="text-sm text-muted-foreground">
                Your newest requests appear first. Cancelling approved leave before it starts restores your days.
              </p>
            </div>

            {cancelError ? (
              <p
                role="alert"
                className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {cancelError}
              </p>
            ) : null}

            {query.data.requests.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No leave requested yet"
                description="Requests you make using the form above will appear here."
              />
            ) : (
              <Card className="overflow-hidden">
                <div className="hidden grid-cols-[minmax(12rem,1.2fr)_minmax(0,1.6fr)_8.5rem_7rem] gap-4 border-b bg-muted/50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid">
                  <span>Dates</span>
                  <span>Reason</span>
                  <span>Status</span>
                  <span className="text-right">Action</span>
                </div>
                <ul className="divide-y divide-border">
                  {query.data.requests.map((item) => (
                    <li
                      key={item.id}
                      className="grid gap-3 px-5 py-4 transition-colors hover:bg-muted/30 md:grid-cols-[minmax(12rem,1.2fr)_minmax(0,1.6fr)_8.5rem_7rem] md:items-center md:gap-4"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">
                          {formatLeaveRange(item.startDate, item.endDate)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.days} working {item.days === 1 ? "day" : "days"}
                        </p>
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="truncate text-sm text-foreground">{item.reason}</p>
                        {item.decisionNote ? (
                          <p className="text-xs text-muted-foreground">
                            Manager note: {item.decisionNote}
                          </p>
                        ) : null}
                      </div>
                      <div>
                        <StatusBadge status={item.status} />
                      </div>
                      <div className="flex md:justify-end">
                        {canCancel(item) ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setConfirmCancelItem(item)}
                            disabled={cancel.isPending}
                          >
                            Cancel
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground md:text-right">—</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </section>
        </>
      )}

      <AlertDialog
        open={confirmCancelItem !== null}
        onOpenChange={(open) => {
          if (!open && !cancel.isPending) setConfirmCancelItem(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel leave request?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmCancelItem
                ? confirmCancelItem.status === "approved"
                  ? `Are you sure you want to cancel your approved leave for ${formatLeaveRange(confirmCancelItem.startDate, confirmCancelItem.endDate)}? Your ${confirmCancelItem.days} ${confirmCancelItem.days === 1 ? "day" : "days"} will be returned to your balance.`
                  : `Are you sure you want to cancel your pending request for ${formatLeaveRange(confirmCancelItem.startDate, confirmCancelItem.endDate)} (${confirmCancelItem.days} ${confirmCancelItem.days === 1 ? "day" : "days"})?`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancel.isPending}>Keep request</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={cancel.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (confirmCancelItem) cancel.mutate(confirmCancelItem.id);
              }}
            >
              {cancel.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Confirm cancel
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}
