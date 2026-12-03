# Cakeopedia Austin design system (Couture Atelier, frozen)

Source of truth: the frozen Round 6 prototype, with the corrections in `docs/CAKEOPEDIA-FINAL-IMPLEMENTATION-DIRECTIVE.md` and later owner amendments in the canonical `docs/owner-confirmations.md`. Implementation: `src/styles/couture.css` (every class is `c-` prefixed and scoped under `.cx`, so older pages keep working), shell in `src/layouts/Base.astro`.

## Identity
Forest-green luxury with real owner photography. Dark and cream chapters alternate. The integrated main uses a cut-out cake in an arch; PR #85 proposes a five-photograph orbit, pending final visual acceptance. Its loading and motion must preserve a useful static first photograph. One gold action per screen. No gradient text, no glow, no hard offset shadows, no side-bar callouts, no label above headings (removed in the 2026-11-29 critique), no stock icon-card rows.

## Colour
Owner palette: Sage `#91AE8F`, Butter Orange `#FFB64F`, Vanilla Cream `#FFF9F0`, Warm Beige `#F3E5D5`, Chocolate Brown `#665447`, White. Derived (owner approval pending): forest `#0E1711`, atelier `#16241A`, champagne `#E9B764`. Gold gradient `135deg #F3D79B, #E9B764 52%, #FFB64F` on the primary action only; shadow `0 2px 6px rgba(0,0,0,.10)`. Error `#8E1B2B`, always with an icon and text.

## Type
Cormorant Garamond 500 (italic 400) for display, Jost 400/500 for everything functional, Pinyon Script for the approved hero accent. Fonts are bundled latin subsets (`public/fonts`, SIL OFL, licence in `public/fonts/OFL-LICENSE.txt`). Headings use `text-wrap: balance`, paragraphs `pretty`. Existing pages share the same two faces through the `--font-display` / `--font-body` tokens.

## Layout and components
Primary desktop breakpoint at 1024px, with compact control/layout adjustments below it; gutter 20px mobile, `clamp(48px, 5.6vw, 80px)` desktop; header 60/76px. Mobile tabs: Home, Collections, Enquiry, Saved; bottom bar includes the safe-area inset. Controls target at least 44px. Gallery tiles: 4:5 photographs without visible cake names, descriptions or category labels. “Use as inspiration” reuses Saved, with three pictures combined across gallery choices and uploads. The image-only viewer uses a native `<dialog>` and its own history entry; individual cake-detail pages are retired.

Enquiry is one simple form: date, serving size, flavour (including “Not sure yet”), theme, up to three optional inspiration pictures, comments, name, contact and privacy acknowledgement. No cake picker, creation reference, wizard or sticky submit overlay. Keep field geometry and bottom clearance stable when focus changes. Public intake stays closed except in local development or an explicitly enabled build, and the Worker has its own independent activation gate.

Navigation uses “Menu and Pricing” and “How to place an order”. The Studio route/section is retired; retained clips are not permission to restore it. Exactly three inspiration categories: Floral, Custom Theme Cakes and Vintage Cakes.

## Motion
Hero entrance 700-900ms, reveal 450ms, sheets 360ms in and 260ms out; transform and opacity only, with reduced-motion alternatives. Above-the-fold content never starts hidden. Retained video assets do not add a customer-facing Studio surface.

## Content rules
Previous work is not a menu. Only owner-approved facts: no invented prices, claims, reviews, certifications or lead times; ingredient statements always carry their scope ("ingredients only"). Internal status ("not yet licensed", unconfirmed policies) is never published. Accurate descriptive portfolio titles are approved; special names are optional, not an owner blocker.
