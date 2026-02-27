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

  const primaryOrgId = user?.organizationId;
  const activeOrgId = (user as any)?.activeOrganizationId || primaryOrgId;

  const { data: primaryOrg } = useQuery<Organization>({
    queryKey: ["/api/organizations", primaryOrgId],
    enabled: !!primaryOrgId,
  });

  const { data: activeOrg } = useQuery<Organization>({
    queryKey: ["/api/organizations", activeOrgId],
    enabled: !!activeOrgId && activeOrgId !== primaryOrgId,
  });

  const org = activeOrgId !== primaryOrgId && activeOrg ? activeOrg : primaryOrg;
  const primaryTier = primaryOrg?.tier || "basic";
  const primaryTierLevel = TIER_HIERARCHY[primaryTier] ?? 0;

  const hasTier = (minTier: string) => primaryTierLevel >= (TIER_HIERARCHY[minTier] ?? 0);

  return {
    tier: primaryTier,
    tierLevel: primaryTierLevel,
    hasTier,
    canAccessEvents: () => hasTier("professional"),
    canAccessGiving: () => hasTier("professional"),
    canAccessBranding: () => hasTier("professional"),
    canAccessDonationAnalytics: () => hasTier("professional"),
    isEnterprise: () => hasTier("enterprise"),
    canAccessMultiChapter: () => hasTier("enterprise"),
    canAccessApiAccess: () => hasTier("enterprise"),
    org,
    primaryOrg,
    activeOrgId,
    primaryOrgId,
  };
}
