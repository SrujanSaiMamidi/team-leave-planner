/**
 * Sign-in for the app's own people. The server checks the password and keeps the
 * session in a cookie; this file only asks the server who is signed in.
 *
 *   // src/App.tsx: the sign-in page is open to everyone, the rest needs a person
 *   <Route path="/login" element={<SignIn />} />
 *   <Route path="/*" element={<RequireSignIn><SignedIn /></RequireSignIn>} />
 *
 *   const { user, isLoading, login, logout } = useAuth();
 *   login.mutateAsync({ email, password });   // throws "Email or password is incorrect"
 *   logout.mutate();
 */
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";

export interface User {
  id: number;
  name: string;
  email: string;
  team: string;
  role: "member" | "manager";
  isAdmin: boolean;
}

const ME_KEY = ["me"] as const;

async function fetchMe(): Promise<User | null> {
  const res = await fetch("/api/auth/me");
  if (!res.ok) throw new Error("Could not check sign-in");
  const data = (await res.json()) as { user: User | null };
  return data.user;
}

export function useAuth() {
  const queryClient = useQueryClient();

  const me = useQuery({ queryKey: ME_KEY, queryFn: fetchMe, retry: false });

  const login = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (res.status === 401) throw new Error("Email or password is incorrect");
      if (!res.ok) throw new Error("Sign-in is not available right now. Please try again.");
      return (await res.json()) as User;
    },
    onSuccess: (user) => queryClient.setQueryData(ME_KEY, user),
  });

  const logout = useMutation({
    mutationFn: async () => {
      await fetch("/api/auth/logout", { method: "POST" });
    },
    onSuccess: () => queryClient.setQueryData(ME_KEY, null),
  });

  return {
    user: me.data ?? null,
    isLoading: me.isPending,
    loadError: me.error,
    retry: me.refetch,
    login,
    logout,
  };
}

/** Shows its content only to someone signed in; sends anyone else to /login. */
export function RequireSignIn({ children }: { children: ReactNode }) {
  const { user, isLoading, loadError, retry } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12">
        <LoadingState variant="list" count={2} />
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12">
        <ErrorState message="We could not check your sign-in. Please try again." onRetry={() => retry()} />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}
