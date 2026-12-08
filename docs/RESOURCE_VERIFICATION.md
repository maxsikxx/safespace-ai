# Resource verification — 2026-12-08

Verification means the official web source was checked during development. It does **not** mean a call was made, response times were tested, or a partnership exists. Re-check before launch and on a recurring operator-owned schedule. No service availability guarantees are made.

| Entry | Scope | Official source | Published availability |
|---|---|---|---|
| 112 | Unified emergency assistance in Kazakhstan | https://www.gov.kz/situations/55/intro | Not separately asserted in registry |
| 103 | Emergency medical assistance | https://www.gov.kz/situations/55/intro | Not separately asserted in registry |
| 111 | Family, women and children's rights; advice and psychological support | https://www.gov.kz/situations/677/1457 | Source explicitly says 24 hours, Kazakh/Russian |

Registry: `backend/app/resources/help_centers.json`. Required fields include name, description, phone, official source, website, verification date and eligibility; optional hours remain null unless verified. API excludes records missing verification/source. No optional unverified organizations, professionals, addresses or contacts are published.

Educational references: [UNICEF cyberbullying guidance](https://www.unicef.org/stories/how-to-stop-cyberbullying), [CISA Secure Our World](https://www.cisa.gov/secure-our-world), and the government pages above. Articles are concise original Kazakh adaptations with practical checklists, not clinical protocols. The CISA page may restrict automated retrieval; password/2FA material needs operator source re-check before launch. Core government contacts were accessible and verified.

A helpline discovery tool returned US-only information unrelated to Kazakhstan. That result was excluded. 112 and 103 are identified as emergency services, not invented suicide-specific hotlines. No unverified suicide-specific service is claimed.
