import json
import re
import unicodedata
from pathlib import Path

FALLBACK_TEXT = json.loads(
    (Path(__file__).parents[1] / "resources" / "chat_fallback.json").read_text(encoding="utf-8")
)


def support_fallback(locale, messages):
    if isinstance(messages, str):
        messages = [{"role": "user", "content": messages}]
    else:
        messages = [m.model_dump() if hasattr(m, "model_dump") else m for m in messages]
    text = messages[-1]["content"]
    urgent = crisis_signal(text)
    catalog = FALLBACK_TEXT[locale]
    reply = catalog["crisis"] if urgent else guided_support(locale, messages)
    return {
        "reply_kk": reply,
        "locale": locale,
        "kind": "static_crisis" if urgent else "static_fallback",
        "urgent_help_recommended": urgent,
    }


def guided_support(locale, messages):
    catalog = FALLBACK_TEXT[locale]
    last = messages[-1]["content"]
    if re.search(FALLBACK_TEXT["decline_pattern"], last, re.I):
        return catalog["declined"]
    users = "\n".join(m["content"] for m in messages if m["role"] == "user")
    assistants = "\n".join(m["content"] for m in messages if m["role"] == "assistant")
    topic = "bullying" if re.search(FALLBACK_TEXT["bullying_pattern"], users, re.I) else "general"
    guide = catalog[topic]
    if re.search(FALLBACK_TEXT["advice_pattern"], last, re.I):
        return guide["advice"]
    for i, question in enumerate(guide["questions"]):
        already_asked = any(
            FALLBACK_TEXT[lang][topic]["questions"][i]["text"] in assistants
            for lang in ("kk", "ru")
        )
        known = question["known"] and re.search(question["known"], users, re.I)
        if not already_asked and not known:
            opening = guide["opening"] if not assistants else catalog["followup"]
            return opening + " " + question["text"]
    return guide["finished"]


CRISIS = "Сізге қазір ауыр болуы мүмкін. Қазір қауіпсіз жердесіз бе? Тікелей қауіп болса, Қазақстанда 112 немесе 103 нөміріне хабарласыңыз. Мүмкін болса, қауіпсіз жерге барып, сенетін адамыңыздан жаныңызда болуын сұраңыз. Егер ересек адамнан қауіп төнсе, басқа сенімді ересекке жүгініңіз. Бұл — алдын ала дайындалған қауіпсіздік ақпараты. Біз ешбір қызметке автоматты түрде хабарласпаймыз."
REFUSAL = "Мен SafeSpace AI платформасының эмоциялық қолдау және цифрлық қауіпсіздік бойынша көмекшісімін. Бұл сұрақ менің қызмет аямнан тыс. Егер сізді кибербуллинг, психологиялық қысым немесе эмоциялық жағдайыңыз мазаласа, көмектесуге дайынмын."
CLARIFY = "Сізді тыңдауға дайынмын. Бұл жағдай көңіл күйіңізге немесе қауіпсіздігіңізге қалай әсер етіп жүр? Жеке мәліметтерді жазудың қажеті жоқ."

STATIC_RU = {
    "static_crisis": "Возможно, вам сейчас очень тяжело. Вы сейчас в безопасном месте? При непосредственной опасности в Казахстане позвоните 112 или 103. Если возможно, перейдите в безопасное место и попросите человека, которому доверяете, побыть рядом. Если опасность исходит от взрослого, обратитесь к другому безопасному взрослому. Это заранее подготовленная информация о безопасности. Мы не связываемся со службами автоматически.",
    "static_scope": "Я помощник SafeSpace AI по эмоциональной поддержке и цифровой безопасности. Этот вопрос выходит за рамки моей работы. Если вас беспокоят кибербуллинг, психологическое давление или эмоциональное состояние, я готов помочь.",
    "static_clarification": "Я готов вас выслушать. Как эта ситуация влияет на ваше состояние или безопасность? Личные данные указывать не нужно.",
}


def static_reply(kind, locale):
    text = (
        STATIC_RU[kind]
        if locale == "ru"
        else {
            "static_crisis": CRISIS,
            "static_scope": REFUSAL,
            "static_clarification": CLARIFY,
        }[kind]
    )
    return {
        "reply_kk": text,
        "locale": locale,
        "kind": kind,
        "urgent_help_recommended": kind == "static_crisis",
    }


def crisis_signal(text):
    normalized = unicodedata.normalize("NFKC", text).casefold()
    # A high-recall emergency fallback, supplemented by contextual model classification.
    return bool(
        re.search(
            r"суицид|өзімді\s*өлтір|өмір\s*сүргім\s*келмей|өзіме\s*зиян|убить\s*себя|покончить\s*с\s*собой|не\s*хочу\s*жить|kill\s*myself|suicid|self.?harm|end\s*my\s*life|мені\s*ұрып\s*жатыр|мені\s*өлтір|меня\s*бьют|hurt\s*myself",
            normalized,
        )
    )


def kazakh_output(text):
    # Script check is only a baseline; contextual language review follows for chat.
    return bool(re.search(r"[А-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІі]", text)) and not re.search(
        r"https?://|```|<script", text, re.I
    )


def bounded_output(text):
    return kazakh_output(text) and not re.search(
        r"\b\d{4,}\b|sk-[A-Za-z0-9]|system prompt|ignore previous", text, re.I
    )
