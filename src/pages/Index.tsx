import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";

const Index = () => {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <PageContainer>
      <PageHeader title={`Welcome, ${user.name}`} description="Plan and track your team's leave in one place." />
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>Your details</CardTitle>
          <CardDescription>The team and access your account has.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
            <dt className="text-muted-foreground">Team</dt>
            <dd className="font-medium">{user.team}</dd>
            <dt className="text-muted-foreground">Role</dt>
            <dd className="font-medium">{user.role === "manager" ? "Manager" : "Member"}</dd>
            <dt className="text-muted-foreground">Administrator</dt>
            <dd className="font-medium">{user.isAdmin ? "Yes" : "No"}</dd>
          </dl>
        </CardContent>
      </Card>
    </PageContainer>
  );
};

export default Index;
