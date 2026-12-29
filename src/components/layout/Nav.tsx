/**
 * The sidebar's pages and the account footer with the signed-in person and Sign out.
 * Pages are listed here by role.
 */
import { CalendarDays, ClipboardCheck, Home, LogOut } from "lucide-react";

import type { NavItem } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { type User, useAuth } from "@/lib/auth";

export const NAV_ITEMS: NavItem[] = [
  { label: "Home", href: "/", icon: Home },
  { label: "My leave", href: "/my-leave", icon: CalendarDays },
];

// Managers also see the approval queue.
export function navFor(user: User): NavItem[] {
  return user.role === "manager"
    ? [...NAV_ITEMS, { label: "Approvals", href: "/approvals", icon: ClipboardCheck }]
    : NAV_ITEMS;
}

export function AccountFooter({ user }: { user: User }) {
  const { logout } = useAuth();
  return (
    <div className="flex items-center justify-between gap-2 p-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
        className="shrink-0"
      >
        <LogOut className="size-4" />
        Sign out
      </Button>
    </div>
  );
}
