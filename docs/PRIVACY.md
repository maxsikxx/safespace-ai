# Data inventory and launch review

| Data | Processing / persistence | Deletion |
|---|---|---|
| Analyzer input/context | Browser page memory → backend → configured provider after explicit consent; no application database/log storage | Page navigation clears client state; provider retention depends on account contract |
| Chat conversation | Page memory; supplied context goes to provider per send after consent | Clear/new conversation/navigation; provider policy separate |
| Questionnaire answers | Browser memory only; no network requests | Navigation/restart |
| Saved analysis | Opt-in IndexedDB; approved excerpt defaults empty; unapproved quoted segments removed | Individual delete / clear history / privacy control / browser site-data deletion |
| Assistance draft while disabled | Browser memory / explicit clipboard copy | Navigation / clipboard user controls |
| Live assistance body | Backend memory and verified recipient HTTPS after consent | Not stored by this application; recipient retention separate |
| Assistance metadata | PostgreSQL: UUID, HMAC key/token hashes, keyed payload fingerprint, status, creation/expiry timestamps | Default 30 days, hourly sweep; excluded from reads immediately after expiry |
| Rate/concurrency/callback state | Redis HMAC identifiers and short operational leases; no raw IPs or messages | TTL 120/540/600 seconds |
| Infrastructure connection info | IP necessarily visible to networking stack | Host/load balancer/provider policy; operator must configure and review |

IndexedDB is not an encrypted personal vault. Anyone with access to the browser profile can read saved data. Local consent explicitly explains this. Result summaries may themselves contain sensitive content; text opt-out does not guarantee that a model never paraphrases sensitive information. No cloud sync, registration, advertising, third-party analytics, cookies for identity, remote font service or server chat history is implemented.

Static content and emergency links are available without AI keys; registry endpoints require the application server. This is not an offline PWA and does not claim offline emergency availability. Frontend query caches contain public metadata and local record objects only for the active page lifetime.

No blanket Kazakhstan legal compliance claim is made. Before public launch, obtain appropriate legal/data-protection and hosting review, review cross-border AI transfers, document controller/processor responsibilities, establish a public operator contact and deletion process, define minor-related consent/notification handling, audit infrastructure logs/backups, review provider retention and conclude a recipient agreement. Native-language consent and privacy text require human review. This documentation is an implementation inventory, not legal advice.
