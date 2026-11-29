# Cakeopedia Austin design system (Couture Atelier, frozen)

Source of truth: the frozen Round 6 prototype, with the corrections and later owner decisions in `docs/CAKEOPEDIA-FINAL-IMPLEMENTATION-DIRECTIVE.md`. Implementation: `src/styles/couture.css` (every class is `c-` prefixed and scoped under `.cx`, so older pages keep working), shell in `src/layouts/Base.astro`.

## Identity
Forest-green luxury with real owner photography. Dark and cream chapters alternate; the cut-out hero cake sits in a single arch. One gold action per screen. No gradient text, no glow, no hard offset shadows, no side-bar callouts, no label above headings (removed in the 2026-11-29 critique), no stock icon-card rows.

## Colour
Owner palette: Sage `#91AE8F`, Butter Orange `#FFB64F`, Vanilla Cream `#FFF9F0`, Warm Beige `#F3E5D5`, Chocolate Brown `#665447`, White. Derived (owner approval pending): forest `#0E1711`, atelier `#16241A`, champagne `#E9B764`. Gold gradient `135deg #F3D79B, #E9B764 52%, #FFB64F` on the primary action only; shadow `0 2px 6px rgba(0,0,0,.10)`. Error `#8E1B2B`, always with an icon and text.

## Type
Cormorant Garamond 500 (italic 400) for display, Jost 400/500 for everything functional, Pinyon Script only for "for you." in the hero. Fonts are bundled latin subsets (`public/fonts`, SIL OFL, licence in `public/fonts/OFL-LICENSE.txt`). Headings use `text-wrap: balance`, paragraphs `pretty`. Existing pages share the same two faces through the `--font-display` / `--font-body` tokens.

## Layout and components
Single breakpoint at 1024px; gutter 20px mobile, `clamp(48px, 5.6vw, 80px)` desktop; header 60/76px; mobile tab bar 72px plus safe area, five labelled tabs, Design is a ring. Controls are at least 44px. Piece cards: 4:5 photo, name, one factual line, heart toggle. Detail: bottom sheet on phones, split panel on desktop, native `<dialog>`, own history entry. Wizard: four steps over the existing enquiry Worker; the tab bar steps aside while a field is focused.

## Motion
Hero entrance 700-900ms, reveal 450ms, sheets 360ms in and 260ms out, wizard step 300ms; transform and opacity only, with reduced-motion alternatives. Above-the-fold content never starts hidden. Studio video plays only while visible and never after a pause.

## Content rules
Previous work is not a menu. Only owner-approved facts: no invented prices, claims, reviews, certifications or lead times; ingredient statements always carry their scope ("ingredients only"). Internal status ("not yet licensed", unconfirmed policies) is never published. Cake names are working titles until the owner supplies the final list.
