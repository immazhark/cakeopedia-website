# Owner feedback evidence matrix (T06) — 12 December 2026

Basis: main `0bee399`. VERIFIED = a named test or script asserts it; INFERRED = read from source only; ACCEPTANCE = needs the owner's phone or Access login. Line numbers are at this commit.

| # | Requirement | Evidence | Label |
|---|---|---|---|
| 1 | Compact owner administration | Scoped `.admin` rules at the end of `src/styles/global.css`; `scripts/owner-layout-check.mjs` (no overflow, 44 px targets, fixed tabs never cover the last control, 360–1280 px, Firefox + WebKit; CI job `enquiry-engines`) | VERIFIED (synthetic data); owner phone ACCEPTANCE |
| 2 | "Customization needed" label | `tests/orders.test.ts:491` asserts `field('Customization needed', dn)` and no "Agreed design"; `owner-layout-check.mjs:65–66` | VERIFIED |
| 3 | Preparation notes gone from the visible editor | same test (`doesNotMatch field('Preparation notes'`) | VERIFIED |
| 4 | Historical preparation data kept | same test: the saved note is carried into each new version (`keptPrep` in `src/pages/admin/index.astro`:~190; `worker/orders.ts:137`); old quote versions untouched | VERIFIED |
| 5 | Daily order counts by business date | `tests/orders.test.ts:462` (one per confirmed order on its latest quote date; earlier versions, unconfirmed and closed never add; `counts` `{2028-04-10: 2, …}`); business dates stored, never converted to the viewer's zone | VERIFIED |
| 6 | Completed and cancelled kept apart | `tests/orders.test.ts:503` (completed still counts on its date, cancelled counted apart, bad outcomes refused); migration `0024_closed_outcome.sql` | VERIFIED locally; migration 0024 **not applied** to staging/production |
| 7 | Fields survive gallery navigation | `scripts/enquiry-draft-check.mjs` steps 1 and 3 (round trip through galleries, Back/Forward, reload) | VERIFIED Firefox + WebKit (CI); Chromium not run |
| 8 | Uploaded photos survive navigation | same script, steps 1, 3, 4; previews in IndexedDB (`src/scripts/enquiry-draft.ts`) | VERIFIED Firefox + WebKit |
| 9 | Gallery picks merge with uploads | steps 1–2 (no duplicate on revisit); `tests/amendments-2026-12.test.ts:31` | VERIFIED |
| 10 | Combined three-image limit | `tests/amendments-2026-12.test.ts:31` (references share the limit with uploads, unknown ids refused); `worker/contract.ts:74` | VERIFIED |
| 11 | Deliberate clearing respected | `enquiry-draft-check.mjs` step 5 | VERIFIED Firefox + WebKit |
| 12 | Failed send keeps the draft | step 6 (including after reload) | VERIFIED |
| 13 | Success clears the draft | step 7 (the `delivered` flag stops a page-hide save restoring it) | VERIFIED |
| 14 | Explicit reset | step 8; two-tap "Clear my answers and photos" | VERIFIED |
| 15 | Approved sizes and servings | single source `src/data/serving.ts` (`configs`); Worker refuses sizes outside the list (`worker/contract.ts:76`, `isApprovedSize`); `tests/enquiries.test.ts:135`; payload carries size and servings (step 6) | VERIFIED |
| 16 | Owner gallery and pricing management | Gallery: `tests/gallery.test.ts` (6 tests incl. the new concurrency cases); Photos tab in `src/pages/admin/index.astro:14`. Pricing: `tests/pricing.test.ts:72–75` (tiered prices, old snapshots default), `tests/catalogue-publication.test.ts` (concurrent publish, rollback), `tests/orders.test.ts:289,438` | VERIFIED locally; staging use by the owner ACCEPTANCE |

DST and business dates: `tests/balance-dst.test.ts` (6 tests across 2026-11-01 fall-back and 2027-03-14 spring-forward, including the repeated and the non-existent hour) covers the deadline and pickup-time rules. Calendar counts use stored `YYYY-MM-DD` strings, so they cannot shift with DST.

Defects found while building this matrix: none new. Gap, not a defect: the draft script has no Chromium run (Firefox and WebKit only); the owner pages have not been looked at on a real phone (ACCEPTANCE).
