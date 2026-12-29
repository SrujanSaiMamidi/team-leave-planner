import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarCheck2, CalendarDays, ClipboardCheck, Clock, Sparkles, Users } from "lucide-react";

import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Section } from "@/components/layout/Section";
import { StatCard } from "@/components/layout/StatCard";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { apiJson, type LeaveResponse } from "@/lib/leave-ui";

const Index = () => {
  const { user } = useAuth();
  const year = new Date().getFullYear();

  const leaveQuery = useQuery({
    queryKey: ["leave", year],
    queryFn: () => apiJson<LeaveResponse>(`/leave?year=${year}`),
    enabled: Boolean(user),
  });

  if (!user) return null;

  return (
    <PageContainer>
      <PageHeader
        title={`Welcome, ${user.name}`}
        description="Plan and track your team's leave in one place."
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/calendar">
                <CalendarDays className="size-4" aria-hidden="true" />
                View schedule
              </Link>
            </Button>
            <Button asChild>
              <Link to="/my-leave">
                Request leave
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </>
        }
      />

      <Section title={`Your ${year} leave balance`} description="Calculated from approved and pending Monday–Friday leave.">
        {leaveQuery.isPending ? (
          <LoadingState variant="cards" count={4} />
        ) : leaveQuery.isError ? (
          <ErrorState
            message="We could not load your leave balance right now."
            onRetry={() => leaveQuery.refetch()}
          />
        ) : (
          <div aria-label="Leave summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total days"
              value={leaveQuery.data.balance.totalDays}
              hint={`${year} annual allowance`}
              icon={CalendarDays}
            />
            <StatCard
              label="Used by approved leave"
              value={leaveQuery.data.balance.usedDays}
              hint="Confirmed time off"
              icon={CalendarCheck2}
            />
            <StatCard
              label="In pending requests"
              value={leaveQuery.data.balance.pendingDays}
              hint="Awaiting review"
              icon={Clock}
            />
            <StatCard
              label="Days left"
              value={leaveQuery.data.balance.daysLeft}
              hint="Available to request"
              icon={Sparkles}
              emphasis
            />
          </div>
        )}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Your details</CardTitle>
            <CardDescription>The team and access your account has.</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-8 gap-y-3 text-sm">
              <dt className="text-muted-foreground">Team</dt>
              <dd className="font-medium">{user.team}</dd>
              <dt className="text-muted-foreground">Role</dt>
              <dd>
                <Badge variant="outline" className="capitalize">
                  {user.role === "manager" ? "Manager" : "Member"}
                </Badge>
              </dd>
              <dt className="text-muted-foreground">Administrator</dt>
              <dd className="font-medium">{user.isAdmin ? "Yes" : "No"}</dd>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick actions</CardTitle>
            <CardDescription>Jump straight to the workflows available to your role.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2.5 sm:grid-cols-2">
            <Button asChild variant="outline" className="justify-between">
              <Link to="/my-leave">
                <span className="flex items-center gap-2">
                  <CalendarDays className="size-4 text-primary" aria-hidden="true" />
                  Request time off
                </span>
                <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-between">
              <Link to="/calendar">
                <span className="flex items-center gap-2">
                  <CalendarCheck2 className="size-4 text-primary" aria-hidden="true" />
                  View away schedule
                </span>
                <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            </Button>
            {user.role === "manager" ? (
              <Button asChild variant="outline" className="justify-between">
                <Link to="/approvals">
                  <span className="flex items-center gap-2">
                    <ClipboardCheck className="size-4 text-primary" aria-hidden="true" />
                    Review pending requests
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
            {user.isAdmin ? (
              <Button asChild variant="outline" className="justify-between">
                <Link to="/admin">
                  <span className="flex items-center gap-2">
                    <Users className="size-4 text-primary" aria-hidden="true" />
                    Manage allowances
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
};

export default Index;
