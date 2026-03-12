import { Switch, Route, useLocation, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeProvider, useTheme } from "@/components/theme-provider";
import { BrandingProvider } from "@/components/branding-provider";
import { useAuth } from "@/hooks/use-auth";
import { Skeleton } from "@/components/ui/skeleton";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import NotFound from "@/pages/not-found";
import LandingPage from "@/pages/landing";
import LoginPage from "@/pages/login";
import RegisterPage from "@/pages/register";
import ForgotPasswordPage from "@/pages/forgot-password";
import ResetPasswordPage from "@/pages/reset-password";
import FeedPage from "@/pages/feed";
import MembersPage from "@/pages/members";
import EventsPage from "@/pages/events";
import MessagesPage from "@/pages/messages";
import GivingPage from "@/pages/giving";
import ProfilePage from "@/pages/profile";
import AdminPage from "@/pages/admin";
import EnterprisePage from "@/pages/enterprise";
import JoinRequestsPage from "@/pages/join-requests";
import SupportPage from "@/pages/support";
import OrgSettingsPage from "@/pages/org-settings";

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  return (
    <Button size="icon" variant="ghost" onClick={toggleTheme} data-testid="button-header-theme">
      {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
    </Button>
  );
}

function AuthenticatedLayout() {
  const { user } = useAuth();
  return (
    <BrandingProvider>
    <SidebarProvider>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex items-center justify-between gap-1 p-2 border-b h-[57px] flex-shrink-0">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <ThemeToggle />
          </header>
          <main className="flex-1 overflow-auto">
            <Switch>
              <Route path="/feed" component={FeedPage} />
              <Route path="/members" component={MembersPage} />
              <Route path="/events" component={EventsPage} />
              <Route path="/messages" component={MessagesPage} />
              <Route path="/giving">
                {user?.status === "alumni" ? <GivingPage /> : <Redirect to="/feed" />}
              </Route>
              <Route path="/admin">
                {user?.role === "super_admin" ? <AdminPage /> : <Redirect to="/feed" />}
              </Route>
              <Route path="/join-requests">
                {user?.role === "admin" || user?.role === "super_admin" ? <JoinRequestsPage /> : <Redirect to="/feed" />}
              </Route>
              <Route path="/support">
                {user?.role === "admin" || user?.role === "super_admin" ? <SupportPage /> : <Redirect to="/feed" />}
              </Route>
              <Route path="/org-settings">
                {(user?.role === "admin" || user?.role === "super_admin") && user?.organizationId ? <OrgSettingsPage /> : <Redirect to="/feed" />}
              </Route>
              <Route path="/enterprise" component={EnterprisePage} />
              <Route path="/profile/:id" component={ProfilePage} />
              <Route path="/profile" component={ProfilePage} />
              <Route path="/">
                <Redirect to="/feed" />
              </Route>
              <Route component={NotFound} />
            </Switch>
          </main>
        </div>
      </div>
    </SidebarProvider>
    </BrandingProvider>
  );
}

function AppRouter() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const [location] = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="space-y-4 text-center">
          <div className="w-12 h-12 rounded-md bg-primary flex items-center justify-center mx-auto">
            <span className="text-primary-foreground font-bold">LC</span>
          </div>
          <Skeleton className="h-4 w-32 mx-auto" />
        </div>
      </div>
    );
  }

  const publicRoutes = ["/", "/login", "/register", "/forgot-password", "/reset-password"];
  const isPublicRoute = publicRoutes.includes(location) || location.startsWith("/reset-password");

  if (!isAuthenticated && !isPublicRoute) {
    return <Redirect to="/login" />;
  }

  if (isAuthenticated && isPublicRoute) {
    const searchStr = window.location.search;
    const inviteParam = new URLSearchParams(searchStr).get("invite");
    if (inviteParam) {
      return <Redirect to={`/feed?invite=${encodeURIComponent(inviteParam)}`} />;
    }
    return <Redirect to="/feed" />;
  }

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={LandingPage} />
        <Route path="/login" component={LoginPage} />
        <Route path="/register" component={RegisterPage} />
        <Route path="/forgot-password" component={ForgotPasswordPage} />
        <Route path="/reset-password" component={ResetPasswordPage} />
        <Route>
          <Redirect to="/login" />
        </Route>
      </Switch>
    );
  }

  return <AuthenticatedLayout />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <Toaster />
          <AppRouter />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
