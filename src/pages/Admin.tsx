/**
 * Admin page: add people, set their team, role and yearly allowance, and see
 * every balance. Only admins can open it.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { EmptyState } from "@/components/states/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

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

async function call<T>(body?: unknown): Promise<T> {
  const res = await fetch("/api/people", {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      const data = JSON.parse(text) as { statusMessage?: string; message?: string };
      message = data.statusMessage ?? data.message ?? message;
    } catch {
      // Keep the generic message when the server did not send JSON.
    }
    throw new Error(message);
  }
  return JSON.parse(text) as T;
}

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
  const save = useMutation({
    mutationFn: () => call<{ id: number }>({ action: "allowance", id: person.id, allowance: Number(value) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["people"] }),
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
        className="h-8 w-20"
      />
      <Button
        size="sm"
        variant="outline"
        onClick={() => save.mutate()}
        disabled={save.isPending || value === "" || Number(value) === person.allowance}
      >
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
    queryFn: () => call<PersonRow[]>(),
    enabled: user?.isAdmin === true,
  });

  const create = useMutation({
    mutationFn: () =>
      call<{ name: string }>({
        action: "create",
        name: form.name,
        email: form.email,
        team: form.team,
        role: form.role,
        allowance: Number(form.allowance),
        password: form.password,
      }),
    onSuccess: (person) => {
      setFormError(undefined);
      setSaved(`${person.name} was added.`);
      setForm(emptyForm);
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
      <div className="mx-auto w-full max-w-4xl px-4 py-8">
        <EmptyState title="Only admins can manage people" description="Ask an admin to add people or change allowances." />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">People and allowances</h1>
        <p className="text-muted-foreground">Add people, set their team, role and yearly allowance, and see every balance.</p>
      </div>

      <Card>
        <CardContent className="p-5">
          <form
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <div className="space-y-1">
              <label htmlFor="person-name" className="text-sm font-medium">Name</label>
              <Input id="person-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label htmlFor="person-email" className="text-sm font-medium">Email</label>
              <Input id="person-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label htmlFor="person-team" className="text-sm font-medium">Team</label>
              <Input id="person-team" value={form.team} onChange={(e) => setForm({ ...form, team: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label htmlFor="person-role" className="text-sm font-medium">Role</label>
              <select
                id="person-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as "member" | "manager" })}
                className="block h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="member">Member</option>
                <option value="manager">Manager</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="person-allowance" className="text-sm font-medium">Yearly allowance (days)</label>
              <Input
                id="person-allowance"
                type="number"
                min={0}
                max={366}
                value={form.allowance}
                onChange={(e) => setForm({ ...form, allowance: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="person-password" className="text-sm font-medium">Starting password</label>
              <Input
                id="person-password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-6 flex items-center gap-3">
              <Button type="submit" disabled={create.isPending}>Add person</Button>
              {formError ? (
                <p role="alert" className="text-sm text-destructive">{formError}</p>
              ) : saved ? (
                <p role="status" className="text-sm text-muted-foreground">{saved}</p>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      {query.isPending ? (
        <LoadingState variant="list" count={4} />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState title="No people yet" description="Add the first person with the form above." />
      ) : (
        <section aria-label="Balances" className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Team</th>
                <th className="px-3 py-2 font-medium">Role</th>
                <th className="px-3 py-2 font-medium">Allowance</th>
                <th className="px-3 py-2 font-medium">Used</th>
                <th className="px-3 py-2 font-medium">Pending</th>
                <th className="px-3 py-2 font-medium">Days left</th>
              </tr>
            </thead>
            <tbody>
              {query.data.map((person) => (
                <tr key={person.id} className="border-b">
                  <td className="px-3 py-2">
                    <p className="font-medium">{person.name}</p>
                    <p className="text-xs text-muted-foreground">{person.email}</p>
                  </td>
                  <td className="px-3 py-2">{person.team}</td>
                  <td className="px-3 py-2 capitalize">{person.role}</td>
                  <td className="px-3 py-2">
                    <AllowanceEditor person={person} />
                  </td>
                  <td className="px-3 py-2">{person.usedDays}</td>
                  <td className="px-3 py-2">{person.pendingDays}</td>
                  <td className="px-3 py-2 font-medium">{person.daysLeft}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
