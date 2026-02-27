import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import type { Organization } from "@shared/schema";

const TIER_HIERARCHY: Record<string, number> = {
  basic: 0,
  professional: 1,
  enterprise: 2,
};

export function useTierAccess() {
  const { user } = useAuth();

  const { data: org } = useQuery<Organization>({
    queryKey: ["/api/organizations", user?.organizationId],
    enabled: !!user?.organizationId,
  });

  const tier = org?.tier || "basic";
  const tierLevel = TIER_HIERARCHY[tier] ?? 0;

  const hasTier = (minTier: string) => tierLevel >= (TIER_HIERARCHY[minTier] ?? 0);

  return {
    tier,
    tierLevel,
    hasTier,
    canAccessEvents: () => hasTier("professional"),
    canAccessGiving: () => hasTier("professional"),
    canAccessBranding: () => hasTier("professional"),
    canAccessDonationAnalytics: () => hasTier("professional"),
    isEnterprise: () => hasTier("enterprise"),
    canAccessMultiChapter: () => hasTier("enterprise"),
    canAccessApiAccess: () => hasTier("enterprise"),
    org,
  };
}
