/**
 * The leave request form. The server checks every rule and returns the message to
 * show here, so the form only collects the three fields.
 */
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type LeaveFormValues = { startDate: string; endDate: string; reason: string };

export function RequestForm({
  onSubmit,
  isSaving,
  error,
}: {
  onSubmit: (values: LeaveFormValues) => void;
  isSaving: boolean;
  error?: string;
}) {
  const [values, setValues] = useState<LeaveFormValues>({ startDate: "", endDate: "", reason: "" });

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
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? <Loader2 className="size-4 animate-spin" /> : null}
          Request leave
        </Button>
      </div>
    </form>
  );
}
