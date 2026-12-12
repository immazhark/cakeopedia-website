# Accessibility audit and human checklist (T11) — 13 December 2026, main `b0e110b`

## Reproducible automated coverage (VERIFIED, existing scripts; no new harness)
- `npm run check:browser` (`scripts/browser-check.mjs`): axe-core WCAG 2.0/2.1/2.2 A and AA on public pages and enquiry states, overflow and broken images at 320/390 px, keyboard pass with reduced motion, error and status states. Passes in CI and locally (dev stack).
- `npm run check:responsive` (`scripts/responsive-check.mjs`): every page at widths from 320 to 2560 px in Firefox and WebKit, overflow, broken images and console errors. Clean on `c61b9e6` after #124.
- `npm run check:enquiry-engines`: enquiry form and axe in Firefox and WebKit. `scripts/owner-layout-check.mjs`: owner screens with synthetic data (44 px targets, no overflow).
- Target size: the project goal is 44 px. WCAG 2.2 AA (2.5.8) requires 24 CSS px with exceptions (inline text links, spacing, essential). A target between 24 and 44 px is a project-goal miss, not a WCAG failure.

## Not covered by automation
200% zoom and reflow by hand, real iPhone/Android, screen readers, and the owner screens behind Cloudflare Access on a real login. axe is not a conformance claim.

## Human checklist (not done)
Run on a real phone for each of iOS VoiceOver + Safari and Android TalkBack + Chrome, plus NVDA + Firefox on Windows. Closed enquiry on staging unless intake is opened for a test.
1. **Landmarks and headings:** each page has one h1; the headings list reads in a sensible order; skip link works.
2. **Navigation:** menu opens, announces expanded or collapsed, closes with Escape, focus returns to the button.
3. **Gallery:** each photo has a meaningful name; "Use as inspiration" announces pressed state; the selection status (three-image limit) is announced politely.
4. **Enquiry form (when open):** every field has a label; a validation error is announced and reachable; the consent tick, photo add and remove, and "Clear my answers and photos" are operable and announce results; submit success is announced.
5. **Zoom and reflow:** 200% and 400% zoom at 1280 px: no loss of content, no two-direction scroll.
6. **Reduced motion:** with the OS setting on, hero and reveals do not animate and nothing is hidden.
7. **Owner area:** tabs, quote editor, calendar and Photos tab by keyboard and screen reader.
Record device, OS, browser, reader and result per item; fix defects with a regression check.
