import type { Locale } from "../../i18n";
import messages from "./fallback.json";

export function localSupport(locale: Locale, text: string) {
  const urgent =
    /суицид|өзімді\s*өлтір|өмір\s*сүргім\s*келмей|өзіме\s*зиян|убить\s*себя|покончить\s*с\s*собой|не\s*хочу\s*жить|kill\s*myself|suicid|self.?harm|end\s*my\s*life|мені\s*ұрып\s*жатыр|мені\s*өлтір|меня\s*бьют|hurt\s*myself/i.test(
      text.normalize("NFKC"),
    );
  return {
    reply_kk: messages[locale][urgent ? "crisis" : "support"],
    kind: urgent ? "static_crisis" : "static_fallback",
    urgent_help_recommended: urgent,
  };
}
