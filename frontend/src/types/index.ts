import { localizedData } from "../i18n";
import { z } from "zod";
export const categories = localizedData({
  safe: "Қауіпсіз мәтін",
  cyberbullying: "Кибербуллинг",
  harassment: "Қорлау және кемсіту",
  threat: "Қорқыту және қоқан-лоқы",
  psychological_pressure: "Психологиялық қысым",
  aggression: "Агрессиялық мазмұн",
  discrimination: "Дискриминация",
  manipulation: "Манипуляция және эмоционалдық қысым",
  insufficient_context: "Контекст жеткіліксіз",
} as const);
export const risks = localizedData({
  low: "Төмен",
  moderate: "Орташа",
  high: "Жоғары",
  urgent: "Шұғыл назар аударуды қажет етеді",
} as const);
export const categorySchema = z.enum(
  Object.keys(categories) as [
    keyof typeof categories,
    ...(keyof typeof categories)[],
  ],
);
export const riskSchema = z.enum(["low", "moderate", "high", "urgent"]);
export const resultSchema = z.object({
  locale: z.enum(["kk", "ru"]).optional(),
  schema_version: z.literal("1.0"),
  primary_category: categorySchema,
  secondary_categories: z.array(categorySchema),
  risk_level: riskSchema,
  requires_additional_context: z.boolean(),
  summary_kk: z.string(),
  explanation_kk: z.string(),
  flagged_segments: z.array(
    z.object({
      text: z.string(),
      category: categorySchema,
      explanation_kk: z.string(),
    }),
  ),
  context_questions_kk: z.array(z.string()),
  recommendations_kk: z.array(z.string()),
  recommend_professional_support: z.boolean(),
  urgent_help_recommended: z.boolean(),
});
export type Analysis = z.infer<typeof resultSchema>;
export const recordSchema = z.object({
  id: z.string(),
  schema_version: z.literal(1),
  created_at: z.string().datetime(),
  excerpt: z.string().max(500),
  result: resultSchema,
  source: z.enum(["analysis", "demo"]).optional(),
});
export type SavedRecord = z.infer<typeof recordSchema>;
export type Config = {
  ai_enabled: boolean;
  ai_provider: string | null;
  max_input_chars: number;
  max_chat_messages: number;
  assistance_enabled: boolean;
};
export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  kind?: string;
};
export type Center = {
  id: string;
  name_kk: string;
  description_kk: string;
  phone: string;
  website: string;
  official_source_url: string;
  verified_at: string;
  availability_kk: string | null;
  eligibility_kk: string;
};
export type Article = {
  id: string;
  title_kk: string;
  topic_kk: string;
  summary_kk: string;
  paragraphs_kk: string[];
  checklist_kk: string[];
  source_url: string;
};
