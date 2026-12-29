/**
 * Admin page: add people, set their team, role and yearly allowance, and see
 * every balance. Only admins can open it.
 */
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Section } from "@/components/layout/Section";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import { apiJson } from "@/lib/leave-ui";

type PersonRow = {
  id: number;
  name: string;
  email: string;
  team: string;
  role: "member" | "manager";
  allowance: number;
  usedDays: number;
  pendingDays: number;
  daysLeft: number;
};

const emptyForm = {
  name: "",
  email: "",
  team: "",
  role: "member" as "member" | "manager",
  allowance: "25",
  password: "",
};

function AllowanceEditor({ person }: { person: PersonRow }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState(String(person.allowance));

  useEffect(() => {
    setValue(String(person.allowance));
  }, [person.allowance]);

  const save = useMutation({
    mutationFn: () =>
      apiJson<{ id: number; allowance: number }>("/api/people", {
        action: "allowance",
        id: person.id,
        allowance: Number(value),
      }),
    onSuccess: (res) => {
      toast.success(`Updated ${person.name}'s allowance to ${res.allowance} days.`);
      queryClient.invalidateQueries({ queryKey: ["people"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="flex items-center gap-2">
      <Input
        aria-label={`Allowance for ${person.name}`}
        type="number"
        min={0}
        max={366}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="h-8 w-20 tabular-nums"
      />
      <Button
        size="sm"
        variant="outline"
        onClick={() => save.mutate()}
        disabled={save.isPending || value === "" || Number(value) === person.allowance}
      >
        {save.isPending ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
        Save
      </Button>
    </div>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState<string | undefined>();
  const [saved, setSaved] = useState<string | undefined>();

  const query = useQuery({
    queryKey: ["people"],
    queryFn: () => apiJson<PersonRow[]>("/api/people"),
    enabled: user?.isAdmin === true,
  });

  const create = useMutation({
    mutationFn: () =>
      apiJson<{ name: string }>("/api/people", {
        action: "create",
        name: form.name,
        email: form.email,
        team: form.team,
        role: form.role,
        allowance: Number(form.allowance),
        password: form.password,
      }),
    onSuccess: (person) => {
      const msg = `${person.name} was added.`;
      setFormError(undefined);
      setSaved(msg);
      setForm(emptyForm);
      toast.success("Person added", { description: `${person.name} can now sign in.` });
      queryClient.invalidateQueries({ queryKey: ["people"] });
    },
    onError: (error: Error) => {
      setSaved(undefined);
      setFormError(error.message);
    },
  });

  if (!user) return null;

  if (!user.isAdmin) {
    return (
      <PageContainer>
        <EmptyState
          icon={Users}
          title="Only admins can manage people"
          description="Ask an admin to add people or change allowances."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="People and allowances"
        description="Add people, set their team, role and yearly allowance, and see every balance."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="size-5 text-primary" aria-hidden="true" />
            <span>Add person</span>
          </CardTitle>
          <CardDescription>
            Give each new person a starting password of at least 8 characters so they can sign in.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="person-name">Name</Label>
              <Input
                id="person-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="person-email">Email</Label>
              <Input
                id="person-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="person-team">Team</Label>
              <Input
                id="person-team"
                value={form.team}
                onChange={(e) => setForm({ ...form, team: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="person-role">Role</Label>
              <select
                id="person-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as "member" | "manager" })}
                className="block h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="member">Member</option>
                <option value="manager">Manager</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="person-allowance">Yearly allowance (days)</Label>
              <Input
                id="person-allowance"
                type="number"
                min={0}
                max={366}
                value={form.allowance}
                onChange={(e) => setForm({ ...form, allowance: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="person-password">Starting password</Label>
              <Input
                id="person-password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-6">
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                Add person
              </Button>
              {formError ? (
                <p
                  role="alert"
                  className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-sm text-destructive"
                >
                  {formError}
                </p>
              ) : saved ? (
                <p
                  role="status"
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300/70 bg-emerald-50 px-3 py-1.5 text-sm text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-200"
                >
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  <span>{saved}</span>
                </p>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <Section title="Team balances" description="Adjust yearly allowances and monitor used or pending days.">
        {query.isPending ? (
          <LoadingState variant="table" count={5} />
        ) : query.isError ? (
          <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
        ) : query.data.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No people yet"
            description="Add the first person with the form above."
          />
        ) : (
          <section aria-label="Balances">
            <Card className="overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Team</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Allowance</TableHead>
                    <TableHead className="text-right">Used</TableHead>
                    <TableHead className="text-right">Pending</TableHead>
                    <TableHead className="text-right">Days left</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {query.data.map((person) => (
                    <TableRow key={person.id}>
                      <TableCell>
                        <p className="font-medium text-foreground">{person.name}</p>
                        <p className="text-xs text-muted-foreground">{person.email}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-normal">
                          {person.team}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={person.role === "manager" ? "default" : "outline"} className="capitalize">
                          {person.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <AllowanceEditor person={person} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{person.usedDays}</TableCell>
                      <TableCell className="text-right tabular-nums">{person.pendingDays}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums text-primary">
                        {person.daysLeft}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </section>
        )}
      </Section>
    </PageContainer>
  );
}
