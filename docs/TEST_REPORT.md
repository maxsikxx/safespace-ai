# Verification report — 2026-12-08

Tests use synthetic, non-personal fixtures. A Gemini key was supplied for the follow-up deployment; no receiving organization is configured. Mock providers exist only in backend tests; production does not synthesize AI results.

| Check | Observed result |
|---|---|
| Frontend TypeScript + production Vite build | Passed |
| ESLint | Passed |
| Vitest + React Testing Library | 21 passed |
| Ruff check and format check | Passed |
| Pytest | 71 passed |
| Playwright Chromium | 20 distinct scenarios passed across the full run and targeted reruns after the checkbox fix |
| npm audit, all dependencies | 0 known vulnerabilities |
| npm audit, production dependencies | 0 known vulnerabilities |
| pip-audit | 0 known vulnerabilities after updating the local pip tool |
| Real provider smoke | Gemini synthetic chat: Kazakh generated response in 4.17s; initial Russian request hit the 4.2s deadline, correctly returned AI_TIMEOUT |
| Real receiving organization delivery | Not run: no receiving organization configured |
| Public HTTPS/domain deployment | SUCCESS on Railway; public readiness 200, 12 routes rendered at 390/1440px |

## Coverage

Backend: length and consent validation, unsupported roles, body/origin/content-type rejection, AI/assistance-disabled states, health/config secret protection, request IDs, rate limits, local crisis priority even while AI is disabled, contextual uncertainty and scope routing, trusted prompts with untrusted data, hallucinated evidence removal, repetition normalization, risk consistency, provider wire contracts for OpenAI and Gemini, timeouts/authentication/malformed JSON/transient retry handling, buffered output review, non-Kazakh/contact rejection, metadata-only assistance persistence, signed delivery, idempotency, token authorization, callback signature/replay, SSRF rejection and production docs isolation.

Frontend: exact homepage content and navigation, disabled AI, form consent/input validation, network failure preserving text, result/risk display, chat send/response/clear with dialog, questionnaire skipping, deterministic non-clinical topic mapping, IndexedDB save/delete/corruption handling, Kazakhstan-date grouping and statistic recalculation.

Browser scenarios: four analysis categories, result save/open/delete and empty statistics; in-scope conversation, unrelated programming refusal and crisis priority; questionnaire completion; disabled assistance copying with no POST transmission; searchable expandable resources; verified directory; privacy deletion; recoverable failure and cancellation; all 11 implemented routes plus localized 404 at 360/390/768/1024/1440px; mobile dialog navigation, keyboard skip link and focus restoration. There were no unhandled page errors or horizontal overflow in the final route sweep. Browser tests exercise API orchestration with deterministic fixtures, not real-model semantic quality.

## Visual review

Desktop and 390px full-page screenshots were generated for every route. Reviewed layout hierarchy, Kazakh glyphs, labels, forms, menu, emergency contacts, mobile stacking, empty states and privacy controls. Source screenshots are in local ignored `frontend/test-results/`; a review contact sheet is in ignored `artifacts/`. Test artifacts are not included in the source ZIP. This is not a full screen-reader or WCAG certification audit.

## Failures found and fixed

* Initial Vitest dependency tree contained known vulnerabilities. Updated Vitest and dependency resolution; final npm audit is clear.
* Initial Docker npm-ci run exposed a lockfile/peer-resolution mismatch. Regenerated a consistent lock; subsequent container frontend build passed.
* React unit test initially checked visibility before Motion completed. Replaced immediate visibility assertion with a wait.
* Added test code initially used an unsupported RTL query option; corrected and reran TypeScript/build.
* Early E2E runs against the live Vite development server timed out under workstation load. Browser QA now targets the built frontend through Vite preview; full flows pass.
* Initial navigation focus moved past the skip link and caused unwanted scroll. Focus now moves only on client route changes with preventScroll; final keyboard test passes.
* Chromium's locale data produced a generic month marker; explicit Kazakh month names now use Kazakhstan-zoned date parts.
* Visual review found an overly narrow mobile privacy strip. Its mobile layout now uses a deliberate two-column grid.

## Non-failing tool warnings and limits

Vite reports an initial bundle above its 500 kB advisory (about 183 kB gzip), and removes two misplaced PURE comments in Zod dependency code. Features/charts are route-split; further bundle tuning is optional. Starlette's test client warns that HTTPX usage is deprecated in favor of HTTPX2; the mandatory HTTPX integration and tests currently pass. Host Node 22.12 is older than a lint transitive package's recommendation; lint passed, and Node 22.22+ is documented for new installations. Full model red-team evaluation, native Kazakh specialist review, external recipient TLS validation, live disaster recovery, load testing, infrastructure vulnerability scanning, legal/hosting review and public TLS issuance are not claimed.

## Final container verification

* Final frontend and backend Docker images built successfully. Both the default Compose file and production overlay pass `docker compose config --quiet`.
* `docker compose up -d --wait --wait-timeout 180` completed successfully. Frontend, backend and Redis are healthy; the optional PostgreSQL service was also started and is healthy. The only published application port is `127.0.0.1:8080`.
* Actual PostgreSQL 17 migration completed using `docker compose --profile assistance run --rm migrate`. SQL inspection confirms Alembic revision `0001` and the `assistance_requests` table.
* `scripts/verify_deployment.py` passed against the running Nginx deployment: 12 SPA routes, 7 API reads, response/security headers, secret-free configuration and the expected `503 AI_NOT_CONFIGURED` response.
* Chromium visited all 12 routes on `http://localhost:8080`, rendered their main headings and observed no unhandled page or console errors. Final desktop and mobile screenshots were inspected.
* `scripts/verify_production.py` passed inside the final backend image using real Docker Redis: production application readiness, hidden API documentation, unprivileged UID 10001 and rejection of insecure production settings. This is a local production-mode configuration check, not public HTTPS deployment or a live AI test.

To repeat the container checks from the project root in PowerShell:

```powershell
python scripts/verify_deployment.py
Get-Content -Raw scripts/verify_production.py | docker run --rm -i --network safespace-ai_internal --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges --entrypoint python safespace-ai-backend -
```

The deployment smoke expects the default disabled AI configuration. The production-mode check uses isolated settings and makes no external provider or recipient calls. The source ZIP excludes real environment files, credentials, database contents, dependency installations, screenshots and build/test caches.

## Bilingual and latency follow-up

Added backend checks for concurrent routing/generation, cancellation on deadline, Russian crisis fallback, requested-language review rejection and SPA/API isolation. Added browser scenarios for all routes in Russian, persistent selection, search in translated educational content, keeping a draft when switching language, Russian request locale and aborting an unanswered request within the five-second UI budget.

The first simultaneous local build/test run exhausted workstation memory; stopped the old local Docker containers and reran successfully. The new SPA fallback test initially exposed a leading-slash route issue; fixed normalization and confirmed unknown API/assets stay 404. Legacy routing mocks were updated to implement the new concurrent generation contract. Final local results: 48 backend tests, 13 frontend tests, 12 browser scenarios; TypeScript, ESLint, Ruff and production frontend build pass.

## Public Railway verification

URL: https://safespace-web-production-3c3327fc.up.railway.app

Railway built the root Dockerfile and reported SUCCESS. Public `/api/v1/health/ready` returns ready with AI configured. Chromium visited all 12 routes in Russian at 390px and 1440px: no horizontal overflow, untranslated Kazakh text in main content or page errors. Desktop/mobile screenshots were inspected. `/api/docs`, unknown API routes and missing assets return 404. Redis is healthy and private. GitHub Actions passed for the initial feature commit.

Live AI smoke did not establish successful hosted generation: the first request hit the server deadline, then the provider rejected requests. A direct, secret-redacted diagnostic confirmed Gemini HTTP 429 RESOURCE_EXHAUSTED: 20 free-tier requests per day for the provider-routed model. Added distinct AI_QUOTA handling and reran all 10 provider tests successfully. Local Gemini generated one Kazakh reply in 4.17s earlier, but this is not a claim that every hosted request succeeds within five seconds. Browser waiting is bounded independently at 4.9s; external network timing and provider availability vary. An alternative Flash Lite model did not meet the deadline and was not enabled in production.

## Automatic failover follow-up

The newer implementation adds bounded backup attempts, temporary per-endpoint cooldown in memory and Redis, separate credentials for alternate providers, and clearly labeled prepared chat support when no reviewed generated reply is available. Gemini Flash Lite is now a bounded backup; successful live backup generation is not established. Cross-provider credentials are configurable but no second provider key has been supplied.

Final local validation: 61 backend tests, 13 frontend unit tests, 15 Chromium scenarios; Ruff check/format, ESLint, TypeScript and production build pass. New tests cover quota/auth/transient failure switching, skipping cooling endpoints across requests and replicas, cancelling a slow provider, preserving caller cancellation, not retrying safety rejection, keeping credentials separate and hidden, and identical bilingual server/browser fallback catalogs. Browser tests verify prepared support on quota and network loss, crisis information offline, subsequent message availability, explicit cancellation, and the bounded unanswered-request path. Analysis retains a separate longer per-attempt budget for generation and review. Source scan confirms actual local credentials are absent from tracked/new source; `.env` remains ignored.

Public verification of commit `f16f0a0`: GitHub Actions completed successfully and Railway's GitHub deployment status reported success. Public readiness is 200 and configuration advertises the new fallback capability. Real Chromium requests at the public URL returned HTTP 200 with `static_fallback`: Russian support appeared in 2.234 seconds; Kazakh support in 0.357 seconds. Both were explicitly labeled as prepared support, without alerts, page errors or horizontal overflow at 390px; the input remained enabled. These measurements demonstrate the fallback path, not successful generated AI responses or a universal latency guarantee. The actual primary quota and backup availability remain provider constraints.

## Expanded backup pool — 2026-12-09

The Gemini model listing returned the five configured backup identifiers. A minimal structured-output probe succeeded for Gemini 3.1 Flash-Lite in 1.06 seconds; the other four probes returned a timeout or temporary unavailability. This establishes one successful synthetic provider response, not end-to-end chat latency or independent quotas for every model. Added model-specific thinking settings and priority for explicitly configured independent providers. The per-request chat deadline remains unchanged; it can expire before every configured backup is tried.

All 64 backend tests and Ruff checks pass, including a chain of exhausted endpoints reaching the fifth backup, circuit reuse on the next request, model-specific request settings, and configuration capacity/rejection. The frontend was unchanged. OpenAI was not activated or called: the user explicitly selected free access only. Its supplied credential was not saved to project files or hosting.

Deployment `8a4818f`: GitHub Actions and Railway commit status both succeeded. Public configuration confirms 5 configured backups and readiness is healthy. A real public Russian chat request returned HTTP 200 with labeled `static_fallback` in 2.968 seconds. This is a successful fallback check, not proof that all configured models can currently generate within the deadline.

## Conversation and quota-efficiency follow-up — 2026-12-09

The assistant prompt now asks for a brief specific acknowledgment and one missing-context question for ordinary distress, without repeating answered details or delaying direct requests for help. Safety, respect for refusal, privacy and urgent guidance take priority. Normal successful chat uses two provider calls instead of three: a draft followed by an independent combined scope/crisis/safety/language review. This is a one-third reduction in normal-path request count, not a measured token/cost reduction or a guarantee of unlimited provider quota. A successful endpoint is preferred for 60 seconds using only a hash.

The browser no longer locks conversations after 24 messages. It sends a bounded alternating context window of up to 15 messages/12,000 characters, preserving a compact opening and recent turns when possible; the service bounds provider input again. The full conversation stays in page memory. Middle details can be lost and the interface explains this. RATE_LIMIT still protects the server; the browser continues explicitly labeled local support for 60 seconds without retrying the API. Local support uses a bilingual question catalog, avoids recognizable answered/previously asked questions, supports declining details and direct advice requests, and prioritizes explicit crisis signals. This limited scripted mode is never labeled as generated AI.

Validation: 71 backend tests, 18 frontend unit tests, 17 Playwright scenarios pass, plus Ruff, ESLint, TypeScript and production build. Tests exercise independent review and indirect crisis routing, the exact two-call successful path, context preservation/bounds, 16 consecutive browser turns past the old lock, provider preference recovery, local bilingual progression, direct help/refusal, and local cooldown without repeated network calls. Existing locale, mobile, cancellation and safety checks still pass.

A synthetic real Gemini 3.1 Flash-Lite conversation returned a generated reply through independent review in 2.5 seconds with a 1.8-second per-attempt budget. This local probe used the existing Gemini key and no OpenAI calls. It does not establish guaranteed public latency or model quality beyond that synthetic input.

Public deployment `527fe99`: GitHub Actions and Railway both reported success. Public config confirms the two-call path and bounded context. A real Chromium conversation at 390px returned HTTP 200 `generated` twice: 1.938 seconds and 3.797 seconds. The first reply asked whether classmates or others were involved; after the synthetic user supplied two classmates, two weeks and name-calling, the second acknowledged those details and asked about the experience/impact instead of immediately giving a checklist. It still combined two related information needs in one question, so strict one-question behavior is a prompt target rather than a hard semantic guarantee. No browser alerts, page errors or horizontal overflow occurred, and the composer remained available. Screenshots and synthetic replies are kept in ignored local artifacts. This verifies two actual generated turns, not an unlimited quota or universal five-second guarantee.

## History and statistics audit — 2026-12-09

The principal empty-history issue was the previously required separate post-result save consent/action, not a server database failure. Chat/questionnaire interactions and unsuccessful analyses never counted as saved analyses. Added explicit one-time opt-in autosave before analysis, a result-level saved/unsaved/error status, stable per-result IDs, storage-retry handling, and request guards. IndexedDB upgrades from v1 to v2 without clearing existing records and stores the opt-in setting. Cross-tab invalidation and focus refresh keep history, recent cards and statistics consistent. Full clearing revokes autosave and suppresses automatic demo reseeding.

Six clearly labeled editorial demonstration records initialize an empty browser once. These are not generated AI findings or user activity. Source filters and separate personal/demo counts distinguish them. Existing personal records are not replaced or silently supplemented. Repeated example imports are idempotent; removing examples preserves personal records. Demo text follows the selected locale; saved personal output retains its original language.

Initial browser testing found delayed visual checkbox feedback while an IndexedDB write was pending. Fixed immediate display of the pending choice, retaining rollback/error behavior on failure. The main 6→7→8 record flow, reload, cross-tab invalidation, filtering, single deletion, demo-only removal and privacy clearing passed. Unit tests verify v1 migration, old records, empty initialization, no reseeding after deletion, source counts, consent-gated writes, duplicate prevention and corruption handling. Backend regression tests: 71 passed; frontend unit tests: 21 passed; production dependency audit reported zero vulnerabilities. Final browser/deployment evidence is recorded below after verification.

Railway runtime review found no ERROR/Traceback/Exception/CRITICAL markers in the 51 returned deployment log entries. Last-hour memory samples were approximately 0.069–0.073 GB. This is a bounded log/metrics inspection, not a complete historical or load audit. The detailed first-person Russian delivery document is PROJECT_EXPLANATION_RU.md.

Final local history checks: the three targeted browser scenarios passed, including synthetic storage-quota failure followed by one successful manual save, the complete cross-tab count/deletion flow, and exclusion of unsaved/failed analyses. Combined with the other 17 passing browser scenarios, all 20 distinct scenarios passed across the full run and targeted reruns. Production build, TypeScript, ESLint and Prettier passed. The first-person guide has 23 sections and about 28,000 characters; source scans found no configured credentials or OpenAI project keys.

Public deployment `35235d0`: GitHub Actions and Railway succeeded. Chromium submitted an actual synthetic Russian analysis to the public API: HTTP 200, category safe, 2.941 seconds. Autosave produced exactly one personal record, another open tab changed from 6 demo records to 7 total/1 personal, and reload preserved it. The source filter showed 1 personal analysis, its result opened from the recent-record link, its original text was not stored, and deleting it returned statistics to 6 demo/0 personal. Home, history, statistics, analyzer and privacy rendered at 390px with no page errors, horizontal overflow or untranslated Kazakh glyphs in Russian content. Desktop and mobile screenshots were reviewed; a cramped mobile KPI breakdown was corrected with a separate second row. Checks used an isolated browser profile and synthetic text, without reading or deleting the user's local data.
