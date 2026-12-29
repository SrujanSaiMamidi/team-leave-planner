/**
 * The sidebar's pages and the account footer with the signed-in person and Sign out.
 * Pages are listed here by role.
 */
import { CalendarDays, ClipboardCheck, Home, LogOut, Users, UsersRound } from "lucide-react";

import type { NavItem } from "@/components/layout/AppShell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type User, useAuth } from "@/lib/auth";
import { initialsOf } from "@/lib/leave-ui";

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
    <div className="space-y-2 p-1">
      <div className="flex items-center gap-2.5 rounded-md bg-sidebar-accent/50 p-2">
        <Avatar className="size-8 border border-sidebar-border">
          <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
            {initialsOf(user.name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-sidebar-foreground">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className="text-[11px] font-medium capitalize">
            {user.role}
          </Badge>
          {user.isAdmin ? (
            <Badge variant="secondary" className="text-[11px] font-medium">
              Admin
            </Badge>
          ) : null}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className="h-8 shrink-0 px-2.5 text-muted-foreground hover:text-foreground"
        >
          <LogOut className="size-4" />
          Sign out
        </Button>
      </div>
    </div>
  );
}
