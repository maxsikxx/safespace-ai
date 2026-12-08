import re
import unicodedata

CRISIS = "Сізге қазір ауыр болуы мүмкін. Қазір қауіпсіз жердесіз бе? Тікелей қауіп болса, Қазақстанда 112 немесе 103 нөміріне хабарласыңыз. Мүмкін болса, қауіпсіз жерге барып, сенетін адамыңыздан жаныңызда болуын сұраңыз. Егер ересек адамнан қауіп төнсе, басқа сенімді ересекке жүгініңіз. Бұл — алдын ала дайындалған қауіпсіздік ақпараты. Біз ешбір қызметке автоматты түрде хабарласпаймыз."
REFUSAL = "Мен SafeSpace AI платформасының эмоциялық қолдау және цифрлық қауіпсіздік бойынша көмекшісімін. Бұл сұрақ менің қызмет аямнан тыс. Егер сізді кибербуллинг, психологиялық қысым немесе эмоциялық жағдайыңыз мазаласа, көмектесуге дайынмын."
CLARIFY = "Сізді тыңдауға дайынмын. Бұл жағдай көңіл күйіңізге немесе қауіпсіздігіңізге қалай әсер етіп жүр? Жеке мәліметтерді жазудың қажеті жоқ."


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
