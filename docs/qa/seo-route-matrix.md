# SEO, AEO and GEO route matrix (T09) — 13 December 2026, main `6a6da35`

**Method (VERIFIED):** `PUBLIC_SITE_ENV=production` Astro build (37 pages), every generated HTML file scanned for title, description, canonical, robots meta, h1 count, JSON-LD blocks and og:image. The standing assertions live in `tests/seo-output.test.mjs` (canonical, one h1, schema equals visible text, no Offer or price data, sitemap and robots policy, staging closed). The table below is a snapshot, not a new test.

| Route | Index | Title len | Desc len | Canonical ok | h1 | JSON-LD | og:image |
|---|---|---|---|---|---|---|---|
| / | yes | 53 | 133 | yes | 1 | 3 | yes |
| /404 | noindex | 34 | 29 | n/a | 1 | 0 | yes |
| /admin/ | noindex | 25 | 19 | n/a | 1 | 0 | yes |
| /cake-care/ | yes | 42 | 125 | yes | 1 | 1 | yes |
| /collections/ | yes | 31 | 140 | yes | 1 | 1 | yes |
| /collections/custom-theme/ | yes | 38 | 90 | yes | 1 | 1 | yes |
| /collections/floral/ | yes | 32 | 84 | yes | 1 | 1 | yes |
| /collections/vintage/ | yes | 33 | 85 | yes | 1 | 1 | yes |
| /enquiry-received/ | noindex | 36 | 52 | n/a | 1 | 0 | yes |
| /enquiry/ | yes | 27 | 153 | yes | 1 | 1 | yes |
| /faq/ | yes | 44 | 96 | yes | 1 | 2 | yes |
| /how-it-works/ | yes | 41 | 147 | yes | 1 | 1 | yes |
| /menu/ | yes | 36 | 143 | yes | 1 | 1 | yes |
| /privacy/ | noindex while draft (F03, `privacyApproved` in `src/data/flags.ts`) | 27 | 117 | n/a | 1 | 0 | yes |
| /saved/ | noindex | 36 | 90 | n/a | 1 | 0 | yes |
| /size-guide/ | yes | 38 | 131 | yes | 1 | 1 | yes |
| /story/ | yes | 55 | 93 | yes | 1 | 1 | yes |

DUPLICATES (indexable only): none

Titles run 25–55 characters and descriptions 84–153 (the three gallery pages are the shortest, 84–90). No duplicate title or description among indexable pages. `/404`, `/admin/`, `/enquiry-received/` and `/saved/` are noindex by design; the 404 returns a true 404 per `seo-output.test.mjs`.

## Crawler policy (confirmed 26 Nov 2026, `src/data/crawlers.ts`)
Search and AI-search retrieval allowed; training crawlers refused (GPTBot, ClaudeBot, Google-Extended, CCBot, Applebot-Extended, Bytespider, meta-externalagent, Amazonbot). **Distinction:** `Google-Extended` is a robots.txt token, not a separate crawler. It governs whether Google may use content for Gemini training and for grounding in some non-Search Gemini products; it does not affect Google Search indexing or ranking. Blocking it is consistent with the training refusal; the owner should know it may also limit Gemini grounding. `llms.txt` stays omitted (optional, no evidence of benefit). Provider documentation was not re-fetched this session (UNVERIFIED against current pages).

## Schema versus eligibility
JSON-LD (Bakery, Organization, WebSite, BreadcrumbList, FAQPage) is checked for parity with visible content only. Validity is not rich-result eligibility: Google restricts FAQ rich results and does not guarantee LocalBusiness features. No Offer, price, availability or checkout data is emitted; the home address and coordinates are not published.

## Not proven here
Public indexing, Search Console coverage, real social-card rendering and a current read of the crawler providers' documentation. Dependency: public launch and Search Console access, both gated.
