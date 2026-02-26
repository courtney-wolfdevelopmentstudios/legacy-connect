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
    description: "Interactive event management with built-in RSVP tracking and virtual meeting support.",
  },
  {
    icon: Heart,
    title: "Automated Giving",
    description: "High-conversion donation pages with recurring giving support for sustainable fundraising.",
  },
  {
    icon: Shield,
    title: "White-Label Ready",
    description: "Custom branding, colors, and logos so the platform feels natively yours.",
  },
  {
    icon: Zap,
    title: "Engagement Tools",
    description: "Real-time social feed, announcements, and push notifications to keep your community active.",
  },
];

const tiers = [
  {
    name: "Basic",
    price: "$49",
    period: "/month",
    ideal: "Local Chapters",
    features: ["Member Directory", "Direct Messaging", "Threads Feed", "Basic Analytics"],
    highlighted: false,
  },
  {
    name: "Professional",
    price: "$149",
    period: "/month",
    ideal: "Growing Alumni Bases",
    features: ["Everything in Basic", "Giving Page", "Donation Analytics", "Event Calendar", "Custom Branding"],
    highlighted: true,
  },
  {
    name: "Enterprise",
    price: "$399",
    period: "/month",
    ideal: "National Organizations",
    features: ["Everything in Pro", "Custom Domain", "API Access", "Multi-Chapter Rollups", "Priority Support"],
    highlighted: false,
  },
];

export default function LandingPage() {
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
                    <span className="text-4xl font-bold">{tier.price}</span>
                    <span className="text-muted-foreground">{tier.period}</span>
                  </div>
                  <ul className="space-y-3 mb-6">
                    {tier.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 flex-shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link href="/register">
                    <Button className="w-full" variant={tier.highlighted ? "default" : "outline"}>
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
