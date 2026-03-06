import { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, Users, Calendar, Heart, MessageSquare, Shield, Zap, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const features = [
  {
    icon: Users,
    title: "Pro Profiles",
    description: "Rich professional profiles with work history, mentorship availability, and institutional memory.",
  },
  {
    icon: MessageSquare,
    title: "Direct Messaging",
    description: "Secure communication between students and alumni without sharing personal contact info.",
  },
  {
    icon: Calendar,
    title: "Event Calendar",
    description: "Create and manage events with RSVP tracking, perfect for reunions and networking mixers.",
  },
  {
    icon: Heart,
    title: "Giving Portal",
    description: "Integrated fundraising tools with Stripe to drive alumni donations and chapter growth.",
  },
  {
    icon: Shield,
    title: "Admin Dashboard",
    description: "Full admin controls for managing members, tiers, analytics, and multi-chapter oversight.",
  },
  {
    icon: Zap,
    title: "Engagement Tools",
    description: "Real-time social feed, announcements, and push notifications to keep your community active.",
  },
];

const monthlyPrices = { basic: 49, professional: 149, enterprise: 399 };
const ANNUAL_DISCOUNT = 0.25;

const tiers = [
  {
    name: "Basic",
    key: "basic" as const,
    ideal: "Local Chapters",
    features: ["Member Directory", "Direct Messaging", "Threads Feed", "Basic Analytics"],
    highlighted: false,
  },
  {
    name: "Professional",
    key: "professional" as const,
    ideal: "Growing Alumni Bases",
    features: ["Everything in Basic", "Giving Page", "Donation Analytics", "Event Calendar", "Custom Branding"],
    highlighted: true,
  },
  {
    name: "Enterprise",
    key: "enterprise" as const,
    ideal: "National Organizations",
    features: ["Everything in Pro", "Custom Domain", "API Access", "Multi-Chapter Rollups", "Priority Support"],
    highlighted: false,
  },
];

export default function LandingPage() {
  const [isAnnual, setIsAnnual] = useState(false);

  const getPrice = (tierKey: "basic" | "professional" | "enterprise") => {
    const monthly = monthlyPrices[tierKey];
    if (isAnnual) {
      const annualMonthly = Math.round(monthly * (1 - ANNUAL_DISCOUNT));
      return `$${annualMonthly}`;
    }
    return `$${monthly}`;
  };

  const getPeriod = () => isAnnual ? "/mo" : "/month";

  const getAnnualTotal = (tierKey: "basic" | "professional" | "enterprise") => {
    const monthly = monthlyPrices[tierKey];
    return Math.round(monthly * (1 - ANNUAL_DISCOUNT)) * 12;
  };

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-md bg-primary flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-xs">LC</span>
            </div>
            <span className="font-semibold text-lg" data-testid="text-brand-name">Legacy Connect</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" data-testid="link-login">Sign In</Button>
            </Link>
            <Link href="/register">
              <Button data-testid="link-register">Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 relative">
          <div className="text-center max-w-3xl mx-auto">
            <Badge variant="secondary" className="mb-6" data-testid="badge-tagline">
              Multi-Tenant Community Platform
            </Badge>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6" data-testid="text-hero-title">
              Build Your Organization's
              <span className="text-primary block mt-1">Legacy Network</span>
            </h1>
            <p className="text-lg sm:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto leading-relaxed">
              A white-label networking platform that lets collegiate organizations launch their own private, 
              LinkedIn-style community in minutes. Alumni engagement and fundraising, reimagined.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/register">
                <Button size="lg" data-testid="button-hero-cta">
                  Launch Your Community
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
              <Link href="/login">
                <Button size="lg" variant="outline" data-testid="button-hero-signin">
                  Sign In to Your Chapter
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-card/50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold mb-3" data-testid="text-features-title">Everything Your Community Needs</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              From professional networking to fundraising, Legacy Connect provides the complete toolkit for alumni engagement.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature) => (
              <Card key={feature.title} className="hover-elevate">
                <CardContent className="p-6">
                  <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center mb-4">
                    <feature.icon className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2" data-testid={`text-feature-${feature.title.toLowerCase().replace(/\s/g, '-')}`}>
                    {feature.title}
                  </h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold mb-3" data-testid="text-pricing-title">Simple, Transparent Pricing</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Choose the plan that fits your organization's size and needs.
            </p>
            <div className="flex items-center justify-center gap-3 mt-6" data-testid="billing-toggle">
              <span className={`text-sm font-medium ${!isAnnual ? "text-foreground" : "text-muted-foreground"}`} data-testid="text-monthly-label">Monthly</span>
              <button
                onClick={() => setIsAnnual(!isAnnual)}
                className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isAnnual ? "bg-primary" : "bg-muted"}`}
                data-testid="toggle-billing-interval"
                aria-label="Toggle annual billing"
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${isAnnual ? "translate-x-8" : "translate-x-1"}`}
                />
              </button>
              <span className={`text-sm font-medium ${isAnnual ? "text-foreground" : "text-muted-foreground"}`} data-testid="text-annual-label">
                Annual
              </span>
              {isAnnual && (
                <Badge variant="secondary" className="text-xs bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" data-testid="badge-annual-discount">
                  Save 25%
                </Badge>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {tiers.map((tier) => (
              <Card
                key={tier.name}
                className={`hover-elevate relative ${tier.highlighted ? "border-primary" : ""}`}
              >
                {tier.highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge>Most Popular</Badge>
                  </div>
                )}
                <CardContent className="p-6 pt-8">
                  <h3 className="font-semibold text-lg mb-1" data-testid={`text-tier-${tier.name.toLowerCase()}`}>{tier.name}</h3>
                  <p className="text-sm text-muted-foreground mb-4">Ideal for {tier.ideal}</p>
                  <div className="mb-6">
                    <span className="text-4xl font-bold" data-testid={`text-price-${tier.key}`}>{getPrice(tier.key)}</span>
                    <span className="text-muted-foreground">{getPeriod()}</span>
                    {isAnnual && (
                      <div className="mt-1">
                        <span className="text-xs text-muted-foreground line-through mr-2" data-testid={`text-original-price-${tier.key}`}>
                          ${monthlyPrices[tier.key]}/mo
                        </span>
                        <span className="text-xs text-muted-foreground" data-testid={`text-annual-total-${tier.key}`}>
                          ${getAnnualTotal(tier.key).toLocaleString()}/year
                        </span>
                      </div>
                    )}
                  </div>
                  <ul className="space-y-3 mb-6">
                    {tier.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 flex-shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link href={`/register?plan=${tier.key}&billing=${isAnnual ? "annual" : "monthly"}`}>
                    <Button className="w-full" variant={tier.highlighted ? "default" : "outline"} data-testid={`button-get-started-${tier.key}`}>
                      Get Started
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 bg-primary text-primary-foreground">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Build Your Legacy?</h2>
          <p className="text-primary-foreground/80 text-lg mb-8 max-w-2xl mx-auto">
            Join organizations already using Legacy Connect to strengthen alumni networks and drive engagement.
          </p>
          <Link href="/register">
            <Button size="lg" variant="secondary" data-testid="button-bottom-cta">
              Start Free Trial
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </section>

      <footer className="py-8 border-t">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-primary flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-[10px]">LC</span>
            </div>
            <span className="text-sm text-muted-foreground">Legacy Connect</span>
          </div>
          <p className="text-sm text-muted-foreground">Built for organizations that value their legacy.</p>
        </div>
      </footer>
    </div>
  );
}
