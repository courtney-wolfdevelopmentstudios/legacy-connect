import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Heart, DollarSign, TrendingUp, Users, Repeat } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Donation } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

const presetAmounts = [10, 25, 50, 100, 250, 500];

export default function GivingPage() {
  const { user } = useAuth();
  const orgId = user?.organizationId;
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);

  const { data: donations, isLoading } = useQuery<Donation[]>({
    queryKey: ["/api/organizations", orgId, "donations"],
    enabled: !!orgId,
  });

  const donateMutation = useMutation({
    mutationFn: (data: { organizationId: string; amount: number; isRecurring: boolean; message: string }) =>
      apiRequest("POST", "/api/donations", data),
    onSuccess: () => {
      setAmount("");
      setMessage("");
      setIsRecurring(false);
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgId, "donations"] });
    },
  });

  const totalRaised = (donations || []).reduce((sum, d) => sum + d.amount, 0);
  const uniqueDonors = new Set((donations || []).map((d) => d.donorId)).size;
  const recurringCount = (donations || []).filter((d) => d.isRecurring).length;
  const goalAmount = 100000;
  const progressPercent = Math.min((totalRaised / goalAmount) * 100, 100);

  const handleDonate = () => {
    const amountCents = Math.round(parseFloat(amount) * 100);
    if (isNaN(amountCents) || amountCents <= 0 || !orgId) return;
    donateMutation.mutate({
      organizationId: orgId,
      amount: amountCents,
      isRecurring,
      message,
    });
  };

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold" data-testid="text-giving-title">Support Your Chapter</h1>
        <p className="text-muted-foreground text-sm">Every contribution makes a difference</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold" data-testid="text-total-raised">${(totalRaised / 100).toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Total Raised</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold" data-testid="text-donors">{uniqueDonors}</p>
                <p className="text-xs text-muted-foreground">Donors</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                <Repeat className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold" data-testid="text-recurring">{recurringCount}</p>
                <p className="text-xs text-muted-foreground">Recurring Gifts</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-5 space-y-2">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-medium">Annual Goal</p>
            <p className="text-sm text-muted-foreground">
              ${(totalRaised / 100).toLocaleString()} / ${(goalAmount / 100).toLocaleString()}
            </p>
          </div>
          <Progress value={progressPercent} className="h-2" data-testid="progress-goal" />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Heart className="w-5 h-5 text-primary" />
              Make a Gift
            </CardTitle>
            <CardDescription>
              Support scholarships, events, and community programs
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {presetAmounts.map((preset) => (
                <Button
                  key={preset}
                  variant={amount === String(preset) ? "default" : "outline"}
                  onClick={() => setAmount(String(preset))}
                  data-testid={`button-amount-${preset}`}
                >
                  ${preset}
                </Button>
              ))}
            </div>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="number"
                placeholder="Custom amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-9"
                data-testid="input-donation-amount"
              />
            </div>
            <Textarea
              placeholder="Add a message (optional)"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="min-h-[60px]"
              data-testid="input-donation-message"
            />
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Monthly Recurring</p>
                <p className="text-xs text-muted-foreground">Automatic monthly donation</p>
              </div>
              <Switch
                checked={isRecurring}
                onCheckedChange={setIsRecurring}
                data-testid="switch-recurring"
              />
            </div>
            <Button
              className="w-full"
              disabled={!amount || parseFloat(amount) <= 0 || donateMutation.isPending}
              onClick={handleDonate}
              data-testid="button-donate"
            >
              {donateMutation.isPending
                ? "Processing..."
                : `Donate $${amount || "0"}${isRecurring ? "/month" : ""}`}
            </Button>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <h3 className="text-lg font-semibold" data-testid="text-recent-donations">Recent Contributions</h3>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Card key={i}><CardContent className="p-4"><Skeleton className="h-12 w-full" /></CardContent></Card>
              ))}
            </div>
          ) : (donations || []).length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Heart className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground" data-testid="text-no-donations">No donations yet. Be the first!</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {(donations || []).slice(0, 10).map((donation) => (
                <Card key={donation.id} data-testid={`card-donation-${donation.id}`}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm">${(donation.amount / 100).toFixed(2)}</p>
                          {donation.isRecurring && (
                            <Badge variant="secondary" className="text-xs">
                              <Repeat className="w-3 h-3 mr-1" />Monthly
                            </Badge>
                          )}
                        </div>
                        {donation.message && (
                          <p className="text-xs text-muted-foreground mt-1 truncate">{donation.message}</p>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground flex-shrink-0">
                        {formatDistanceToNow(new Date(donation.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
