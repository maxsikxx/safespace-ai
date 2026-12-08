import type { Analysis, SavedRecord } from "../src/types";
export const result: Analysis = {
  schema_version: "1.0",
  primary_category: "harassment",
  secondary_categories: [],
  risk_level: "moderate",
  requires_additional_context: false,
  summary_kk: "Хабарламада қорлау белгісі бар.",
  explanation_kk: "Бұл сөз адамға ауыр тиюі мүмкін.",
  flagged_segments: [
    {
      text: "ақымақ",
      category: "harassment",
      explanation_kk: "Кемсітетін сөз.",
    },
  ],
  context_questions_kk: [],
  recommendations_kk: ["Сенетін адамыңыздан қолдау сұраңыз."],
  recommend_professional_support: false,
  urgent_help_recommended: false,
};
export const record: SavedRecord = {
  id: "record-one",
  schema_version: 1,
  created_at: "2026-12-08T01:00:00.000Z",
  excerpt: "",
  result,
};
