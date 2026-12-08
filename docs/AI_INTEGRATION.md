# AI integration

Adapters implement `Provider.structured`, `classify` and `converse`; all paths return Pydantic-validated objects. HTTPX buffers a capped response, follows no redirects, ignores environment proxy settings, and applies per-attempt timeouts. Missing config produces `AI_NOT_CONFIGURED`. 401/403 and invalid requests are not retried; 429, 5xx and timeouts use bounded backoff. Invalid/truncated/refused JSON fails closed. No raw provider error body is returned or logged.

OpenAI and compatible APIs use `POST /v1/chat/completions`, a server-defined system message, `response_format.type=json_schema`, strict schemas, and `max_completion_tokens`. Google uses `POST /v1beta/models/{model}:generateContent`, `x-goog-api-key`, `systemInstruction`, `responseMimeType=application/json` and `responseJsonSchema`. Thought parts are excluded. Provider URLs and model names are never accepted from client requests.

Documentation consulted on 2026-12-08:

* [OpenAI Chat API](https://developers.openai.com/api/reference/resources/chat)
* [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output)

Configuration reference:

| Variables | Default / behavior |
|---|---|
| AI_PROVIDER | disabled; supported enabled values: openai, gemini, compatible |
| AI_API_KEY / AI_MODEL | Both required to enable AI; never public |
| AI_BASE_URL | Optional trusted HTTPS base for OpenAI/compatible; required for compatible |
| AI_ANALYSIS_MODEL / AI_CHAT_MODEL / AI_GUARDRAIL_MODEL | Inherit AI_MODEL when blank |
| AI_TIMEOUT_SECONDS | 45 per provider attempt |
| AI_MAX_RETRIES | 2; maximum accepted 3 |
| AI_MAX_INPUT_CHARS | 5000, server-public configuration; maximum 10000 |
| AI_MAX_CHAT_MESSAGES | 24 including alternating user/assistant turns |
| AI_MAX_OUTPUT_TOKENS | 1800 |
| AI_CONCURRENCY | 8; Redis leases coordinate replicas, local semaphore caps each process |
| RATE_AI_PER_MINUTE | 12 requests per HMAC client minute window |
| RATE_GENERAL_PER_MINUTE | 90 |
| RATE_LIMIT_SECRET | Development-only value; production requires random 32+ chars |
| MAX_BODY_BYTES | 131072 at application layer; Nginx also caps 128k |
| REDIS_URL | Blank for direct single-process dev; internal Redis in Compose |

Chat performs classification, generation and safety review; analysis performs generation and safety review. These additional calls have latency and cost. The backend caps each complete analysis/chat pipeline at 165 seconds; the browser and Nginx cap waiting at 180 seconds. Do not interpret cancellation as a guarantee that the provider stopped processing. Supply sufficiently generous output limits for reasoning models; incomplete output is deliberately rejected.

Before activating a model, use synthetic Kazakh/Russian/English fixtures to evaluate semantics, mixed-language handling, repetition, indirect crises, topic boundary ambiguity, prompt injection and false positives. Mocked contract tests verify request format and failure handling, not a real model's quality. No real key/model was supplied for this delivery.
