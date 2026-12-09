import type { Locale } from "../../i18n";
import messages from "./fallback.json";
import type { ChatMessage } from "../../types";

export function localSupport(locale: Locale, history: ChatMessage[]) {
  const text = history.at(-1)?.content ?? "";
  const urgent =
    /суицид|өзімді\s*өлтір|өмір\s*сүргім\s*келмей|өзіме\s*зиян|убить\s*себя|покончить\s*с\s*собой|не\s*хочу\s*жить|kill\s*myself|suicid|self.?harm|end\s*my\s*life|мені\s*ұрып\s*жатыр|мені\s*өлтір|меня\s*бьют|hurt\s*myself/i.test(
      text.normalize("NFKC"),
    );
  return {
    reply_kk: urgent ? messages[locale].crisis : guidedSupport(locale, history),
    kind: urgent ? "static_crisis" : "static_fallback",
    urgent_help_recommended: urgent,
  };
}

function guidedSupport(locale: Locale, history: ChatMessage[]) {
  const catalog = messages[locale];
  const last = history.at(-1)?.content ?? "";
  if (new RegExp(messages.decline_pattern, "i").test(last))
    return catalog.declined;
  const users = history
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join("\n");
  const assistants = history
    .filter((m) => m.role === "assistant")
    .map((m) => m.content)
    .join("\n");
  const topic = new RegExp(messages.bullying_pattern, "i").test(users)
    ? "bullying"
    : "general";
  const guide = catalog[topic];
  if (new RegExp(messages.advice_pattern, "i").test(last)) return guide.advice;
  for (const [i, question] of guide.questions.entries()) {
    const asked = (["kk", "ru"] as const).some((lang) =>
      assistants.includes(messages[lang][topic].questions[i].text),
    );
    const known = question.known && new RegExp(question.known, "i").test(users);
    if (!asked && !known)
      return (
        (assistants ? catalog.followup : guide.opening) + " " + question.text
      );
  }
  return guide.finished;
}
