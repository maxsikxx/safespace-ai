# Architecture

```mermaid
flowchart LR
  U[Browser React / kk-KZ] --> N[Nginx same origin]
  N -->|/api/v1| F[FastAPI]
  F --> G[Validation and consent]
  G --> A[AI adapters]
  A --> O[OpenAI / compatible]
  A --> M[Gemini]
  F --> R[Redis rate windows / concurrency leases]
  F -->|Optional assistance metadata| P[(PostgreSQL)]
  F -->|Allowlisted signed HTTPS| W[Verified recipient]
  U -->|Manual save / opt-in autosave| I[(IndexedDB)]
  I --> H[History and local statistics]
```

Nginx serves the compiled SPA and forwards API requests to one non-root Uvicorn worker. All provider credentials stay server-side. Query caches hold public metadata; no persistent chat store exists. Cancellation aborts browser requests, but an already dispatched provider call may finish and incur cost; output is not saved. Native plain-text React rendering avoids arbitrary AI HTML and Markdown link execution.

```mermaid
flowchart TD
  Input[Untrusted text / context / repetition] --> V[Schema, length, consent, rate limits]
  V --> P[Trusted prompt + JSON data]
  P --> API[Structured provider completion]
  API --> S[Pydantic schema and risk consistency]
  S --> E[Remove non-substring evidence]
  E --> C[Conservative repetition normalization]
  C --> L[Language and independent safety review]
  L --> View[Localized result]
  View --> Save{Explicit local consent?}
  Save -->|Yes| DB[IndexedDB v2]
  Save -->|No| Memory[Page memory only]
  DB --> Filter[Search / filter / sort]
  DB --> Stats[Counts grouped by Kazakhstan date]
  DB --> Delete[Delete record / clear all]
  Delete --> Refresh[Invalidate history query and statistics]
```

Local schema: database `safespace-local`, version 2, stores `analyses` (primary key `id`) and `settings`. The version-2 upgrade preserves existing analyses and adds opt-in autosave and one-time demo initialization settings. Each record carries schema_version 1 and result schema_version 1.0; upgrades run through IndexedDB's version transaction. Unknown/corrupted records are counted and excluded rather than guessed; clear-all can remove them. Future versions must add explicit migrations. Search covers approved excerpt and summary, never hidden original input.

```mermaid
flowchart LR
  Internet --> TLS[Host TLS reverse proxy]
  TLS -->|loopback 8080| N[Frontend Nginx uid101]
  subgraph Docker internal network
    N --> F[Backend uid10001]
    F --> R[Redis]
    F -.optional.-> P[PostgreSQL volume]
    J[One-shot migration job] --> P
  end
  F -->|egress network| AI[AI / recipient HTTPS]
```

Only frontend port 8080 is published, loopback by default. Internal subnet is 172.30.0.0/24; Nginx is .10, backend .20. Backend accepts X-Real-IP only from .10 and Uvicorn does not trust forwarding headers. An additional host proxy can collapse IP identities; configure a narrowly trusted real-IP chain before multi-user deployment. Never trust arbitrary client-provided headers. Redis stores HMAC minute identifiers for 120 seconds, callback nonces for 600 seconds, and global AI leases for at most 540 seconds.

No message queue is required: assistance is synchronously sent once with recipient idempotency. Metadata is committed before delivery. Process failure leaves pending status, which requires signed recipient reconciliation; no fabricated delivery/acceptance. Hourly retention removes expired metadata, with deletion also occurring during new submissions.

## Railway topology

The root Dockerfile combines the compiled SPA and FastAPI into one non-root web service. Railway terminates HTTPS and supplies the public origin; Redis is a separate private service. The app serves SPA deep links, refuses unknown API routes, and adds CSP/security headers. This avoids cross-origin frontend/API configuration. See RAILWAY.md for deployment settings.

A result gets one stable ID at completion; retry writes replace that record rather than duplicate it. Auto-save checks persisted consent in the write transaction so clearing history or revoking consent in another tab can prevent an in-flight result from being stored. Six editorial demo examples have `source: demo`; old records without this optional field count as personal analyses. Empty first-use initialization is transactional/idempotent, and clearing data sets a marker preventing silent reseeding. Full clear disables autosave. BroadcastChannel carries only a change signal and invalidates shared query caches; focus also refreshes them. No history API or server history database is introduced.
