/**
 * One headline number: a label, a big value, an optional note, an optional icon.
 * Put them in a grid at the top of a dashboard.
 */
import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  emphasis = false,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  emphasis?: boolean;
}) {
  return (
    <Card
      className={cn(
        "transition-colors",
        emphasis && "border-primary/40 bg-primary/[0.04] dark:bg-primary/[0.08]",
      )}
    >
      <CardContent className="space-y-2 p-5">
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="font-medium">{label}</span>
          {Icon ? (
            <span
              className={cn(
                "flex size-8 items-center justify-center rounded-md",
                emphasis
                  ? "bg-primary/15 text-primary"
                  : "bg-muted text-muted-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
            </span>
          ) : null}
        </div>
        <div
          className={cn(
            "text-3xl font-semibold tracking-tight tabular-nums",
            emphasis && "text-primary",
          )}
        >
          {value}
        </div>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}
