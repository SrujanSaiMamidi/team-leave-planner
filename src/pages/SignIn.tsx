import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "@/lib/theme";

const DEMO_ACCOUNTS = [
  { role: "Member", email: "member@test.com", password: "Guest@123" },
  { role: "Manager", email: "manager@test.com", password: "Guest@123" },
  { role: "Admin", email: "admin@test.com", password: "Guest@123" },
];

const SignIn = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await login.mutateAsync({ email, password });
      navigate((location.state as { from?: string } | null)?.from ?? "/", { replace: true });
    } catch {
      setPassword("");
    }
  };

  return (
    <div className="relative flex min-h-svh flex-col bg-gradient-to-b from-secondary/50 via-background to-background px-4 py-8">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <span className="text-base font-semibold tracking-tight text-foreground">
          Team Leave Planner
        </span>
        <ThemeToggle />
      </div>

      <main className="mx-auto flex w-full max-w-md flex-1 items-center py-8">
        <Card className="w-full shadow-sm">
          <CardHeader className="space-y-1.5">
            <CardTitle className="text-2xl font-semibold tracking-tight">Sign in</CardTitle>
            <CardDescription>Use your work email and password to plan your leave.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.example"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              {login.error ? (
                <p
                  role="alert"
                  className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {login.error.message}
                </p>
              ) : null}
              <Button type="submit" className="w-full" disabled={login.isPending}>
                {login.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                {login.isPending ? "Signing in…" : "Sign in"}
              </Button>
            </form>

            <div className="rounded-lg border border-border bg-muted/50 p-3.5 text-sm">
              <p className="mb-2 font-medium text-foreground">Test logins</p>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                {DEMO_ACCOUNTS.map((acct) => (
                  <li key={acct.email} className="flex items-center justify-between gap-2">
                    <span className="font-mono">
                      {acct.email} / {acct.password}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(acct.email);
                        setPassword(acct.password);
                      }}
                      className="shrink-0 font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Use {acct.role}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default SignIn;
