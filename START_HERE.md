# SafeSpace AI — что добавить и как запустить

**Публичный сайт:** https://safespace-web-production-3c3327fc.up.railway.app

**Ключ на хостинге:** Railway → проект `safespace-ai` → сервис `safespace-web` → Variables → `AI_API_KEY`. Gemini уже настроен. При ошибке квоты проверьте лимиты Google AI Studio; во время проверки был достигнут бесплатный суточный лимит модели.

Проект находится в `D:\БАКЕ БОТ\safespace-ai`.
**Развёртывание на Railway и переключение языков:** см. `docs/RAILWAY.md`. На хостинге ключ меняется в сервисе `safespace-web` → Variables → `AI_API_KEY`, а не в локальном `.env`.

Главный файл настроек — **`.env` в корне этой папки**. Ключи в React-код добавлять не нужно.

## 1. Запуск на вашем компьютере

Откройте Docker Desktop и дождитесь запуска движка. Затем откройте PowerShell:

```powershell
Set-Location 'D:\БАКЕ БОТ\safespace-ai'
docker compose up -d --build
```

Откройте **http://localhost:8080**.

На этом компьютере `.env` уже подготовлен. После распаковки архива на другом компьютере сначала выполните `Copy-Item .env.example .env`, затем команду запуска. Не перезаписывайте существующий `.env`, если уже добавили свои ключи.

Без AI-ключа работают страницы, анкета, материалы безопасности, справочник, локальная история и статистика. Анализатор честно сообщает, что AI не подключён. История изначально пустая.

## 2. Подключить OpenAI

Создайте API-ключ в своём аккаунте на платформе OpenAI, проверьте доступность API и лимиты аккаунта. В `.env` замените:

```dotenv
AI_PROVIDER=openai
AI_API_KEY=ВСТАВЬТЕ_ВАШ_НАСТОЯЩИЙ_КЛЮЧ
AI_MODEL=ТОЧНЫЙ_ID_ДОСТУПНОЙ_ВАМ_МОДЕЛИ
AI_BASE_URL=
```

Здесь `AI_MODEL` — реальный идентификатор модели, поддерживающей структурированные ответы JSON Schema через Chat Completions. Надпись `ТОЧНЫЙ_ID_...` нужно заменить, а не оставлять буквально. Платформа не выбирает платную модель самостоятельно.

Для первого запуска оставьте эти строки пустыми — они унаследуют основную модель:

```dotenv
AI_ANALYSIS_MODEL=
AI_CHAT_MODEL=
AI_GUARDRAIL_MODEL=
```

Примените настройки:

```powershell
docker compose up -d --force-recreate backend
```

Обновите страницу браузера. Проверьте анализ на коротком вымышленном тексте, например «Бүгін өте әдемі көрініп тұрсың». Не используйте личные данные для проверки.

## 3. Вместо OpenAI — Google Gemini

В том же `.env` укажите:

```dotenv
AI_PROVIDER=gemini
AI_API_KEY=ВАШ_КЛЮЧ_GEMINI
AI_MODEL=ТОЧНЫЙ_ID_ДОСТУПНОЙ_GEMINI_МОДЕЛИ
AI_BASE_URL=
```

Нужна модель с поддержкой `generateContent` и `responseJsonSchema`. После изменения выполните ту же команду пересоздания backend. Одновременно используется один провайдер.

Для другого совместимого сервиса:

```dotenv
AI_PROVIDER=compatible
AI_API_KEY=ВАШ_КЛЮЧ
AI_MODEL=ВАША_МОДЕЛЬ
AI_BASE_URL=https://АДРЕС_ВАШЕГО_ПРОВАЙДЕРА/v1
```

Сервис должен поддерживать Chat Completions, `max_completion_tokens` и строгий `response_format.json_schema`. Совместимость с любым сервисом с похожим API не гарантируется.

## 4. Что не обязательно заполнять

Для анализа и чата **не нужны** PostgreSQL, почта, телефон, домен или организация-получатель.

Оставьте:

```dotenv
ASSISTANCE_MODE=disabled
ASSISTANCE_VERIFIED=false
```

В таком режиме пользователь может подготовить и скопировать обращение. Оно никому не отправляется. Нельзя включать `live` просто ради появления кнопки отправки: нужен настоящий получатель.

## 5. Если хотите отправлять обращения реальным специалистам

Понадобятся организация, согласованный HTTPS webhook, её правила обработки данных и подтверждение приёма обращений. Заполняются:

* `ASSISTANCE_ORGANIZATION` — настоящее название организации на казахском.
* `ASSISTANCE_PRIVACY_URL` — HTTPS-страница её политики обработки данных.
* `ASSISTANCE_WEBHOOK_URL` — реальный адрес принимающего API.
* `ASSISTANCE_ALLOWED_HOST` — только имя хоста этого адреса, без `https://` и пути.
* `ASSISTANCE_WEBHOOK_SECRET` — согласованный с организацией секрет для подписей, минимум 32 случайных символа.
* `ASSISTANCE_TOKEN_SECRET` — другой случайный секрет, минимум 32 символа.
* `POSTGRES_PASSWORD` — сильный пароль базы; для production минимум 24 символа.
* `DATABASE_URL` — `postgresql+psycopg://safespace:ПАРОЛЬ@postgres:5432/safespace`.
* `ASSISTANCE_VERIFIED=true` — только после реальной проверки организации и интеграции.

Сначала оставьте режим disabled и создайте таблицы:

```powershell
docker compose --profile assistance up -d postgres
docker compose --profile assistance run --rm migrate
```

Затем установите `ASSISTANCE_MODE=live` и пересоздайте backend. У получателя должен быть реализован контракт из `docs/API.md`; обычная ссылка на сайт, email или Telegram не заменяет webhook. В комплекте нет подключённой организации.

## 6. Публикация на сервере

Для доступа через интернет нужны ваш сервер, домен и TLS-сертификат. В `.env`:

```dotenv
APP_ENV=production
PUBLIC_APP_URL=https://ВАШ_ДОМЕН
ALLOWED_ORIGINS=https://ВАШ_ДОМЕН
RATE_LIMIT_SECRET=ВАШ_СЛУЧАЙНЫЙ_СЕКРЕТ_МИНИМУМ_32_СИМВОЛА
```

Настройте внешний HTTPS reverse proxy на `127.0.0.1:8080` и запустите:

```powershell
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Подробные команды для сертификата, доверенного прокси, резервных копий и миграций находятся в **`docs/DEPLOYMENT.md`**. Не открывайте наружу PostgreSQL, Redis или backend. Для реальных посетителей сначала нужны проверка казахских текстов и кризисных ответов специалистами, подтверждение контактов, данных оператора и условий обработки персональных данных.

## 7. Где менять своё содержимое

| Что менять | Файл |
|---|---|
| Ключ, модель, домен, режим интеграции | `.env` |
| Главная страница и её тексты | `frontend/src/pages/Home.tsx` |
| Информация о платформе и политика конфиденциальности | `frontend/src/pages/Information.tsx` |
| Цвета, отступы, оформление | `frontend/src/styles/index.css` |
| Навигация | `frontend/src/layouts/Layout.tsx` |
| Логотип внутри интерфейса | `frontend/src/components/ui.tsx`, компонент Logo |
| Favicon и отдельные SVG логотипа | `frontend/public/` |
| Проверенные контакты помощи | `backend/app/resources/help_centers.json` |
| Обучающие материалы | `backend/app/resources/education.json` |
| Вопросы и правила саморефлексии | `frontend/src/features/assessment/logic.ts` |
| Системные инструкции AI | `backend/app/ai/prompts/` |

Меняйте контакты только после проверки официального источника. При изменении текстов и безопасности учитывайте, что интерфейс поддерживает казахский и русский; переводы находятся в `frontend/src/i18n/ru.json`. После изменения исходников выполните `docker compose up -d --build`. После изменения только ключа/модели достаточно пересоздать backend.

## 8. Полезные команды

```powershell
# Состояние контейнеров
docker compose ps

# Проверка готовности API
Invoke-RestMethod http://localhost:8080/api/v1/health/ready

# Последние технические события
docker compose logs --tail=50 backend

# Остановить, сохранив данные
docker compose down
```

Если порт 8080 занят, измените `PUBLIC_PORT`, `PUBLIC_APP_URL` и `ALLOWED_ORIGINS` согласованно. Если AI не отвечает, проверьте настоящий ключ, доступ к модели и её поддержку структурированных ответов. Ключ не отправляйте в чат, не помещайте в `frontend` и не добавляйте в Git. `.env` исключён из архива и репозитория.
