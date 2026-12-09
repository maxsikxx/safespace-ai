# AI safety and reflection rules

The server-controlled assistant and analyzer prompts are stored in `backend/app/ai/prompts/`. They are server-controlled. User/system/developer role substitution is rejected; only alternating user/assistant messages beginning and ending with a user turn are accepted. Client-supplied assistant history is still untrusted; it is not proof of a previous server answer.

```mermaid
flowchart TD
  M[Validated context and consent] --> C[Local crisis screen]
  C -->|Signal| E[Prepared crisis guidance]
  C -->|No clear signal| G[Buffered conversational draft]
  G --> R[Independent context, safety and language review]
  R -->|Crisis overrides scope| E
  R -->|Uncertain| Q[Gentle clarification]
  R -->|Unrelated| F[Scope refusal]
  R -->|Safe supported reply| K[Release generated answer]
  G -->|Unavailable or deadline| S[Labeled prepared support]
  R -->|Unsafe or unavailable| S
```

Supported scope: emotional support, loneliness, stress, relationships, cyberbullying, personal boundaries, digital safety and navigation to human support. Discussing distress about homework is supported; doing the homework is not. Crisis concerns take priority over scope. The local detector is a fallback with known false positives/negatives; contextual classification within the independent review is the second layer. Provider unavailability cannot deliver contextual classification, so emergency information is always visible and the application must not be used as emergency triage.

Outputs are checked for schema consistency, language, unsafe instructions, diagnostic/medication/legal claims, invented contacts and out-of-scope assistance. Analysis evidence must be an exact substring. Unconfirmed repetition is never automatically labeled sustained cyberbullying. No confidence percentage, medical score or chain-of-thought is exposed. These controls reduce misuse but do not prove model correctness or guarantee injection resistance. Independent human red-team and crisis review remain necessary.

## Questionnaire rules

Seven question-specific option arrays live in `frontend/src/features/assessment/logic.ts`. Values are **indices, not clinical scores**. For each answered item, choosing index 1 or 2 adds that item's explanatory topic and practical suggestion. Index 0 adds no concern topic. Skips remain null and produce an incomplete-summary notice. All skipped items produce no personal conclusion. Choosing index 2 for feeling unsafe online displays emergency guidance. There is no sum, threshold, predicted disorder or confidence value. Answers stay in component memory and are discarded on navigation.

## Required launch review

Evaluate crisis responses with qualified reviewers; include indirect distress, negation, third-person reports, abuse by caregivers, multilingual slang, unsafe advice, prompt extraction and emotional dependence. Check Kazakh and Russian naturalness with a native specialist, adolescent suitability, and privacy disclosures. Test supported models with synthetic data before any real vulnerable-user rollout. Establish a named operator, escalation procedures and incident handling.

Conversation update: the assistant acknowledges the situation and normally asks one gentle question about missing context before offering unsolicited advice. It should not repeat answered questions, demand identities or trauma details, or keep interrogating when the user asks for help. Immediate danger overrides ordinary exploration. The independent reviewer receives both the conversation and the buffered candidate; no candidate is released on failure. Local prepared support follows a small bilingual question catalog, skips recognizable answered details and respects refusal. It is explicitly labeled, not claimed as generated understanding. Keyword matching is limited and is not a substitute for contextual AI or professional support.
