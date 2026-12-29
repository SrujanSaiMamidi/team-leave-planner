import { CheckCircle2, Clock, Ban, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { LeaveStatus } from "@/lib/leave-ui";
import { cn } from "@/lib/utils";

const STATUS_META: Record<
  LeaveStatus,
  { label: string; icon: typeof Clock; className: string }
> = {
  pending: {
    label: "Pending",
    icon: Clock,
    className:
      "border-amber-300/80 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-200",
  },
  approved: {
    label: "Approved",
    icon: CheckCircle2,
    className:
      "border-emerald-300/80 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-200",
  },
  declined: {
    label: "Declined",
    icon: XCircle,
    className:
      "border-red-300/80 bg-red-50 text-red-900 dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-200",
  },
  cancelled: {
    label: "Cancelled",
    icon: Ban,
    className:
      "border-border bg-muted text-muted-foreground",
  },
};

export function StatusBadge({ status }: { status: LeaveStatus }) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 font-medium whitespace-nowrap", meta.className)}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      <span>{meta.label}</span>
    </Badge>
  );
}
