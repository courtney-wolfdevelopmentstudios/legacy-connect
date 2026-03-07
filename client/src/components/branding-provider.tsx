import { useEffect } from "react";
import { useTierAccess } from "@/hooks/use-tier";
import { useTheme } from "@/components/theme-provider";

function hexToHsl(hex: string): string | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;

  let r = parseInt(result[1], 16) / 255;
  let g = parseInt(result[2], 16) / 255;
  let b = parseInt(result[3], 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function adjustLightness(hsl: string, amount: number): string {
  const parts = hsl.match(/(\d+)\s+(\d+)%\s+(\d+)%/);
  if (!parts) return hsl;
  const h = parseInt(parts[1]);
  const s = parseInt(parts[2]);
  const l = Math.max(0, Math.min(100, parseInt(parts[3]) + amount));
  return `${h} ${s}% ${l}%`;
}

const ALL_CUSTOM_VARS = [
  "--primary",
  "--primary-foreground",
  "--sidebar-primary",
  "--sidebar-primary-foreground",
  "--sidebar-ring",
  "--ring",
  "--chart-1",
  "--sidebar-accent",
  "--sidebar-accent-foreground",
  "--accent",
  "--accent-foreground",
];

function clearBranding() {
  const root = document.documentElement;
  ALL_CUSTOM_VARS.forEach((v) => root.style.removeProperty(v));
}

function applyBranding(primaryHex: string, secondaryHex: string, isDark: boolean) {
  const root = document.documentElement;
  const primaryHsl = hexToHsl(primaryHex);
  const secondaryHsl = hexToHsl(secondaryHex);
  if (!primaryHsl) return;

  root.style.setProperty("--primary", primaryHsl);
  root.style.setProperty("--ring", primaryHsl);
  root.style.setProperty("--chart-1", isDark ? adjustLightness(primaryHsl, 10) : primaryHsl);
  root.style.setProperty("--sidebar-primary", primaryHsl);
  root.style.setProperty("--sidebar-ring", primaryHsl);

  const primaryL = parseInt(primaryHsl.split(" ")[2]);
  const fgColor = primaryL > 55 ? "222 47% 11%" : "210 40% 98%";
  root.style.setProperty("--primary-foreground", fgColor);
  root.style.setProperty("--sidebar-primary-foreground", fgColor);

  if (secondaryHsl) {
    const sidebarAccent = isDark ? adjustLightness(secondaryHsl, -30) : adjustLightness(secondaryHsl, 35);
    root.style.setProperty("--sidebar-accent", sidebarAccent);
    root.style.setProperty("--sidebar-accent-foreground", isDark ? "210 40% 98%" : "222 47% 11%");
    const accent = isDark ? adjustLightness(secondaryHsl, -25) : adjustLightness(secondaryHsl, 30);
    root.style.setProperty("--accent", accent);
    root.style.setProperty("--accent-foreground", isDark ? "210 40% 98%" : "222 47% 11%");
  }
}

export function BrandingProvider({ children }: { children: React.ReactNode }) {
  const { org, canAccessBranding } = useTierAccess();
  const { theme } = useTheme();

  useEffect(() => {
    if (!org || org.useStockColors || !canAccessBranding()) {
      clearBranding();
      return clearBranding;
    }

    const isDark = theme === "dark";
    applyBranding(org.primaryColor || "#3B82F6", org.secondaryColor || "#1E40AF", isDark);

    return clearBranding;
  }, [org, org?.primaryColor, org?.secondaryColor, org?.useStockColors, canAccessBranding, theme]);

  return <>{children}</>;
}
