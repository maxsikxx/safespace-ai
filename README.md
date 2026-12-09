# SafeSpace AI

Kazakh/Russian digital safety and non-clinical emotional support application. React client, FastAPI API, real server-side AI adapters, optional assistance delivery, local browser history, and Docker packaging. The default installation works **without AI credentials or a receiving organization**. It does not fabricate AI answers or delivery confirmations.

**Инструкция на русском: [START_HERE.md](START_HERE.md)** — куда вставить API-ключ, как выбрать провайдера, запустить проект и изменить своё содержимое.

## Railway

Live site: https://safespace-web-production-3c3327fc.up.railway.app

Use the root Dockerfile for the combined web/API service and private Redis. Exact settings and key locations: [docs/RAILWAY.md](docs/RAILWAY.md). Chat waits at most 4.9 seconds in the active browser, then shows a retryable timeout if the provider is slow.

## Start locally with Docker

Prerequisites: Docker Engine/Desktop, Docker Compose 2.24.4 or newer, approximately 2 GB available RAM for builds, and network access to package/image registries. Commands are run from this directory.

```sh
cp .env.example .env
docker compose up -d --build
docker compose ps
```

PowerShell: use `Copy-Item .env.example .env` instead of `cp`. Open **http://localhost:8080**. The default binding is loopback. Set `PUBLIC_PORT` to change the port; update `PUBLIC_APP_URL` and `ALLOWED_ORIGINS` to match. PostgreSQL is optional and not started by the default command. AI and real assistance are disabled; no database password is required in this mode.

```sh
docker compose logs --tail=50 backend
docker compose down
```

Do not add `-v` to shutdown unless you intentionally want to destroy the database volume.

## Features

* `/analyze`: consent-based text analysis with context, repetition, cancellation, validated categories, risk labels, exact-substring evidence and optional local saving.
* `/assistant`: session-memory support chat, retry/cancel/copy/clear, contextual scope routing, buffered output checks and static crisis information.
* `/assessment`: seven optional reflection questions; deterministic topic suggestions with no clinical score; no network submission.
* `/assistance`: compose/copy locally while disabled; verified-organization webhook delivery with consent when enabled; unguessable status tokens.
* `/resources`, `/help-centers`: searchable educational articles and sourced Kazakhstan contacts.
* `/history`, `/statistics`: IndexedDB records saved manually or after explicit opt-in to autosave, source filters, search/sort/delete, live cross-tab counts and charts. Six labeled demo records initialize a fresh empty browser once; personal counts stay separate.
* `/privacy`, `/about`, localized 404: data controls and limitations.

Public interface supports Kazakh and Russian, with a persistent language switch and locale-aware AI replies. Dates use `Asia/Qyzylorda`. Noto Sans Cyrillic and Cyrillic Extended fonts are served locally. Original shield/conversation SVG assets are included. Keyboard controls, Radix dialogs, reduced motion, text risk labels and chart summaries are implemented; these are not a claim of accessibility certification.

## Repository

```text
frontend/       React + TypeScript + Vite, feature modules, UI, tests
backend/app/    FastAPI, schemas, providers, safety routing, assistance, resources
backend/tests/  API, adapter and delivery tests; isolated E2E provider
backend/migrations/  Alembic assistance metadata schema
infrastructure/nginx/  SPA hosting, API proxy, security headers
scripts/        packaging and verification helpers
docs/           architecture, APIs, integration, privacy and evidence
```

Frontend uses Tailwind CSS 4, React Router, Motion, Lucide, Recharts, TanStack Query, React Hook Form, Zod and IndexedDB. Backend uses Python 3.12, FastAPI, Pydantic, HTTPX, SQLAlchemy, Alembic and Redis. Exact installed versions are in `frontend/package-lock.json`, `backend/requirements.txt` and `backend/requirements-dev.txt`; see `docs/VERSIONS.md` for the delivery snapshot.

## Development and checks

Use Node 22.22+ and Python 3.12. Two terminals:

```sh
cd backend
python -m venv .venv
# Linux/macOS:
. .venv/bin/activate
# PowerShell alternative: .\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

```sh
cd frontend
npm ci
npm run dev
```

Development UI: http://127.0.0.1:5173. Vite proxies `/api` to port 8000. Root `.env` is passed by Compose; for direct backend execution, place an appropriate `.env` in `backend/` or export environment variables. Leave `REDIS_URL` empty for single-process development. Interactive API docs: http://127.0.0.1:8000/api/docs (disabled in production).

```sh
cd backend
python -m pytest -q
ruff check app tests migrations
ruff format --check app tests migrations
python -m pip_audit -r requirements.txt
cd ../frontend
npm run lint
npm test
npm run build
npx playwright install chromium
npm run build
npm run test:e2e
npm audit
```

E2E tests start their own backend and frontend on 8000/5173; stop any dev servers on those ports first. Only `backend/tests/e2e_server.py` supplies synthetic AI responses; it requires `E2E_TEST_MODE=1`, is excluded from the backend image, and is never imported by production. Playwright screenshots/traces contain synthetic fixtures only. Real-provider tests require opt-in and real credentials; see `docs/TEST_REPORT.md` for what was actually run.

## Enable AI

Edit `.env` using a real key and a model supported by your account with structured JSON output:

```dotenv
AI_PROVIDER=openai
AI_API_KEY=YOUR_REAL_API_KEY
AI_MODEL=YOUR_SUPPORTED_MODEL
```

Gemini:

```dotenv
AI_PROVIDER=gemini
AI_API_KEY=YOUR_REAL_GEMINI_KEY
AI_MODEL=YOUR_SUPPORTED_GEMINI_MODEL
```

OpenAI-compatible service:

```dotenv
AI_PROVIDER=compatible
AI_BASE_URL=https://your-trusted-provider.example/v1
AI_API_KEY=YOUR_REAL_API_KEY
AI_MODEL=YOUR_SUPPORTED_MODEL
```

The compatible provider must support Chat Completions, `max_completion_tokens` and strict `response_format.json_schema`. An arbitrary OpenAI-like API is not guaranteed compatible. The main model is configured explicitly; bounded backups are described in [failover configuration](docs/FAILOVER.md). Separate `AI_ANALYSIS_MODEL`, `AI_CHAT_MODEL`, `AI_GUARDRAIL_MODEL` values override the main model. No frontend source changes are needed.

```sh
docker compose up -d --force-recreate backend
```

Configuration status means credentials/model are present, not that a provider call has succeeded. AI calls can incur charges. Review provider retention and hosting before handling real data. See [AI integration](docs/AI_INTEGRATION.md) and [AI safety](docs/AI_SAFETY.md).

## Anonymous assistance

Default `ASSISTANCE_MODE=disabled`: preparation and clipboard only; no description transmission. A real recipient, explicit administrator verification, HTTPS allowlisted endpoint, two independent random secrets, PostgreSQL and Redis are required for live mode. Delivery requires a matching receipt. Status callbacks require a timestamped HMAC signature and replay protection. No real organization is connected in this delivery. The complete recipient contract and migration sequence are in [API](docs/API.md) and [deployment](docs/DEPLOYMENT.md).

## Production

1. Complete the human launch review below and choose a Kazakhstan-appropriate hosting/data-processing arrangement.
2. Install Docker/Compose on the host; copy this source and create `.env` with restricted filesystem permissions.
3. Set `APP_ENV=production`, exact HTTPS `PUBLIC_APP_URL`/`ALLOWED_ORIGINS`, and a random `RATE_LIMIT_SECRET` of at least 32 characters. Do not reuse the development value.
4. Configure real AI credentials and/or assistance only if contracts and validation are complete. Otherwise keep those features disabled.
5. Run `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build`.
6. Configure a host TLS reverse proxy with a real domain and trusted certificate to `127.0.0.1:8080`; publish only ports 80/443. A complete Nginx example and certificate commands are in [deployment](docs/DEPLOYMENT.md).
7. Verify readiness, HTTPS, CSP, POST origin checks, resource contacts, rate limits, provider behavior and incident response. Do not announce public readiness based only on container health.

The production overlay rejects missing/insecure rate secrets and non-HTTPS public configuration. The internal fixed subnet can be changed if it conflicts with your host, but then update trusted proxy address handling together. Backend/Redis/PostgreSQL ports are not exposed. Backend and frontend run as non-root users, with read-only roots and bounded memory. Nginx applies CSP, no-sniff, frame denial and a restrictive referrer policy. HTTPS is a host deployment step, not something configured for an unknown domain here.

## Privacy, operations and limitations

No registration, server chat/analyzer history, third-party analytics, remote fonts or advertising. Local history is opt-in and not encrypted against someone using the same browser. External providers and recipient organizations have their own retention practices. Application logs omit request bodies, messages, API tokens and raw IPs; review your host/load balancer logs too.

AI safety routing and output checks reduce risk but cannot guarantee correctness or prevent every bypass. Local crisis detection is a high-recall fallback, not comprehensive multilingual understanding. AI-disabled ambiguous crises rely on the always-visible human-help links. Copying a request does not deliver it. A webhook timeout may have reached the recipient without a receipt: the UI says delivery was not confirmed; automatic duplicate delivery is avoided. Recovery requires recipient reconciliation. Rate limiting is an operational baseline, not DDoS protection.

Public launch requires native Kazakh content review, specialist crisis-response evaluation, contact re-verification, operator identity/contact publication, data protection/hosting review, recipient agreements, provider evaluation, accessibility review, backups, monitoring and an incident owner. No clinical, legal, security or accessibility certification is claimed.

## Troubleshooting

* AI disabled: check provider, key and model on the backend, then recreate it. Do not put secrets in `VITE_*` variables.
* AI error: invalid credentials/model/schema support, rate limit, timeout or provider outage produce localized errors; no mock replacement is used.
* `503` readiness: check Redis and, only in live assistance mode, the migrated database. AI availability does not control readiness.
* `403` POST: exact origin mismatch; update `ALLOWED_ORIGINS`. Do not use wildcard origins.
* History missing: storage belongs to the current browser/origin; private browsing or deleting site data removes it.
* Clipboard blocked: use HTTPS or localhost and browser permission; select and copy the prepared text manually if needed.
* Port conflict: set `PUBLIC_PORT` and matching public origin values. Do not expose database ports to fix it.
* Slow builds on a low-memory workstation: run Docker builds, unit tests and browsers sequentially.

MIT project license; bundled Noto Sans is under its separate OFL license in `frontend/public/FONT-LICENSE.txt`.

Full Russian first-person project explanation and operating guide: [PROJECT_EXPLANATION_RU.md](PROJECT_EXPLANATION_RU.md).
