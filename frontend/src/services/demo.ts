import { getLocale } from "../i18n";
import type { Analysis, SavedRecord } from "../types";

// Editorial dashboard examples, never returned by the AI analysis API.
const examples: {
  category: Analysis["primary_category"];
  risk: Analysis["risk_level"];
  ru: [string, string];
  kk: [string, string];
  days: number;
}[] = [
  {
    category: "safe",
    risk: "low",
    days: 0,
    ru: [
      "Спасибо за помощь с проектом!",
      "Пример доброжелательного сообщения без признаков давления.",
    ],
    kk: [
      "Жобаға көмектескеніңе рақмет!",
      "Қысым белгілері жоқ жылы хабарламаның үлгісі.",
    ],
  },
  {
    category: "harassment",
    risk: "moderate",
    days: 0,
    ru: [
      "Твоя работа никому не нужна.",
      "Пример обесценивания работы другого человека.",
    ],
    kk: [
      "Сенің жұмысың ешкімге керек емес.",
      "Басқа адамның еңбегін кемсітудің үлгісі.",
    ],
  },
  {
    category: "cyberbullying",
    risk: "high",
    days: 1,
    ru: [
      "В учебном примере насмешки в групповом чате повторяются ежедневно.",
      "Учебная ситуация повторяющейся травли в цифровой среде.",
    ],
    kk: [
      "Оқу мысалында топтық чаттағы мазақ күн сайын қайталанады.",
      "Цифрлық ортадағы қайталанатын қорлаудың оқу жағдайы.",
    ],
  },
  {
    category: "psychological_pressure",
    risk: "moderate",
    days: 2,
    ru: [
      "Если откажешься, я перестану с тобой общаться.",
      "Пример давления через угрозу прекратить общение.",
    ],
    kk: [
      "Бас тартсаң, сенімен сөйлеспеймін.",
      "Қарым-қатынасты үзу арқылы қысым жасаудың үлгісі.",
    ],
  },
  {
    category: "insufficient_context",
    risk: "low",
    days: 4,
    ru: [
      "Ну ты и придумал.",
      "Без контекста нельзя уверенно определить смысл сообщения.",
    ],
    kk: [
      "Мұны қалай ойлап таптың.",
      "Контекстсіз хабарламаның мағынасын нақты анықтау қиын.",
    ],
  },
  {
    category: "safe",
    risk: "low",
    days: 6,
    ru: [
      "Давай обсудим это спокойно, когда тебе будет удобно.",
      "Пример уважения к границам собеседника.",
    ],
    kk: [
      "Өзіңе ыңғайлы кезде мұны сабырмен талқылайық.",
      "Әңгімелесушінің шекараларын құрметтеудің үлгісі.",
    ],
  },
];

export function demoRecords(now = new Date()): SavedRecord[] {
  const locale = getLocale();
  return examples.map((entry, i) => ({
    id: `demo-v1-${i}`,
    schema_version: 1,
    source: "demo",
    created_at: new Date(
      now.getTime() - entry.days * 86400000 - i * 60000,
    ).toISOString(),
    excerpt: entry[locale][0],
    result: {
      locale,
      schema_version: "1.0",
      primary_category: entry.category,
      secondary_categories: [],
      risk_level: entry.risk,
      requires_additional_context: entry.category === "insufficient_context",
      summary_kk: entry[locale][1],
      explanation_kk:
        locale === "ru"
          ? "Демонстрационная запись для знакомства с историей и графиками. Это не результат AI и не личные данные."
          : "Тарих пен диаграммаларды таныстыруға арналған демонстрациялық жазба. Бұл AI нәтижесі немесе жеке дерек емес.",
      flagged_segments: [],
      context_questions_kk: [],
      recommendations_kk: [
        locale === "ru"
          ? "Запустите собственный анализ, чтобы получить отдельный результат."
          : "Жеке нәтиже алу үшін өз мәтініңізді талдаңыз.",
      ],
      recommend_professional_support: false,
      urgent_help_recommended: false,
    },
  }));
}

export function displayRecord(record: SavedRecord): SavedRecord {
  if (record.source !== "demo") return record;
  const example = demoRecords(new Date(record.created_at)).find(
    (r) => r.id === record.id,
  );
  return example ? { ...example, created_at: record.created_at } : record;
}
