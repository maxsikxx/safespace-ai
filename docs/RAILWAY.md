# Railway deployment

The root `Dockerfile` builds React and serves it with FastAPI in one unprivileged container. One public HTTPS service hosts both the SPA and `/api/v1`; Redis is reachable only through Railway's private network. The existing Docker Compose deployment remains available for local use.

Live site: https://safespace-web-production-3c3327fc.up.railway.app

Repository: https://github.com/maxsikxx/safespace-ai (private).

Railway project: https://railway.com/project/cbe2e733-4ec5-453f-95ce-214970c703ed

The site is public; the source repository remains private.

## Recreate the deployment

1. Create a Railway project and add its official Redis template. Keep the generated password. Do not create a Redis TCP proxy or public domain.
2. Add a service from the GitHub repository, branch `main`, repository root `/`. Railway detects the root `Dockerfile`.
3. Set the readiness path to `/api/v1/health/ready`, timeout 120 seconds. Disable service sleeping to avoid cold-start delays in chat. Set the public service port to `8080` and generate a Railway domain.
4. Set these service variables in Railway:

```dotenv
APP_ENV=production
PORT=8080
PUBLIC_APP_URL=https://YOUR-SERVICE.up.railway.app
ALLOWED_ORIGINS=https://YOUR-SERVICE.up.railway.app
REDIS_URL=${{Redis.REDIS_URL}}
RATE_LIMIT_SECRET=GENERATE_AT_LEAST_32_RANDOM_CHARACTERS
TRUST_RAILWAY_PROXY=true
AI_PROVIDER=gemini
AI_API_KEY=YOUR_REAL_KEY
AI_MODEL=YOUR_SUPPORTED_MODEL
AI_CHAT_MODEL=YOUR_LOW_LATENCY_MODEL
AI_GUARDRAIL_MODEL=YOUR_LOW_LATENCY_MODEL
AI_MAX_RETRIES=0
AI_CHAT_DEADLINE_SECONDS=4.5
AI_GEMINI_THINKING_LEVEL=minimal
ASSISTANCE_MODE=disabled
ASSISTANCE_VERIFIED=false
```

`AI_GEMINI_THINKING_LEVEL=minimal` is appropriate only for models supporting it, including the configured Gemini 3.5 Flash. Leave it empty with other providers or incompatible models. The output must support JSON Schema. Choose a faster compatible model if timeout frequency is high.

Do not put keys into GitHub, React variables or Docker build arguments. Enter them only in Railway service Variables. The local `.env` is neither committed nor copied into Docker. Railway's HTTPS edge provides `X-Real-IP`; trust is explicitly enabled only for this hosting topology. Do not expose the application through an additional public TCP proxy. Edge tracing is disabled so prompts are not captured by an automatically configured exporter.

5. Deploy and confirm readiness, Russian/Kazakh switching, a short synthetic chat message, and a deep link such as `/assessment`. Pushes to `main` rebuild the connected service.

The browser aborts a chat request at 4.9 seconds. The backend cancels AI work at 4.5 seconds, allowing a small network margin. Routing and generation run concurrently; a separate output review still runs before any generated answer is shown. On a deadline, the interface shows an honest timeout with a retry button. These limits do not guarantee a successful generated answer for every request, and a suspended browser can delay JavaScript timers. Analysis retains its separate, longer deadline.

## Languages

The header contains `ҚАЗ` and `РУС` buttons. The choice persists locally, sets the document language and is sent as `locale` in analysis/chat requests. UI, educational materials, help directory, form text and static support responses are translated. Existing user messages and saved AI results are kept in their original language. The API's legacy `*_kk` keys remain for compatibility; values follow the request locale. New analysis records retain their locale.

Russian translations live in `frontend/src/i18n/ru.json`; Kazakh remains the source catalog. The selected language is the only setting stored in localStorage; chat and questionnaire answers are not persisted there.

## Optional real assistance

Assistance remains a local draft until a verified organization is configured. Enabling delivery requires the documented webhook contract, PostgreSQL and migration from `docs/API.md` and `START_HERE.md`. It is not needed for chat or text analysis.

## References checked for this deployment

- [Railway Dockerfile support](https://docs.railway.com/builds/dockerfiles)
- [Railway private networking](https://docs.railway.com/networking/private-networking)
- [Railway edge headers](https://docs.railway.com/networking/public-networking/specs-and-limits)
- [Gemini thinking settings](https://aistudio.google.com/docs/thinking)

No legacy `railway.json` is required: the repository uses the root Dockerfile and service settings. For future infrastructure automation, use Railway's current Infrastructure as Code workflow instead of deprecated per-service Config as Code.

## Provider quota observed during final verification

The configured Gemini 3.5 Flash request was routed by Google to Gemini 3.6 Flash. Google returned HTTP 429 RESOURCE_EXHAUSTED for its free-tier daily request limit of 20. The site does not fabricate an AI answer in this state: it returns a localized AI_QUOTA error. Increase the applicable quota/enable an appropriate billing plan in Google AI Studio, wait for the provider reset, or configure another valid provider/model/key in Railway Variables. A new key in the same Google project may share the same quota. Do not paste a key in chat or commit it. Flash Lite probes did not complete within the latency budget, so the configured model was retained.

Quota dashboard provided by Google: https://ai.dev/rate-limit . Model availability and quota can differ by account and change over time. Successful public deployment is distinct from available provider quota.
