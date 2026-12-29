import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export type AppLayout = "sidebar" | "topbar" | "focused";

interface ShellProps {
  appName: string;
  logo?: ReactNode;
  nav?: NavItem[];
  footer?: ReactNode;
  topBar?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  layout = "sidebar",
  ...props
}: ShellProps & { layout?: AppLayout }) {
  if (layout === "topbar") return <TopBarLayout {...props} />;
  if (layout === "focused") return <FocusedLayout {...props} />;
  return <SidebarLayout {...props} />;
}

function useActive() {
  const { pathname } = useLocation();
  return (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarLayout({
  appName,
  logo,
  nav = [],
  footer,
  topBar,
  children,
}: ShellProps) {
  const isActive = useActive();
  return (
    <SidebarProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        Skip to main content
      </a>
      <Sidebar>
        <SidebarHeader className="border-b border-sidebar-border px-4 py-4">
          <div className="flex items-center gap-2">
            {logo ? <div className="flex items-center">{logo}</div> : null}
            <span className="truncate text-base font-semibold tracking-tight text-sidebar-foreground">
              {appName}
            </span>
          </div>
        </SidebarHeader>
        <SidebarContent className="py-2">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {nav.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={isActive(item.href)}>
                      <Link to={item.href}>
                        <item.icon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        {footer ? (
          <SidebarFooter className="border-t border-sidebar-border p-2">
            {footer}
          </SidebarFooter>
        ) : null}
      </Sidebar>
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:px-6">
          <SidebarTrigger aria-label="Toggle navigation menu" />
          <Separator orientation="vertical" className="h-5" />
          <div className="flex items-center gap-2 md:hidden">
            {logo}
          </div>
          <div className="ml-auto flex items-center gap-2">{topBar}</div>
        </header>
        <main id="main-content" className="flex-1">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

function TopBarLayout({
  appName,
  logo,
  nav = [],
  topBar,
  children,
}: ShellProps) {
  const isActive = useActive();
  const links = nav.map((item) => (
    <Link
      key={item.href}
      to={item.href}
      className={cn(
        "inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
        isActive(item.href) && "bg-accent text-accent-foreground",
      )}
    >
      <item.icon className="size-4" />
      {item.label}
    </Link>
  ));
  return (
    <div className="min-h-svh bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-semibold">
            {logo}
            <span className="truncate">{appName}</span>
          </div>
          <nav className="hidden items-center gap-1 md:flex">{links}</nav>
          <div className="ml-auto flex items-center gap-2">{topBar}</div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
          {links}
        </nav>
      </header>
      <main id="main-content">{children}</main>
    </div>
  );
}

function FocusedLayout({ appName, logo, topBar, children }: ShellProps) {
  return (
    <div className="min-h-svh bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2 font-semibold">
            {logo}
            <span className="truncate">{appName}</span>
          </div>
          <div className="flex items-center gap-2">{topBar}</div>
        </div>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-3xl">
        {children}
      </main>
    </div>
  );
}
