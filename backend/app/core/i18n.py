"""Server-owned bilingual messages. Never translate user text by substitution."""

ERRORS_RU = {
    "AI_QUOTA": "Провайдер AI ограничил запросы. Попробуйте позже; администратору нужно проверить квоту API.",
    "AI_TIMEOUT": "AI не успел ответить за 5 секунд. Попробуйте отправить сообщение ещё раз.",
    "AI_NOT_CONFIGURED": "Сервис искусственного интеллекта пока не подключён.",
    "AI_CREDENTIALS": "Не удалось подключиться к AI. Администратору нужно проверить ключ.",
    "AI_CONFIGURATION": "AI временно недоступен. Администратору нужно проверить настройки модели.",
    "AI_BUSY": "AI сейчас занят. Попробуйте немного позже.",
    "AI_INVALID_OUTPUT": "Не удалось проверить ответ AI. Попробуйте ещё раз.",
    "AI_UNSAFE_OUTPUT": "Ответ не прошёл проверку безопасности. Попробуйте переформулировать вопрос.",
    "INPUT_TOO_LONG": "Текст превышает допустимую длину.",
    "CHAT_LIMIT": "Достигнут предел разговора. Начните новый разговор.",
    "VALIDATION_ERROR": "Проверьте введённые данные, обязательные поля и согласие.",
    "RATE_LIMIT": "Слишком много запросов. Попробуйте через минуту.",
    "ORIGIN_DENIED": "Этот запрос не разрешён.",
    "CONTENT_TYPE": "Неверный формат запроса.",
    "BODY_TOO_LARGE": "Размер запроса слишком велик.",
    "HTTP_ERROR": "Запрошенное действие недоступно.",
    "ASSISTANCE_DISABLED": "Отправка обращений пока не подключена. Можно подготовить и скопировать текст.",
    "NOT_FOUND": "Обращение не найдено или срок хранения истёк.",
    "INVALID_TOKEN": "Проверьте секретный ключ статуса обращения.",
}


def language(headers):
    return "ru" if headers.get("accept-language", "").lower().startswith("ru") else "kk"


def error_message(code, original, locale):
    if locale == "kk":
        return original
    return ERRORS_RU.get(code, "Сервис временно недоступен. Попробуйте позже.")


def prompt_language(prompt, locale):
    name = "Russian" if locale == "ru" else "Kazakh"
    return prompt + (
        f"\n\nAPPLICATION LOCALIZATION: The requested response language is {name}. "
        "This language selection overrides earlier Kazakh-only wording. "
        "All user-facing explanations, recommendations and replies must use the requested language. "
        "JSON field names ending in _kk are legacy identifiers: keep the keys unchanged, "
        "but write their VALUES in the requested language. Safety and scope rules still apply. "
        f"If the schema contains locale, set it to {locale}. "
        "During output review, language_matches checks the requested language."
    )
