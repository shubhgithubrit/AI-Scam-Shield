import type { RiskLevel } from "./types";

const BADGES: Record<RiskLevel, { label: string; colorClass: string }> = {
  safe: { label: "Safe", colorClass: "bg-green-600" },
  suspicious: { label: "Suspicious", colorClass: "bg-amber-500" },
  dangerous: { label: "Dangerous", colorClass: "bg-red-600" },
};

export function riskBadge(level: RiskLevel): { label: string; colorClass: string } {
  return BADGES[level];
}
