/**
 * The sidebar's pages and the account footer with the signed-in person and Sign out.
 * Pages are listed here by role.
 */
import { CalendarDays, ClipboardCheck, Home, LogOut, Users, UsersRound } from "lucide-react";

import type { NavItem } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { type User, useAuth } from "@/lib/auth";

export const NAV_ITEMS: NavItem[] = [
  { label: "Home", href: "/", icon: Home },
  { label: "My leave", href: "/my-leave", icon: CalendarDays },
  { label: "Team calendar", href: "/calendar", icon: UsersRound },
];

// Managers also see the approval queue; admins also see the people page.
export function navFor(user: User): NavItem[] {
  const items = [...NAV_ITEMS];
  if (user.role === "manager") items.push({ label: "Approvals", href: "/approvals", icon: ClipboardCheck });
  if (user.isAdmin) items.push({ label: "People", href: "/admin", icon: Users });
  return items;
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
