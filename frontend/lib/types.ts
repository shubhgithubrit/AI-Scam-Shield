import { z } from "zod";

export const RiskLevel = z.enum(["safe", "suspicious", "dangerous"]);
export type RiskLevel = z.infer<typeof RiskLevel>;

export const ScamCategory = z.enum([
  "phishing_email",
  "fraudulent_website",
  "fake_offer",
  "suspicious_message",
  "social_engineering",
  "other",
  "none",
]);
export type ScamCategory = z.infer<typeof ScamCategory>;

export const AnalyzeRequestSchema = z.object({
  content: z.string().min(1).max(8000),
  type: z.enum(["email", "link", "message", "offer"]).optional(),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const AnalyzeResponseSchema = z.object({
  risk_level: RiskLevel,
  confidence: z.number().min(0).max(1),
  category: ScamCategory,
  red_flags: z.array(z.string()),
  explanation: z.string(),
  recommended_actions: z.array(z.string()),
});
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;
