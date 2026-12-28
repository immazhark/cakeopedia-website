# Project progress

## Checkpoint — 29 December 2026
Main `ff7e41d` (#143 merged, CI green). Staging was closed on `c7afbe6b`, built from that commit; since later that day it runs `26d53401`, built from `8e0fda3` (erasure and footer fixes verified there). The real enquiry test, gallery workflow, restore drill and all staging media pass. The production config can no longer attach the public domain by accident. Production secrets are stored, undeployed. Open: privacy approval, legal review and food handler certificate, closed production deploy, domain, live notification test. Launch hold unchanged. Details: `docs/handoff.md`.

## Checkpoint — 28 December 2026
Main `e6deb7a`; PR #143 adds the fixed staging smoke, a fuller restore drill, a preflight check against attaching the public domain by accident, and corrected records. Production has migrations 0023 to 0025, a gallery bucket and working daily backups, but still runs the 30 Nov Worker with no domain. Staging runs `8289acb3` with intake open behind Access; the open test is unfinished. Launch hold unchanged. Details: `docs/handoff.md`.

## Checkpoint — 24 December 2026
#139 merged (`865c999`): new HIGH build-only advisory cleared, `npm audit` 0. #137 (erasure race, gallery unpublish-first) and #138 (owner answers 16 Dec, "Other orders" with migration 0025, TS2345 fix, `gallery_items` in health/backup, production GALLERY preflight) are integrated after fresh exact-head CI. Strict media build passes locally (222 approved, 0 problems). Staging still runs `33fc365c` without 0025. Production, DNS, intake and launch hold unchanged. Details: `docs/handoff.md`.

## Checkpoint — 15 December 2026 (updated)
Main `0794cdd` (adds #135: F06 A/B record, reproducible lab options, F10/F11 rechecks): merged #130 (F12 docs) and #131 (F07 Chromium draft check); post-merge CI green. Then merged, with sponsor authorization: #133 F01 media gate (`f9b4190`), #134 F02 gallery backup (`fd6a8c0`), #132 F03 privacy gate (`4f24f60`). F06 A/B: `825f1e5` not recommended. Staging version proven read-only: active `33fc365c` (12 Dec), migrations 0023/0024 applied ("No migrations to apply"); production and launch hold unchanged. Local `PUBLIC_SITE_ENV=preview npm run verify` exit 0 (408 unit + 54 output tests). Details: `docs/handoff.md`.

## Checkpoint — 15 December 2026 (earlier)
Main `7041d3c`: merged #130 (F12 docs) and #131 (F07 Chromium draft check); post-merge CI green. Then merged, with sponsor authorization: #133 F01 media gate (`f9b4190`), #134 F02 gallery backup (`fd6a8c0`), #132 F03 privacy gate (`4f24f60`). F06 A/B: `825f1e5` not recommended. Staging, production, intake and launch hold unchanged. Details: `docs/handoff.md`.

## Reconciliation — 13 December 2026
Main `f8cc361`. Staging version and migration 0024 state were unproven (records disagreed: `876b71c8` vs `3eac1598`); proven 15 Dec as `33fc365c` with 0023/0024 applied. F01, F02 and F03 HIGH plans merged 14-15 Dec (#132-#134). Production and the launch hold unchanged.

## Current checkpoint — 12 December 2026
Main `5cde3d3`. Merged: #113 (enquiry photo previews bounded in time and cleared per tab, README current-state table), #114 (gallery capped at 300 items), #115 (repository cleanup: superseded screenshots, retired capture scripts, old handoff history, merged branches). CI green on each. Local `PUBLIC_SITE_ENV=preview npm run verify` exit 0 (398 tests, 47 output tests, 21 media and SEO tests); `npm audit --audit-level=high` passes, 4 moderate findings in the build-time chain astro > svgo > css-what (the offered fix downgrades Astro; not taken). Staging still runs `3eac1598` (older than main; not redeployed, no deploy authority given). Launch hold, intake, notifications, production and DNS unchanged. Details: `docs/handoff.md`.

## Earlier checkpoint — 9 December 2026
Merged: #106 (`7a3401a`) owner decisions, enquiry draft retention, cake size and serving options, calendar order counts, quote editor labels, compact owner area and the owner gallery manager; #107 and #109 records; #108 deploy-hook decision for photo rebuilds; #110 (`d5307c4`) closing an order records an outcome, completed or cancelled, counted separately on the calendar (migration 0024). All CI checks passed on each. Closed staging runs version `3eac1598` from main with migration 0024 applied; closing outcomes are tested locally only (staging intake is closed, so it has no enquiries). Intake and notifications remain closed; production and DNS untouched; launch hold unchanged.
Open: owner answers (refund method, allergen matrix, non-cake storage, finished-site approval); a build service and deploy-hook secret for photo rebuilds at launch; legal review of policy wording. Details in `docs/handoff.md`.

## Earlier checkpoint — 8 December 2026
Merged since 515c80c: #97 staging record, #98 WebP minimum validation (A01), #99 records reconciliation (A02), #100 policy draft corrections (A03), #101 narrow-phone 44px hero targets (A04), C05 diagnosis note (A05: no code change supported). Open: A06-A11 and C06-C08 need owner access or decisions; see `handoff.md`.

## Earlier checkpoint — 3 December 2026
Main `90456f9` includes #84-#88, #90 (upload parser fix F01/F02), #91 (status reconciliation) and #89 (hero simplification: no floor ellipse or arrows, pause at right edge, 44px indicator buttons from 360px; merged 7 Dec on the sponsor's instruction, all six checks green, owner visual acceptance still pending). 6 Dec 2026 audit status is in the current handoff; launch verdict NOT READY. Historical milestones below are not the current backlog. See the current handoff for exact results, missing original media and remote acceptance gates.

Updated 24 November 2026. This file records the local foundation milestone; verify the
actual Git HEAD rather than treating its text as an immutable live deployment record.

| Milestone | State | Evidence / limitation |
|---|---|---|
| Foundation research | Completed outside Git; condensed into current specs | Both source ZIPs reviewed; original seven reviews/videos not independently available. |
| Documentation foundation | This change contains the 24 approved files | Relative-link/YAML/ignore/public-safety checks recorded in handoff. |
| Application scaffold | Local implementation | Astro/strict TS, closed Worker, pinned lockfile, local commands and verification workflow. |
| Enquiry persistence/replay | Local proof implemented | 11 synthetic tests use D1 emulator, including concurrent replay and rollback. Cloud consistency remains unverified. |
| Outbox recovery | Local proof implemented | Atomic leases, fenced completion, bounded retries and reconciliation hold; seven new emulator tests. No live sender/scheduler. |
| Private inbox/auth/retention | Not implemented | Provider and operator proofs remain pending. |
| Creative concepts | 20-page local static build | Three labelled directions, detail/enquiry previews. Rendered inspection, genuine media and selection pending. |
| CMS/auth/provider resources | Not verified or provisioned by this change | Terms/quotas/phone and security trial required. |
| Domain/public launch | Not established by repo evidence | Separate authorisation and release gates. |

## Update 1 December 2026
Strict media (244/244), strict clean staging build and 128-check complete-media browser pass recorded on the Windows checkout; see handoff. Staging deploy, physical device and screen reader remain open.

## Next scoped work

F04 and the local E01 proof are implemented; see [local development](local-development.md).
No live intake is exposed. D02 labelled concept code is implemented; rendered comparison remains pending;
E02/E04 auth/outbox proof can proceed independently. Provider activation and release
remain gated. No cloud/email/field Web Vitals or visual approval is claimed.

Iteration-two details and local review instructions: [iteration two](iteration-two.md).

Partial owner responses received 25 November: see [owner-informed brief](owner-brief.md).
Brand name and preferences are confirmed; menu/media/contact/policies still have specific holds.

## Decision reconciliation — 25 November 2026

Shared context is consolidated in [shared decisions](shared-context-and-decisions.md); the owner has approved the 34-feature checklist retaining launch/later priorities and expanded F12 to any inspiration with up to three optional images and Additional comments. Domain purchase confirmed: cakeopedia.com through Spaceship. This documentation change does not implement uploads or establish DNS/hosting/email. Existing runtime milestones are unchanged.

| Public site slice | Local candidate | Home, gallery, 19 creation pages, story, closed enquiry; verify passes; not visually signed off. |

## State at 26 November 2026 (local and CI only; nothing staging or production verified)

| Area | State | Evidence / limitation |
|---|---|---|
| Financial integrity | Implemented locally | Each quote, payment, void and confirmation is one conditional SQL statement with optimistic versions, full-payload idempotent replay and bounded bodies. Fault-injection race tests fail on the old code and pass now. D1 emulator only; real D1 behaviour unverified. |
| Private pictures | Implemented locally | Upload sessions (Turnstile token on first upload), ready-state, tombstone and lease cleanup, atomic attach guard, owner erasure. Real Turnstile secret and R2 unverified. |
| Catalogue and CMS | Implemented locally | Owner Prices tab to public menu and FAQ through an approved snapshot; versions and restore. Per-item availability and cupcakes not built. |
| Public design | Local candidate | Squared hero frame, banded two-column menu, FAQ, care; reviewed in Edge at desktop and 390px by the developer. Owner has not reviewed. |
| Accessibility, performance, SEO | Lab checks in CI | See feature map. No field data, no screen-reader pass. |
| CI | Two jobs green | `verify` (type check, 193 tests, build, 10 built-output tests) and `browser` (100 real-browser checks in Chrome). |
| Operations | Runbook drafted | [Operations runbook](operations-runbook.md). Provider verification blocked: Wrangler is not logged in, so Access, Turnstile, D1, R2 and Resend are unverified. No production Wrangler config, external backup, monitoring or retention job yet. |
| Launch gate | Closed | Worker closed unless every live setting is present; form closed in production builds. No live intake, payments or customer communication. |

Owner decisions made 26 November 2026: keep closed enquiries until the owner erases them (automatic retention stays off); no automatic customer email at intake; AI crawler policy confirmed (allow search and AI-retrieval, refuse training). Owner decisions still needed: cupcake price and minimum, delivery area and fees, allergen and storage matrix, final policy wording and legal review, logo, media permissions, business email provisioning, review of the new hero.


## Current checkpoint — 30 November 2026

Historical milestones above are retained for chronology, not as an active backlog. See the canonical [owner confirmations](owner-confirmations.md) and [handoff](handoff.md).

| Area | Current evidence | Remaining gate |
|---|---|---|
| Owner amendments | PR #48 merged; #49–#51 integrated visual evidence, navigation and closed enquiry consistency | Final owner/device review |
| Browser visual evidence | PR #51: 34/34 cases, six navigation states, zero overflow; artifact 15399305182 | Six missing original-media variants; strict media acceptance |
| Staging smoke | PR #52 merged at `69fd92829ea0f8b4e682e8a5c623ce7d7a82d235`; five safety tests and all three CI jobs passed | Authenticated remote execution |
| Provider isolation | Distinct D1, R2, Access audiences; private R2 configuration, cleanup enabled and cron configured in both environments | Runtime denial, maintenance and storage proof |
| Backup | Synthetic staging drill recorded in backup operations | First authorized production backup, restore and schedule |
| Release | Both Workers deployed closed; no production custom-domain attachment established; intake/notifications off | Separate production, DNS, publication, compliance and activation approvals |

Do not reopen superseded owner questions or assume a passed local check proves the remote deployment.


## Current acceptance checkpoint — 1 December 2026

This supersedes the 30 November table where its states differ. See [handoff](handoff.md) for exact commit, CI and artifact evidence.

| Area | Current evidence | Remaining gate |
|---|---|---|
| Owner amendments / guidance | #61 integrated at `a342d0b`; six CI jobs passed; preview/production guidance and FAQ JSON-LD tested | Owner review of the final matching staging candidate |
| Visual / performance | 34/34 captures, zero overflow, artifact 15447789219, independently matched checksum; incomplete-media median lab LCP 680–940 ms | Strict complete original media, physical devices; no field claim |
| Windows release build | #59 real Robocopy synthetic integration 3/3; #60 final closed artifact check sequence and failure propagation CI-verified | Actual operator checkout and strict media execution |
| Provider operations | Deployed schema parity (19 tables and 10 explicit indexes), latest maintenance success in both environments, zero failures and consistent empty upload inventories verified 30 Nov | Authenticated runtime acceptance, populated storage proof and approved production recovery drill |
| Release | Existing protected staging deployed 30 Nov; both Workers closed, no production domain attachment established | Updated matching staging deployment under applicable authorization, owner acceptance, separate publication and commercial gates |

No further independent implementation task is identified at this checkpoint. Resume at the original-media operator environment, not another speculative audit. The current staging URL is https://cakeopedia-staging.mazharkhan-it.workers.dev/; it is not evidence of current Git revision.


## 1 December 2026 — collection cover recovery and scope reconciliation
- PR #72 integrated at `4854d4d` after six green exact-head checks, four Firefox/WebKit cover journeys and actual 390/1440px artifact review. Stable fallback presentation is verified; missing originals remain unresolved.
- Current design/backlog/freeze/foundation descriptions reconciled with the canonical owner register; private owner image-read comment corrected after tracing server authentication. Local verification passed (373 unit tests, one skipped; 68 output/policy checks), dependency audit zero vulnerabilities. Reconciliation branch CI/integration must be recorded at completion.
- Strict media gate remains failed: 222 missing of 244 references in this fresh checkout. Windows operator provenance/originals and private staging configuration are still needed for the strict staging candidate; current cloud revision/physical-device acceptance remains unverified. Existing publication/activation gates unchanged.

## 2 December 2026 — current checkpoint
Supersedes the 1 December reconciliation bullet that records 222 missing media (that was a fresh Linux checkout; the Windows operator checkout passed 244/244 and 128/128 on 1 December at an earlier revision, see handoff). Feature-by-feature state: [feature map](feature-map.md). Latest local checks, hero review and dependency audit: handoff entry of this date. Strict candidate for the final revision, physical device, screen reader, R2 deletion proof, mail/recovery acceptance and all production gates remain open.
| 2 Dec 2026 owner amendments | Integrated in main through PR #84 (current main `3632c00`); final matching deployment acceptance unverified | Specialty flavours, pickup, compact categories, photo galleries, inspiration selection, retired cake pages. See handoff for checks and limits. |

## 13 December 2026 — T11 accessibility checklist
- PR #128 integrated at `a888d8e` after four green exact-head checks (browser, enquiry-engines, verify, windows-mirror). Adds `docs/qa/accessibility-audit.md` (reproducible coverage and human checklist) and a handoff entry.
- Human screen-reader, keyboard and physical-device passes in that checklist remain open; no accessibility conformance claim is made.
