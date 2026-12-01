# Cakeopedia Austin: final implementation directive (Couture Atelier, frozen)

Status: controlling for the visual layer. Design is CLOSED (six rounds, final freeze); no Round 7, no redesign. Implement faithfully; do not reinterpret.
Existing business truth, security, privacy, accessibility, performance and release safeguards in AGENTS.md and docs/directives/ remain binding. This file does not authorise remote pushes, PRs, merges, deployments, production migrations, live submissions, paid services or provider changes: local and synthetic verification only.

## Current-state clarification — 1 December 2026

The dated implementation/evidence sections below preserve the 29 November freeze history. Later owner amendments in `docs/owner-confirmations.md` supersede their wizard, five-tab, Studio and pending-owner descriptions: one simple enquiry form; Home/Collections/Enquiry/Saved tabs; no Studio; three inspiration categories; descriptive portfolio titles approved and special names optional. `DESIGN.md` describes the current presentation. Do not restore superseded UI or resend the historical owner questions. Standing development integration authority is recorded separately in `docs/directives/PHASE3-WAR-FOOTING.md`; this design document itself grants no deployment or activation permission. Current acceptance evidence belongs in handoff/progress.

## Authority order
1. This directive. 2. Existing owner-approved business, truth, security, privacy and release rules. 3. The frozen prototype, assets and screenshots (subject to the corrections below). 4. Frozen DESIGN-SYSTEM and MOTION specs. 5. Earlier directives where compatible. The frozen look supersedes Cake Kit and other earlier creative exploration (kept in history at the "preserve" commit only).

## Frozen handover (read-only, never edit, never commit)
`C:\Users\khana\OneDrive\Desktop\Mazhar\webprojects\Cakeopedia-Austin-Couture-Atelier-FROZEN-HANDOVER`. Verified 2026-11-29: `docs/evidence/SOURCE-OF-TRUTH.sha256` 19/19 files OK; the files copied into `public/` are byte-identical (`scripts/import-atelier-media.mjs`, allowlist only).
Mandatory corrections implemented from `IMPLEMENTATION-CORRECTIONS.md`: F1-F5, R1-R4, M1-M4 (see Evidence).

## Preserved (never delete for being absent from the prototype)
Astro + strict TypeScript; Worker APIs; D1 enquiry persistence (system of record); private R2 uploads; Turnstile; upload sessions; idempotent submission; notification outbox; owner auth/Access/admin/quotes/payments/calendar; approved pricing and rules; backup/DR tooling; existing routes (menu, creations, collections/[cat], size-guide, cake-care, story, faq, privacy, admin, concepts). Enquiry-led only: no checkout, payment, public availability calendar or implied booking. Enquiry form stays closed unless `import.meta.env.DEV` or `PUBLIC_ENQUIRY_FORM=on` (`src/data/flags.ts`). Founder chapter not rendered. Staging noindex and the EAD commercial launch restriction are unchanged.

## Actual enquiry submission sequence (read from worker/uploads.ts, worker/enquiries.ts, worker/contract.ts; not assumed)
1. Browser holds a `submissionId` (UUID v4, sessionStorage key `cakeopedia-enquiry-sid`), reused for every retry so a lost response is replay-safe.
2. Optional photos: the first `POST /api/uploads` (raw JPEG bytes, `X-Submission-Id`, `X-Bot-Token`) verifies Turnstile and opens an hour-long upload session; the Worker validates the image, reserves a D1 `uploads` row under quotas (3 per submission, daily cap, not after an enquiry exists), writes the private R2 object, then marks it ready and returns `attachmentId`. Later uploads need no token. `DELETE /api/uploads/:id` removes one.
3. `POST /api/enquiries` (JSON, `Origin` must match, 12 KB cap): rate limit, strict validation (`validate`), fingerprint; a known `submissionId` with the same payload returns 200 and the original reference without consuming a token (changed payload: 409); uploads must belong to this submission; Turnstile verified; D1 save of enquiry + references + outbox; 201 `{reference}`.
4. Email is supplementary: the outbox is dispatched later. Confirmation is shown only after step 3 succeeds; the draft is cleared only then.
Errors handled: 400 (`verification_failed` / invalid), 409, 413, 429, 503 (`receipt_unconfirmed`, retry same submission), network loss (copy never claims nothing was lost).
Wizard mapping: Style, Occasion, Inspiration, Review. Prototype designs are not Worker creation slugs, so picked designs travel as the first line of `notes` ("Designs I like: ..."); `creationIds` carries only a real creation slug from `?creation=` links. Existing supported fields (contact route email/phone/Instagram, pickup/delivery, size, flavour, add-ons, budget) live in step 2 (optional details) and step 4. Occasion keeps the seven approved labels. Backend contract unchanged.

## Storage policy (UI convenience only)
`cka-saved`: approved design ids. `cka-draft`: step (restored max 3), design ids, another-idea, occasion, date, undecided, guests, not-decided. Restored data is re-validated and a draft can never land past an invalid earlier step. Never stored: notes, photos, name, contact, consent. All storage is try/catch with memory fallback. Logic is unit-tested in `tests/wizard-logic.test.ts`.

## Media, logo, story and facts (owner statement 2026-11-29)
The owner confirmed that every supplied image, clip and asset is owner-provided and cleared. The earlier holds (minis photo and clip, tiered red-floral photo) are therefore released: 7 designs and 2 studio clips ship (scripts/import-atelier-media.mjs copies the frozen files; bow/Samaa, Lego and Huda stay out because they are not in the frozen set). Legacy /creations media is unchanged.
Logo: the owner-supplied Cakeopedia Austin chef-hat script logo (same artwork as public/brand/badge-480.webp) is in the footer and in Organization structured data; the header keeps the frozen text wordmark.
Founder story: the owner-brief draft copy (Hyderabad, lockdown experiments, Austin) is rendered as a text-only chapter on home and on /story with the stale draft note removed. No portrait or face is shown (none supplied).
Business facts: home-baked custom baked goods (tagline "Custom baked goods"); not a government-licensed commercial bakery yet, so no licence, kitchen or finished-product certification claim is made; ingredients are kosher-certified and alcohol-free (src/data/business.ts wording). Open: the repo records withdrew a halal tagline and bar halal-certified claims; a plain "Halal" statement is not published until the owner confirms exact wording.
Cake names: working titles remain. The final names are not in the repository or Downloads; they need to be supplied as a list mapped to the seven photos.

## Implementation phases (local branch `feat/couture-atelier-frozen`)
- Phase 0 reconciliation: done. Baseline = main `ef00a3b` plus the uncommitted Cake Kit work, preserved in its own commit then superseded.
- Phase 1 shell: done (`couture.css`, `layouts/Base.astro`: header, five-tab bar, menu sheet, footer, toast, safe areas, reduced motion).
- Phase 2 home: done. Phase 3 collections, detail sheet (native dialog, own history entry), saved moodboard: done.
- Phase 4 wizard over the real Worker: done and exercised locally (below).
- Phase 5 studio, how it works, confirmation: done. Existing pages get the shared shell only.
- Phase 6 regression/evidence: partial, see below.

## Evidence (2026-11-29, local, synthetic, Edge emulation)
- `npx astro check`: 0 errors. `npm test`: 299/299 (includes 10 new wizard/storage tests, validated against the real Worker `validate`).
- `astro build --mode development` then `tests/build`, `production-output`, `seo-output`, `atelier-output`, `media-origin`: all pass. (A plain local `astro build` picks up the git-ignored `.env.production` and behaves as production; the preview-oriented tests need `--mode development`.)
- `node scripts/atelier-check.mjs` against `npm run dev` + `npm run dev:api` (local D1): 34 checks pass, including a real enquiry reaching `/enquiry-received/?ref=CK-...`, R1 (hero CTA above the tab bar at 320x640, 320x568, 390x844), M1/M2 broken-image fallback with no layout shift, F1/F2 gating and tampered drafts, F3 focus retention, 44px targets, axe (WCAG 2.2 A/AA tags) clean on 7 pages.
- `npm audit` (full and `--omit=dev`): 0 vulnerabilities in the current tree.
- Screenshots side by side with the frozen set: home fold at 390 and 1440 match visually; detailed per-page pixel comparison beyond that is not done.

## UNVERIFIED (still gates before release)
Real iPhone/Android/Safari/Firefox; screen readers; Lighthouse/LCP/INP/CLS field or lab numbers; software-keyboard overlap on real devices; video autoplay on real phones; fresh pixel-level comparison of every page and wizard state (390/1440 only partly reviewed); Turnstile with a real site key; staging cloud submission; font licence files (Cormorant Garamond, Jost, Pinyon Script are SIL OFL from the frozen subset, OFL text now bundled at public/fonts/OFL-LICENSE.txt; upstream copyright lines still to be confirmed against the repositories); Edge-only emulation.

## Owner decisions still open
Derived colours (forest, atelier, champagne); final cake names (not found in the repo); exact halal wording and any licence-status line; portrait (none supplied); allergen, privacy, lead-time and delivery wording; response time.

## Update 2026-11-29 (second pass)
- `node scripts/verify-clean.mjs` (clean mirror outside OneDrive) exit 0: astro check 0 errors, 299 unit tests, 10 build/production and 6 SEO tests pass. `scripts/atelier-check.mjs`: 36 browser checks pass (adds detail-panel geometry and pager legibility; both guard bugs found by side-by-side review: dialog and tab bar selectors that needed a nonexistent ancestor).
- Side-by-side review against the frozen screenshots (390 and 1440): home fold, wizard steps 1, 2, 4, detail sheet (collapsed and expanded), menu sheet, saved, studio match in layout; desktop saved now has the selection bar above the grid as in the prototype. Remaining pages reviewed only at thumbnail scale: this is not a pixel-tolerance measurement.
- Founder/halal/licence: "not yet licensed" is internal context only and is NOT published; the tagline stays "Custom baked goods" with no halal wording. Cake names are pending from the owner.

## Update 2026-11-29 (performance pass; Lighthouse is lab data from a local preview, not field data)
- `sh scripts/lh.sh <path>` (Lighthouse 13, Edge headless, simulated mobile, `LH_FLAGS="--headless=new --disable-gpu"` for software rendering). Results after fixes, preview build (SEO 66 only because previews are deliberately noindex): home perf 82-96 across four runs (LCP 1.0-1.1 s, one 3.0 s outlier; TBT 220-720 ms), collections 99, how-it-works 100, saved 100, studio 95, enquiry 100; accessibility and best-practices 100 on all six; CLS 0 everywhere. Default headless GPU mode inflated TBT to 5 s with no JS cause (page long tasks under 4x CPU throttle: 30 ms), so treat TBT as lab-environment sensitive. Field LCP/INP/CLS remain UNVERIFIED.
- Fixes from the run: shimmer now animates `transform` (was `background-position`, repainting every unloaded photo); hero blur filter replaced by a 250-byte pre-blurred wash image; studio video plays only while visible and respects a user pause; heading order (h1 to h2 to h3) on collections, saved, how-it-works; footer logo served at 320 px instead of 480.
- Production-mode build (PUBLIC_SITE_ENV=production, served statically, lab, `--disable-gpu`): SEO 100, accessibility 100, best-practices 100 on home, collections, how-it-works, enquiry (closed notice), studio; performance 100 home, 99 collections (LCP 2.1 s), 100 how-it-works, 88-96 studio (autoplaying video decode). Above-the-fold LCP elements no longer start at opacity 0 (no `reveal`), the first collection card loads eagerly with high priority. `/saved/` is noindex by design (SEO 66 there is expected).

## Update 2026-11-29 (Impeccable critique and polish; owner-review build)
Method: dual-agent critique (A design review 25/36 over 9 heuristics, B detector: 57 findings at 390px before, 2 after: `cream-palette` is the owner's Vanilla Cream and treated as a false positive; the `.pair` menu card top bar was fixed afterwards). Detector `[]` on source files is not evidence of cleanliness; only rendered-page scans exercised the CSS.
Changes: removed the small label above every heading and the hero label (AI-template kicker pattern; a deliberate deviation from the frozen Round 6 screenshots, reversible by restoring the `<p class="c-eyebrow">` lines); removed the published "To confirm with the owner" pills (unconfirmed FAQ rows and response time are left out until supplied, tracked in docs/OWNER-CONFIRMATIONS.md); dropped the unconditional "being confirmed" footer sentence; ingredient statements now always show their scope; distinct page titles instead of recycled home headings; filler studio notes removed; detail sheet close is an X (was the same chevron as Previous) and its disclosure is labelled "Flavours, size and price"; wizard summary moved below the contact fields on phones, contact errors name the chosen route, Instagram route for people who prefer to chat; legacy pages share Cormorant/Jost and ink actions, lost their dash labels, left-bar callouts, top-bar card and hard offset shadow; step numerals, summary rows and the Design tab label align; DESIGN.md rewritten (it described the retired Fraunces/orange system).
Verification: `node scripts/verify-clean.mjs` exit 0 (0 type errors, 299 unit tests, 10 build/production, 6 SEO), atelier-output 3/3, `scripts/atelier-check.mjs` 38 browser checks incl. a real local submission (run before the final CSS-only alignment edits).

## Update 2026-11-29 (owner context reconciliation)
Canonical owner register: `docs/owner-confirmations.md`. It replaces every competing pending list (old questionnaire, content-status, shared-context s.11, owner-brief, `business.ts` `pending`, the frozen handover OWNER-CONFIRMATIONS). Restored on the site with qualified wording from `business.ts` `fulfilment`: reply (same or next weekday), notice (two weeks), pickup (weekends, about 10 AM-5 PM), paid delivery (location, generally weekends) in the FAQ, how-it-works and confirmation page. Not published: delivery boundaries/fees, cancellation wording, allergen/storage advice, tiered starting prices from an earlier conversation (the code and the 26 Nov freeze quote all multi-tier cakes personally; register status PARTIAL). Items marked `relayed 2026-11-29` (pickup days and hours, weekday replies, rescheduling, tier prices) come from the sponsor's cross-check of earlier owner conversations that are not in the repo.
Media: the sponsor's 2026-11-29 statement that all owner-supplied assets are cleared stands, so nothing was removed; lettering/flags remain AWAITING FINAL ACCEPTANCE in the register and the owner pack. Bow/Samaa, Lego and Huda stay excluded.
Tooling: `npm run dev:stop` (scripts/stop-dev.mjs) stops only this project's dev ports (4321/4400/4401/8787-8790) and node/workerd processes, so stale `wrangler dev` workers cannot wedge verification; proven against a live `wrangler dev`.
Verification: `scripts/verify-clean.mjs` exit 0 (0 type errors, 302 unit tests incl. 3 new content tests, 10 build/production, 6 SEO); atelier-output 4/4 incl. the placeholder/arrangement check. UNVERIFIED: `scripts/atelier-check.mjs` was not re-run after this content-only change; real devices, Safari, Firefox, screen readers.
