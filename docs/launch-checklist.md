# Launch checklist (authoritative; 27 Nov baseline, reconciled 8 Dec 2026; current state: `handoff.md` top checkpoint)

Evidence levels: **L** locally verified, **S** staging verified (synthetic data), **O** owner accepted, **P** production verified. Nothing is O or P yet. Details: `production-release-checklist.md` (step by step), `backup-operations.md`, `owner-acceptance.md`, `owner-questionnaire.md`, `handoff.md` (history).

## 1. Verified (L and S)
- Hermetic build and tests (388 tests at 8 Dec, strict TypeScript, build-output and SEO checks) and a real-browser suite (112 checks: axe accessibility, 320-1280 px, keyboard, reduced motion, owner flows) [L].
- Closed-by-default gates: public intake, owner admin, catalogue and maintenance are independent; owner admin works while intake is closed [S].
- Real enquiry from a customer browser: Turnstile, D1, private R2 picture, owner dashboard, owner alert email (SPF/DKIM/DMARC pass), no automatic customer email, erasure and storage reconciliation [S].
- Owner tools: enquiries with a "Today" attention panel, quotes, payments, deposit rules, calendar, busy dates, messages (owner-sent), price editor with publish, retry and rollback [L/S].
- Media: 24 genuine photos in AVIF/WebP/JPEG, video byte ranges, 222 URLs served [S]; lab LCP 0.6-1.7 s on emulated 4G [lab, not field].
- Encrypted backups: database and customer pictures to Backblaze, restore drill, retention audit, erasure ledger with re-apply after restore [S].
- Security: dependency audit 0 vulnerabilities, no secrets in tracked files, Access on admin, rate limits, upload validation, CSRF/origin checks [L/S].

## 2. Human-only blockers and release gates
The owner decision register (`owner-confirmations.md`) is canonical; the 29 November simplified enquiry and three inspiration categories supersede older forms and category descriptions. PR #6 is merged at `3234803` with passing PR and post-merge CI. The earlier staging proofs below do not verify this changed form or full-detail email on staging. Repeat only the affected acceptance checks before release.
1. Owner and reviewer answers: only the review package, `policy-wording-drafts.md` (parts B, C, D; part E lists what blocks each release step).
2. Owner authorisations, each separate and in order: production setup (missing secrets, only the migrations a schema comparison shows pending, closed deploy; do not replay setup already done); DNS cutover (placeholder root records return 522); first production backup, restore drill and scheduled task; opening public enquiries; search-console verification.
3. Provider values only the owner can hold: production Turnstile and Resend secrets (done 29 Dec 2026, undeployed), `wrangler login` on the backup PC, Bitwarden recovery items (done), optional healthcheck account.

## 3. Release steps (summary; commands in `production-release-checklist.md`)
Before any authorized deployment, run `npm run check:release` against the exact closed production build with approved media present. This combines production preflight and the local media gate, including legacy, Atelier, brand and CSS assets. CI uses synthetic data and does not certify the complete private media inventory.
Done by 29 Dec 2026: secrets, migrations, first backup, staging restore drill, schedule. Remaining: privacy approval -> preflight (`node scripts/prod-preflight.mjs dist`) -> closed production deploy (no web address) -> domain + TLS/HSTS (this publishes the site and opens it to search engines) -> Access probe and closed smoke -> owner acceptance -> open form and intake -> one live synthetic enquiry -> notifications on -> Search Console/Bing.

Required before public launch: physical-phone and screen-reader acceptance (not deferred).
- Physical phone: PASSED 29 Dec 2026 (iPhone 14, Safari, closed staging).
- Screen reader: PASSED 29 Dec 2026 for the closed site (Narrator with Edge, staging `26d53401`). The open enquiry form still needs its own screen-reader test before enquiries open: [qa/accessibility-audit.md](qa/accessibility-audit.md).

## 4. Deferred (approved later-phase or optional; not launch scope)
Customer accounts, checkout, subscriptions, waiting lists, seasonal preorders; Cloudflare-cron backups with public-key encryption (only if the PC proves unreliable); llms.txt; Product/Offer structured data (needs fixed approved prices);  field Core Web Vitals after launch traffic.

## 5. Known risks
Backups run only while the owner's PC is on (local alerts; heartbeat recommended). Erased personal data can remain encrypted in backups up to about 70 days (wording drafted, unpublished). The root domain has two proxied apex A records and no Worker custom domain (8 Dec). The owner-update code is merged and CI verified; production has not been deployed or enabled in the 30 November session. Current staging deployment and field/device evidence must be checked separately.
