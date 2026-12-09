# AI integration

Adapters implement `Provider.structured`, `classify` and `converse`; all paths return Pydantic-validated objects. HTTPX buffers a capped response, follows no redirects, ignores environment proxy settings, and applies per-attempt timeouts. Missing config produces `AI_NOT_CONFIGURED`. The production wrapper disables retries against the same endpoint and uses bounded failover plus cooldown; direct adapter retries remain available to isolated callers. Invalid/truncated/refused JSON fails closed. No raw provider error body is returned or logged.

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
| AI_MAX_RETRIES | Direct adapter default 2; production failover wrapper uses 0 |
| AI_FAILOVER_ATTEMPT_SECONDS | 1.8 for chat; whole chat AI budget remains 3.8 seconds |
| AI_MAX_INPUT_CHARS | 5000, server-public configuration; maximum 10000 |
| AI_MAX_CHAT_MESSAGES | 24 per API request; browser sends a bounded window, with no conversation-length lock |
| AI_MAX_OUTPUT_TOKENS | 1800 |
| AI_CONCURRENCY | 8; Redis leases coordinate replicas, local semaphore caps each process |
| RATE_AI_PER_MINUTE | 12 requests per HMAC client minute window |
| RATE_GENERAL_PER_MINUTE | 90 |
| RATE_LIMIT_SECRET | Development-only value; production requires random 32+ chars |
| MAX_BODY_BYTES | 131072 at application layer; Nginx also caps 128k |
| REDIS_URL | Blank for direct single-process dev; internal Redis in Compose |

Chat uses two sequential calls in the successful no-failover path: conversational generation and an independent combined context/safety/language review. This replaces three calls, reducing request count by one third; it is not a measured one-third reduction in token usage or a guarantee of extra daily quota. Local explicit crisis guidance requires no provider call. No unchecked partial answer is streamed. The backend budget is 3.8 seconds and browser wait is 4.9 seconds. Failover can add attempts within that budget; no reviewed result leads to labeled prepared support.

Generation and review receive at most 15 messages and 12,000 characters, preserving recent turns and a compact opening exchange when space permits. No AI summarization call or persistent conversation cache is introduced. The browser retains the full conversation in page memory and can continue after the previous 24-message threshold; old middle details can be omitted from model input and the UI explains that. Server-side per-request validation and anti-abuse rate limits remain. After RATE_LIMIT the browser offers labeled local support for 60 seconds without repeated API calls. A working endpoint hash is preferred for 60 seconds; no prompts or replies are retained in that preference.

Analysis still uses generation and independent review with its separate 165-second deadline. Cancellation does not guarantee that the provider stopped processing. External API quotas remain finite, especially on free tiers.

Before activating a model, use synthetic Kazakh/Russian/English fixtures to evaluate semantics, mixed-language handling, repetition, indirect crises, topic boundary ambiguity, prompt injection and false positives. Mocked contract tests verify request format and failure handling, not a real model's quality. A real Gemini key was supplied for the follow-up deployment. Synthetic smoke requests were performed; see TEST_REPORT.md.

`AI_GEMINI_THINKING_LEVEL` is optional (empty by default). On the configured Gemini 3.5 Flash deployment it is `minimal` for latency. Chat output is capped at 320 tokens; review output at 256. Choose compatible low-latency, low-reasoning models; truncated JSON fails closed. `locale` accepts `kk` (default) or `ru`. The output reviewer must confirm the requested language.
