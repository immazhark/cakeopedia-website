# Accessibility audit and human checklist (T11) — 13 December 2026, main `b0e110b`

## Reproducible automated coverage (VERIFIED, existing scripts; no new harness)
- `npm run check:browser` (`scripts/browser-check.mjs`): axe-core WCAG 2.0/2.1/2.2 A and AA on public pages and enquiry states, overflow and broken images at 320/390 px, keyboard pass with reduced motion, error and status states. Passes in CI and locally (dev stack).
- `npm run check:responsive` (`scripts/responsive-check.mjs`): every page at widths from 320 to 2560 px in Firefox and WebKit, overflow, broken images and console errors. Clean on `c61b9e6` after #124.
- `npm run check:enquiry-engines`: enquiry form and axe in Firefox and WebKit. `scripts/owner-layout-check.mjs`: owner screens with synthetic data (44 px targets, no overflow).
- Target size: the project goal is 44 px. WCAG 2.2 AA (2.5.8) requires 24 CSS px with exceptions (inline text links, spacing, essential). A target between 24 and 44 px is a project-goal miss, not a WCAG failure.

## Structural review, 29 Dec 2026 (closed production build, 15 public pages, Edge and WebKit, reduced motion)
One-off check, not added to CI except where noted. No problems left:
- One h1 per page, no skipped heading levels, page language and title set, one `main`, navigation landmarks named, no broken `aria-labelledby`, `aria-describedby` or `aria-controls`, every image has `alt`.
- axe WCAG 2.0, 2.1 and 2.2 A/AA plus best-practice rules: 0 violations.
- Reflow at 640 px and 320 px wide (200% and 400% zoom of 1280): no sideways scroll.
- Menu button opens a modal dialog, focus moves inside, Escape returns focus to the button. It is announced as "has dialog"; expanded or collapsed does not apply.
- "Use as inspiration, photo 1" changes its pressed state, and status regions carry "1 of 3 chosen as inspiration" and "Added to your inspiration".
- **Defect found and fixed:** with WCAG 1.4.12 text spacing, a footer link that could not wrap made every page wider than a phone screen (320 to 390 px tested). It now wraps below 1024 px. Regression check added to `check:browser`. At normal spacing only the 320 px footer looks different.

These show what a screen reader is given, not what it says or how it feels to use. **They are not a screen-reader test or a conformance claim.**

## Physical device: PASSED, 29 Dec 2026 (reported by the sponsor)
iPhone 14, iOS 27.0.1, Safari, protected closed staging (`c7afbe6b`, app code `ff7e41d`). 10 of 10: home loading; logo, type and colours; mobile navigation; layout and overflow; photographs and galleries; menu, flavours and prices; saved inspiration; buttons and links; portrait and landscape; closed enquiry state. No defects seen. Not covered: the open enquiry form, Android, VoiceOver. The footer fix above came later and does not change the 390 px layout at normal spacing.

## Screen reader: UNVERIFIED
Manual VoiceOver testing could not be performed. Nobody has tested the site with any screen reader.

**Is it a mandatory gate? Yes, for public launch.** `launch-checklist.md` says "Required before public launch ... (not deferred)". On 8 Dec 2026 (`64ed558`) it was deliberately moved out of the list of items that could wait. It does not block a closed production deployment, which has no web address. The rule asks for a screen reader, not VoiceOver by name, so either of these clears it without an exception:
- Windows Narrator with Edge (built in): items 1 to 3 of the checklist below, about 20 minutes; or
- VoiceOver on any iPhone or Mac, or NVDA on Windows.

### Exception for approval (DRAFT, NOT APPROVED, not in force)
> **Scope:** portfolio website only, with online enquiries closed. **What is deferred:** manual screen-reader testing (items 1 to 3 below). **Why:** no tester was available. **Risk accepted:** blind and low-vision visitors may meet problems that automated checks cannot find. **What reduces it:** the automated, keyboard and structural checks above all pass, and visitors can use Instagram instead. **Conditions:** (1) tested within 14 days of publication; (2) any problem that blocks a task is fixed before other work; (3) enquiries do not open until items 1 to 4 pass; (4) no public claim of accessibility conformance. **Ends:** 14 days after publication, or when the test passes.
>
> Approved by: ____ Date: ____

Until this is approved in writing, or the test passes, the gate stays closed.

## Not covered by automation
Real Android, screen readers, and the owner screens behind Cloudflare Access on a real login. axe is not a conformance claim.

## Human checklist (iPhone layout pass done; screen-reader items not done)
Run on a real phone for each of iOS VoiceOver + Safari and Android TalkBack + Chrome, plus NVDA + Firefox on Windows. Closed enquiry on staging unless intake is opened for a test.
1. **Landmarks and headings:** each page has one h1; the headings list reads in a sensible order; skip link works.
2. **Navigation:** menu button is announced as opening a dialog, the dialog is announced as "Menu", closes with Escape, focus returns to the button.
3. **Gallery:** each photo has a meaningful name; "Use as inspiration" announces pressed state; the selection status (three-image limit) is announced politely.
4. **Enquiry form (when open):** every field has a label; a validation error is announced and reachable; the consent tick, photo add and remove, and "Clear my answers and photos" are operable and announce results; submit success is announced.
5. **Zoom and reflow:** 200% and 400% zoom at 1280 px: no loss of content, no two-direction scroll.
6. **Reduced motion:** with the OS setting on, hero and reveals do not animate and nothing is hidden.
7. **Owner area:** tabs, quote editor, calendar and Photos tab by keyboard and screen reader.
Record device, OS, browser, reader and result per item; fix defects with a regression check.
