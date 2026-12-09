# API and recipient contract

All public endpoints are prefixed `/api/v1`. Success: `{success:true,data:...,request_id:"uuid"}`. Failure: `{success:false,error:{code:"...",message_kk:"...",message:"localized..."},request_id:"uuid"}`. Matching X-Request-ID and Cache-Control: no-store are returned. POST requires JSON; exact Origin matching when an Origin is present. No cookie-authenticated state is used; therefore no ambient-cookie CSRF token is needed. This does not replace abuse controls.

| Method / route | Behavior |
|---|---|
| GET /health/live | Process liveness |
| GET /health/ready | Redis and enabled assistance database/migration readiness; AI is optional |
| GET /config/public | AI enabled/provider name, input limits, assistance availability, locale; no secrets |
| GET /ai/status | Configuration present; does not claim provider reachability |
| POST /analysis | `{text,context?:"",repetition?:"unknown"\|"once"\|"repeated",locale?:"kk"\|"ru",consent:true}` |
| POST /chat | `{messages:[{role:"user"\|"assistant",content:"..."}],locale?:"kk"\|"ru",consent:true}` |
| GET /resources | Nine educational articles; Russian presentation catalog is bundled with the client |
| GET /help-centers | Verified resource registry |
| GET /assistance/status | Enabled state, recipient and privacy URL if live |
| POST /assistance/requests | Consented request, or 503 ASSISTANCE_DISABLED |
| POST /assistance/requests/status | `{token:"64 lowercase hex chars"}`; no sensitive URL parameters |
| POST /assistance/callback | Only mounted in live mode; signed recipient state update |

Validation errors never echo submitted values. Codes distinguish validation, rate limits, provider timeout/configuration/authentication/invalid output, disabled integrations, token authorization and delivery conflicts. OpenAPI schema is available directly at `/api/openapi.json` in development; interactive docs at `/api/docs`. Nginx only proxies `/api/v1`, keeping development docs out of the public frontend origin.

## Live assistance

Input:

```json
{"category":"cyberbullying","description":"Synthetic test description","requested_help":"Кеңес","consent":true,"idempotency_key":"32_or_more_random_url_safe_characters"}
```

Category: psychologist/social/cyberbullying/safety/other. Description 10–3000 chars; requested help 2–300. The client creates a random key per distinct payload. Same key and same payload return the same reference/token/status; different payload returns 409. No automatic network delivery retry is attempted. The status token is a 256-bit HMAC of the random key under a separate secret; only its keyed hash is stored. Anyone holding a token can read its status, but not the original description (which is not stored). Avoid exposing tokens in analytics, URLs or screenshots.

Recipient receives JSON containing `request_id`, category, description, requested_help and consent. Headers: `Content-Type: application/json`, `Idempotency-Key: request_id`, `X-Timestamp: epoch seconds`, `X-Nonce: random hex`, `X-Signature: hex HMAC-SHA256`. Signature input is the exact bytes `timestamp + "." + nonce + "." + raw_body`, signed with ASSISTANCE_WEBHOOK_SECRET. Recipient must verify signature, age and nonce and enforce idempotency on request_id before processing.

Successful receipt must be HTTP 200/201 and JSON `{"received":true,"request_id":"matching UUID"}`. Only this produces delivered. Any timeout, malformed/mismatching receipt or non-success produces failed, meaning **delivery not confirmed**, not proof of non-receipt. Recipient should retain idempotency records and reconcile unknown deliveries using signed callbacks or operator procedures.

Callback body: `{"request_id":"UUID","status":"accepted"}` or `closed`. Same HMAC header contract. Timestamp tolerance 300 seconds, Redis nonce TTL 600 seconds. Accepted may advance pending/delivered/failed; closed requires accepted. Duplicate nonce is 409. Invalid transitions return 409. Callback secrets are global to the configured recipient, not user supplied. Endpoint URLs are administrator-only, HTTPS, hostname allowlisted, and DNS addresses must all be global. Connection pins the resolved address while preserving Host and TLS SNI, preventing DNS rebinding; redirects are disabled.

```mermaid
flowchart TD
  Draft[Local draft] --> Enabled{Verified integration enabled?}
  Enabled -->|No| Copy[Copy only; no server submission]
  Enabled -->|Yes and explicit consent| Validate[Validate and rate limit]
  Validate --> Row[Commit minimal pending metadata]
  Row --> Send[Signed HTTPS, pinned public address]
  Send -->|Matching receipt| Delivered[Delivered]
  Send -->|Failure or unknown receipt| Failed[Delivery unconfirmed]
  Delivered --> Callback[Authoritative signed callback]
  Failed --> Callback
  Callback --> Accepted[Accepted]
  Accepted --> Closed[Closed]
  Row --> Token[Return unguessable status token]
```

Metadata expires after ASSISTANCE_RETENTION_DAYS (default 30), excluded from status reads after expiry and purged hourly. Backups and recipient data have separate retention. Secret rotation invalidates token/idempotency derivation; plan migration/expiry and coordinate webhook key changes with the recipient. This platform does not contact emergency services.

## Locale and chat latency

Send `Accept-Language: ru` for Russian errors (`error.message`); `message_kk` is retained for existing clients. Chat and analysis accept `locale: "kk" | "ru"`; generated string values follow this locale even though legacy keys still end in `_kk`. Chat and analysis results include locale. Existing saved results are not machine-translated on a language switch. Chat caps AI work at 3.8 seconds (or the smaller configured deadline); the active browser stops waiting at 4.9 seconds. AI availability failures trigger bounded failover. If no safe reviewed result is ready, chat returns HTTP 200 with `kind: "static_fallback"` and explicitly prepared support, or `static_crisis` for detected urgent signals. The browser also provides these same texts after a network failure. Validation, consent and cancellation remain separate. The API retains rate limiting; the browser handles RATE_LIMIT with labeled local support and a 60-second pause in API calls. Analysis keeps its longer deadline and returns an error if no verified result is available. See [failover configuration](FAILOVER.md).

The browser sends a context window of at most 15 messages and 12,000 characters; the conversation itself can continue past the former 24-message UI lock. The service bounds provider context again. Public config includes `chat_context_window: 15` and `chat_provider_calls_per_turn: 2` (normal successful path, excluding failover).
