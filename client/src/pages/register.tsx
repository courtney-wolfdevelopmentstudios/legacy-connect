import { Link, useSearch } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { useState } from "react";
import { Building2, CheckCircle2, Clock, AlertCircle } from "lucide-react";

const registerSchema = z.object({
  firstName: z.string().min(2, "First name is required"),
  lastName: z.string().min(2, "Last name is required"),
  email: z.string().email("Valid email is required"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  status: z.enum(["student", "alumni"]),
});

type RegisterData = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const inviteCode = params.get("invite") || "";
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const [pendingOrgName, setPendingOrgName] = useState<string | null>(null);

  const { data: inviteOrg, isLoading: inviteLoading, error: inviteError } = useQuery<{ id: string; name: string; description: string | null; logo: string | null }>({
    queryKey: ["/api/organizations/invite", inviteCode],
    enabled: !!inviteCode,
  });

  const registerMutation = useMutation({
    mutationFn: async (data: RegisterData & { inviteCode?: string }) => {
      const res = await apiRequest("POST", "/api/auth/register", data);
      return res.json();
    },
    onSuccess: (result) => {
      if (result.pendingRequest) {
        setPendingOrgName(result.pendingOrgName);
        setRegistrationComplete(true);
      } else {
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
        setLocation("/feed");
      }
    },
    onError: (error: Error) => {
      toast({ title: "Registration failed", description: error.message, variant: "destructive" });
    },
  });

  const form = useForm<RegisterData>({
    resolver: zodResolver(registerSchema),
    defaultValues: { firstName: "", lastName: "", email: "", username: "", password: "", status: "student" },
  });

  const onSubmit = (data: RegisterData) => {
    registerMutation.mutate({
      ...data,
      inviteCode: inviteCode || undefined,
    });
  };

  if (registrationComplete) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="w-full max-w-md">
          <Card>
            <CardContent className="pt-8 pb-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mx-auto">
                <Clock className="w-8 h-8 text-amber-600 dark:text-amber-400" />
              </div>
              <h2 className="text-xl font-semibold" data-testid="text-pending-title">Account Created!</h2>
              <p className="text-muted-foreground" data-testid="text-pending-message">
                Your account has been created successfully. Your request to join <strong>{pendingOrgName}</strong> has been submitted and is awaiting admin approval.
              </p>
              <p className="text-sm text-muted-foreground">
                You'll receive an email once your request has been reviewed.
              </p>
              <Button onClick={() => { queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] }); setLocation("/feed"); }} variant="outline" className="mt-4" data-testid="button-continue">
                Continue to App
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/">
            <div className="inline-flex items-center gap-3 mb-4 cursor-pointer">
              <div className="w-10 h-10 rounded-md bg-primary flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-sm">LC</span>
              </div>
              <span className="font-bold text-2xl" data-testid="text-brand-register">Legacy Connect</span>
            </div>
          </Link>
        </div>

        {inviteCode && inviteOrg && (
          <Card className="mb-4 border-primary/30 bg-primary/5">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-3">
                {inviteOrg.logo ? (
                  <img src={inviteOrg.logo} alt={inviteOrg.name} className="w-10 h-10 rounded-md object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-md bg-primary/20 flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-primary" />
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium" data-testid="text-invite-org-name">Joining {inviteOrg.name}</p>
                  <p className="text-xs text-muted-foreground">Your request will be reviewed by an admin</p>
                </div>
                <CheckCircle2 className="w-5 h-5 text-primary ml-auto" />
              </div>
            </CardContent>
          </Card>
        )}

        {inviteCode && inviteError && (
          <Card className="mb-4 border-destructive/30 bg-destructive/5">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-destructive" />
                <p className="text-sm text-destructive" data-testid="text-invite-error">Invalid invite link. You can still create an account.</p>
              </div>
            </CardContent>
          </Card>
        )}

        {!inviteCode && (
          <Card className="mb-4 border-muted">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-muted-foreground" />
                <p className="text-sm text-muted-foreground" data-testid="text-no-invite">
                  No invite link? Ask your organization admin for a link to join their community.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="text-center">
            <CardTitle data-testid="text-register-title">Create Account</CardTitle>
            <CardDescription>
              {inviteOrg ? `Join ${inviteOrg.name}'s community` : "Join your organization's community"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name</FormLabel>
                        <FormControl>
                          <Input placeholder="First" data-testid="input-first-name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Last" data-testid="input-last-name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="you@university.edu" data-testid="input-email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input placeholder="Choose a username" data-testid="input-username" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="Min 8 characters" data-testid="input-password" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>I am a...</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-status">
                            <SelectValue placeholder="Select your membership type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="student" data-testid="option-student">Current Student</SelectItem>
                          <SelectItem value="alumni" data-testid="option-alumni">Alumni / Graduate</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={registerMutation.isPending || (!!inviteCode && inviteLoading)} data-testid="button-register">
                  {registerMutation.isPending ? "Creating account..." : "Create Account"}
                </Button>
              </form>
            </Form>
            <div className="mt-4 text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="text-primary font-medium" data-testid="link-login">
                Sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
