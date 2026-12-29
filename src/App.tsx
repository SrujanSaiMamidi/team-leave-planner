import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { AccountFooter, navFor } from "@/components/layout/Nav";
import { RequireSignIn, useAuth } from "@/lib/auth";
import { ThemeProvider, ThemeToggle } from "@/lib/theme";
import Admin from "./pages/Admin";
import Approvals from "./pages/Approvals";
import Calendar from "./pages/Calendar";
import Index from "./pages/Index";
import MyLeave from "./pages/MyLeave";
import NotFound from "./pages/NotFound";
import SignIn from "./pages/SignIn";

const queryClient = new QueryClient();

function SignedIn() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <AppShell
      appName="Team Leave Planner"
      layout="sidebar"
      nav={navFor(user)}
      footer={<AccountFooter user={user} />}
      topBar={<ThemeToggle />}
    >
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/my-leave" element={<MyLeave />} />
        <Route path="/approvals" element={user.role === "manager" ? <Approvals /> : <NotFound />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/admin" element={user.isAdmin ? <Admin /> : <NotFound />} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AppShell>
  );
}

const App = () => (
  <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<SignIn />} />
            <Route
              path="/*"
              element={
                <RequireSignIn>
                  <SignedIn />
                </RequireSignIn>
              }
            />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
