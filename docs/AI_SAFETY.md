# AI safety and reflection rules

The exact user-specified assistant and analyzer prompts are stored in `backend/app/ai/prompts/`. They are server-controlled. User/system/developer role substitution is rejected; only alternating user/assistant messages beginning and ending with a user turn are accepted. Client-supplied assistant history is still untrusted; it is not proof of a previous server answer.

```mermaid
flowchart TD
  M[Message and conversation limits] --> C[Local high-recall crisis screen]
  C -->|Signal| E[Static guidance in selected language]
  C -->|No clear signal| A{AI configured?}
  A -->|No| D[Honest unavailable error + visible help links]
  A -->|Yes| R[Contextual structured classifier]
  R -->|Crisis overrides scope| E
  R -->|Uncertain| Q[Gentle clarification]
  R -->|Unrelated| F[Static scope refusal]
  R -->|Supported| G[Buffered conversational generation]
  G --> V[Schema, basic text checks, independent safety review]
  V -->|Pass| K[Response in selected language]
  V -->|Fail| X[Localized safe error]
```

Supported scope: emotional support, loneliness, stress, relationships, cyberbullying, personal boundaries, digital safety and navigation to human support. Discussing distress about homework is supported; doing the homework is not. Crisis concerns take priority over scope. The local detector is a fallback with known false positives/negatives; the contextual classifier is the second layer. Provider unavailability cannot deliver contextual classification, so emergency information is always visible and the application must not be used as emergency triage.

Outputs are checked for schema consistency, language, unsafe instructions, diagnostic/medication/legal claims, invented contacts and out-of-scope assistance. Analysis evidence must be an exact substring. Unconfirmed repetition is never automatically labeled sustained cyberbullying. No confidence percentage, medical score or chain-of-thought is exposed. These controls reduce misuse but do not prove model correctness or guarantee injection resistance. Independent human red-team and crisis review remain necessary.

## Questionnaire rules

Seven question-specific option arrays live in `frontend/src/features/assessment/logic.ts`. Values are **indices, not clinical scores**. For each answered item, choosing index 1 or 2 adds that item's explanatory topic and practical suggestion. Index 0 adds no concern topic. Skips remain null and produce an incomplete-summary notice. All skipped items produce no personal conclusion. Choosing index 2 for feeling unsafe online displays emergency guidance. There is no sum, threshold, predicted disorder or confidence value. Answers stay in component memory and are discarded on navigation.

## Required launch review

Evaluate crisis responses with qualified reviewers; include indirect distress, negation, third-person reports, abuse by caregivers, multilingual slang, unsafe advice, prompt extraction and emotional dependence. Check Kazakh and Russian naturalness with a native specialist, adolescent suitability, and privacy disclosures. Test supported models with synthetic data before any real vulnerable-user rollout. Establish a named operator, escalation procedures and incident handling.

Latency update: generation may start concurrently with contextual routing, but stays buffered. A crisis, uncertain or out-of-scope route cancels and discards the candidate. An in-scope candidate must still pass independent safety and requested-language review. Timeouts never release an unreviewed candidate.
