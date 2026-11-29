# Phase 3 war-footing execution rules (permanent)

Authority: owner/sponsor directive of 2026-11-29. It adds execution discipline; it never weakens AGENTS.md, the master design/engineering directive, the frozen-design directive or `owner-confirmations.md`. Where they conflict, the stricter rule wins.

## Authorised without asking
File changes, tests, commits, pushes, branches, PRs, squash-merges after green required CI (this repo allows squash only), verified development integrations, free local tooling.

## Still gated (separate explicit authorisation each time)
Production deploy or promotion, production DNS, remote production migrations, public enquiry intake, real customer/owner notifications, real payments or customer records, production backup schedules, live provider configuration, any purchase/upgrade/trial, unapproved business/dietary/legal/media claims, public indexing or search-console submission, anything that circumvents EAD or legal requirements. Production stays fail-closed.

## Execution rules
- At least 95% of effort on implementation, testing and verification; keep administration minimal.
- Never idle on CI, owners or measurements: record the exact blocker in `docs/handoff.md`, pivot to the next executable task.
- Never repeat completed research or verification without a regression or changed requirement; never re-ask owner-supplied facts (read `docs/owner-confirmations.md` first).
- Never fabricate measurements, screenshots, test results or security findings. Label evidence: implemented, locally verified, CI verified, staging verified, owner accepted, production verified, blocked, deferred. Lab scores are not field data.
- Never weaken or skip a test to turn CI green; fix the test or the code.
- Never expose secrets; never run broad process kills (for example every `node.exe`).
- Order: P0 security and release integrity; P1 frozen-design fidelity, mobile-first UX, performance, accessibility, launch functionality; P2 cross-browser, catalogue, resilience, SEO, QA; P3 release preparation and owner-acceptance readiness.
- Targets (ambitious, not guaranteed, never at the cost of accessibility, genuine imagery or the approved identity): Lighthouse 99-100, LCP < 1.2 s, INP < 100 ms, CLS near 0; official Core Web Vitals thresholds are the production floor.

## Standing verification commands
`PUBLIC_SITE_ENV=preview npm run verify`, `npm run check:browser` (needs `db:local`, `dev:api`, `dev`), `npm run check:responsive` (Chrome, Firefox, WebKit), CI also runs `npm audit` and gitleaks.
