/**
 * The leave request form. The server checks every rule and returns the message to
 * show here, so the form only collects the three fields.
 */
import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type LeaveFormValues = { startDate: string; endDate: string; reason: string };

export function RequestForm({
  onSubmit,
  isSaving,
  error,
  successMessage,
  resetSignal = 0,
}: {
  onSubmit: (values: LeaveFormValues) => void;
  isSaving: boolean;
  error?: string;
  successMessage?: string;
  resetSignal?: number;
}) {
  const [values, setValues] = useState<LeaveFormValues>({ startDate: "", endDate: "", reason: "" });

  useEffect(() => {
    if (resetSignal > 0) {
      setValues({ startDate: "", endDate: "", reason: "" });
    }
  }, [resetSignal]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(values);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="start-date">Start date</Label>
          <Input
            id="start-date"
            type="date"
            value={values.startDate}
            onChange={(e) => setValues({ ...values, startDate: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="end-date">End date</Label>
          <Input
            id="end-date"
            type="date"
            value={values.endDate}
            onChange={(e) => setValues({ ...values, endDate: e.target.value })}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="reason">Reason</Label>
        <Textarea
          id="reason"
          rows={3}
          placeholder="Why you need the time off"
          value={values.reason}
          onChange={(e) => setValues({ ...values, reason: e.target.value })}
        />
        <p className="text-xs text-muted-foreground">
          Only Monday to Friday count towards your allowance. Reasons are shared only with approvers, never on the team calendar.
        </p>
      </div>
      {error ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </div>
      ) : successMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-emerald-300/70 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-200"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      ) : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          Request leave
        </Button>
      </div>
    </form>
  );
}
