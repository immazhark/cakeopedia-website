# CAKEOPEDIA: CREATIVE DIRECTION & MOTION SPEC
Save as `docs/CREATIVE-DIRECTION.md` in the repo. This file overrides any "restrained / minimal" reading of the master directive for this site. The master directive says what to avoid. This file says **what to make**.

---

## 0. WHY THE CURRENT SITE FEELS DULL (diagnosis, fix these first)

1. **No concept.** The site is a themed template: cream background, serif heading, grid of cards. A bakery site wins by being *edible, tactile, playful*, not "clean".
2. **Static composition.** Sections are boxes stacked top to bottom. Nothing responds to the visitor.
3. **Photos are present but unframed and inert.** They are phone-quality with busy backgrounds and sit in plain grids. Fix: art-direct them with arch/piped frames and motion, and add an **original illustrated SVG cake kit** (Section 2) as the connective tissue (loader, transitions, dividers, configurator, footer).
4. **Motion is decoration, not narrative.** Fades and slides on every block feel like a template. Motion must *be the story* (a cake being built, iced, boxed).
5. **The model never looked at its own output.** Dull results come from writing code without screenshots. Section 9 makes visual self-review mandatory.

**Rule for this site: if a section could belong to any other website, it is wrong. Every section must be unmistakably about cake.**

### 0.1 What the current build (commit ef00a3b, reviewed from screenshots) already gets right: KEEP
- **The arch motif** (hero video, "Start from the occasion" tiles). It is the one ownable shape on the site. Make it the brand's signature frame and push it further (arched section dividers, arched cursor, arch-shaped loader reveal, arch doorways between pages).
- **Palette:** warm cream, deep forest green, amber/gold, chocolate brown. **Type:** Fraunces display (with the italic green accent words) + Figtree body. Do not replace these; add personality around them.
- **Real photos and the real piping video.** The photos are phone-quality with busy backgrounds, so frame them (arches, piped borders, tilted prints, cake-stand cutouts) and animate the frames, never stretch the photos.
- All copy honesty rules (previous work shown as such, enquiries closed, no invented prices). Keep them.

### 0.2 What is actually wrong (be specific, fix these)
1. **Phone hero shows no cake.** On a 390px screen the first view is nav + headline + two stacked buttons; the cake video is below the fold. First screen on a phone must show the cake and a motion moment.
2. **Phone header is cramped:** logo + Enquire + a row of five text links runs to the screen edge and eats about 200px of an 844px screen. Replace with logo + Enquire + a designed menu (§6).
3. **Everything is a static stack:** hero, grid of photos, grid of arches, size cards, a form, a brown footer. It is tidy and competent, but it is the standard bakery-template rhythm. No section reacts to the visitor.
4. **The gallery heading sits hard against the sticky header** (spacing/`scroll-padding` bug) and the staggered masonry reads as uneven rather than intentional.
5. **Category tiles ("Floral / Vintage / Celebrations / Mini cakes")** are good content but inert: no hover, no motion, no personality. This is where the cake-stand chooser (§4) goes, reusing these four real categories and photos.
6. **Footer is a conventional dark box** with a plain link list; the round logo is the only brand moment. Replace with "The Box" (§1).
7. **Dead zones:** large empty cream areas on desktop (hero bottom, below the notice). Fill with motion/illustration, not more text.
8. **Process note:** the logo file is reported to look computer-generated; the owner must confirm she can use it as her brand. Do not build the whole identity around it until confirmed. Keep the hat mark as a small accent only.

### 0.3 Therefore: the illustration kit is a SUPPORTING layer
Real photos stay the heroes. The illustrated kit (§2) is used for the loader, page transitions, dividers, configurator, 404/empty states, the footer box and idle delight, and as a fallback where no photo exists. It must sit comfortably in the existing cream/green/amber palette and arch language.

---

## 1. THE BIG IDEA: "THE SITE IS A CAKE BEING MADE"

The whole page is one continuous story: **scrolling bakes, builds, ices and boxes a cake.** Section order is theme-based, not generic (no "About / Services / Testimonials" labels).

| # | Section (theme name) | What it is | Signature motion |
|---|---|---|---|
| 1 | **The Batter** (hero) | Name, one-line promise, primary CTA "Design your cake" | Giant type on a swirling batter/ribbon of colour; an illustrated layered cake **assembles itself** tier by tier on load (1.8 s), icing **drips** down with a morphing SVG path, a candle flame flickers. Click/tap the candle to **blow it out** (smoke curl + tiny "make a wish" line). Pointer-fine devices: sprinkles drift away from the cursor like a light breeze. |
| 2 | **The Layers** (cake types) | The category chooser: Wedding, Birthday, Custom/Theme, Cupcakes, Dessert tables, Cheesecakes etc. (use real categories from the repo) | A **rotating cake-stand carousel**: types sit on a turntable and spin to centre on swipe/drag/arrow keys. Each type has its own character animation (see §4). |
| 3 | **The Frosting** (gallery) | Real work, real photos | Masonry reveals with a **piped-icing border** that draws itself around each image on hover/inview (DrawSVG). Press-and-hold an image to "zoom like a macro lens". View Transitions morph the thumbnail into the detail page. |
| 4 | **The Toppers** (configurator) | "Design your cake" builder | The star feature. A **live SVG cake** updates as options are chosen (§5). |
| 5 | **Fresh from the Oven** (availability and lead times) | Calendar of free/booked dates, lead-time info | Calendar days are tiny cake slices; booked days show a missing slice. Next free date has a gentle pulse. |
| 6 | **The Recipe** (how ordering works, 4 steps) | Process | A **scroll-linked conveyor**: one cake travels through Mix, Bake, Decorate, Box as you scroll (step text pins and changes). |
| 7 | **Sweet Words** (testimonials) | ONLY real reviews | Reviews arrive as **little cake-box tags tied with string** that swing slightly (spring physics). If there are no real reviews, show a "Be our first review" card instead, never invent any. |
| 8 | **The Box** (footer) | Contact, hours, social, policies | A giant illustrated **cake box**. As the footer scrolls into view the lid closes over the cake and a ribbon ties itself; the wordmark sits on the lid. Crumbs fall on hover. |

Section dividers are never plain lines: use **scalloped doily edges, piped-icing waves, a knife cut revealing the next section's colour, or drip edges** (SVG masks).

---

## 2. THE ILLUSTRATION KIT (build this before any section)

Create `src/components/cake-kit/` with original, consistent SVG components. Style: flat-plus-texture, rounded shapes, 2px soft outline in a darker tint, subtle grain, 5-colour palette per cake. **Original illustration only. Do not trace or imitate any existing artist's or brand's cake artwork.**

Components (each accepts `colorVars`, `size`, `animated` props):
- `Tier` (sponge layer with filling stripe, 3 widths), `Frosting` (smooth, swirl, drip, ruffle, rosette variants), `Drip` (animatable path), `Candle` (+ flame), `Sprinkles` (pattern + scatter), `Cherry`, `Berries`, `Flower` (3 types), `Macaron`, `Cupcake` (liner + swirl), `Slice` (cheesecake / chocolate), `Topper` (heart, "Happy Birthday" script, "Mr & Mrs", star), `CakeStand`, `CakeBox` (open/closed lid), `Ribbon`, `Whisk`, `RollingPin`, `Spoon`, `CrumbParticle`.
- Colours via CSS custom properties so flavour/frosting choices recolour live.
- Each is inlined SVG (no `<img>`), `aria-hidden="true"` unless meaningful, and under 3 KB each gzip.
- Build a `/cake-kit` preview route showing every component in every variant and animation state. **Screenshot it and review it before moving on.** Redraw anything that looks amateur.

When professional photos arrive, they sit *on* this system (photo cutouts on the cake stand, photo inside the piped frame). The kit stays as the brand language.

---

## 3. GLOBAL MOTION SYSTEM (the "one personality")

**Motion personality: "soft, springy, a little bit cheeky", like frosting settling.** Use squash-and-stretch, overshoot-and-settle, and drip/ooze timing. Nothing linear, nothing robotic.

- Tokens: `--ease-ooze: cubic-bezier(.2,.9,.25,1.15)`, `--ease-settle: cubic-bezier(.16,1,.3,1)`, spring presets (stiffness 220 / damping 18 for "bouncy", 120 / 20 for "soft"), durations 180 / 320 / 600 / 1000 ms.
- **Loader (route and first load):** a cake that **builds itself** (base tier drops, middle tier drops with a squash, top tier, icing drips, cherry bounces) while the next page loads. Hold at least 450 ms so it never flashes, at most the real load time + 150 ms; skip it entirely on fast cached navigations; replace with a simple fade for reduced motion. Also use it as the button-loading state (tiny cupcake spinner).
- **Page transitions:** View Transitions API (same-document and cross-document) with a **frosting wipe**: a piped-icing wave sweeps across, the old page slides under it, the new page rises. Shared-element morph for gallery thumbnail to detail. Fallback: crossfade.
- **Scroll storytelling:** GSAP ScrollTrigger for pinned and scrubbed sequences (hero assemble, The Recipe conveyor, footer box). Native CSS scroll-driven animations (`animation-timeline: view()`) for simple reveals, wrapped in `@supports`.
- **Text:** GSAP SplitText for headline reveals (lines mask-up; chosen words wobble on hover). Max 2 headline reveals per screen.
- **Cursor (pointer: fine only):** a small fork-tine or sprinkle trail that grows over interactive elements and becomes a "slice" shape over gallery images. Never replaces the system cursor on text inputs. Off for touch, reduced motion and keyboard users.
- **Buttons:** primary buttons squish like dough on press (scale .96 with overshoot), sprinkles pop on hover (4 to 6 tiny particles). Focus ring stays high-contrast and visible.
- **Form controls:** checkboxes tick with a **sprinkle-pop**; radio options for sizes are **tier icons** that stack as you pick; toggles slide like a cake server; the submit button becomes a cake box that closes and ties its ribbon on success.
- **Sound:** none by default. An optional mute-by-default toggle may be offered, never autoplay.
- **Idle delight:** after 20 s of no interaction, a small cupcake peeks from a corner and waves once. Respect reduced motion. One only.
- **Easter egg:** typing "cake" anywhere triggers a tasteful sprinkle rain (once per page view).

**Reduced-motion version (designed, not disabled):** same illustrations, static or crossfading; the cake assembles via opacity stagger instead of drops; no parallax; no cursor effects; the loader becomes a gentle pulsing cake icon.

---

## 4. CATEGORY CAKE-TYPE CHOOSER (needs the most polish)

Turntable layout. Each type has an **idle loop (subtle)** and a **hover/focus/active performance (bigger)**:

| Type | Idle | On hover / selected |
|---|---|---|
| Wedding / tiered | Tiers gently breathe | Tiers lift apart, flowers bloom up the side, a tiny "Mr & Mrs" topper pops |
| Birthday | Candle flames flicker | Candles light one by one, confetti pops, "Happy birthday" script draws on |
| Custom / themed | Topper rotates slowly | Topper swaps between 3 themes (unicorn / car / floral) with a morph |
| Cupcakes | Swirl wobbles | A fresh swirl is piped on in real time (path draw), cherry drops on |
| Cheesecake / slices | Plate turns | A slice slides out, fork cuts a bite, a berry coulis drips |
| Dessert table | Items bob in sequence | Items hop onto the table one by one |
| Brownies / cookies | Crumbs drift | Break-apart animation, crumbs fall |

Selecting a type scrolls/zooms into its gallery with a shared-element transition. Keyboard: arrow keys rotate the stand, Enter selects, visible focus. Screen reader: it is a real `radiogroup` or listbox with proper labels; animations are `aria-hidden`.

---

## 5. THE CONFIGURATOR ("The Toppers")

A single-screen builder on mobile (steps as a bottom sheet) and a two-column stage on desktop (live cake on the left, options on the right).

Live cake behaviour:
- **Size / servings** to tier count: tiers drop in with spring and a soft shadow settle.
- **Flavour** recolours the sponge (CSS var) and cross-fades the filling stripe.
- **Frosting style** morphs between smooth, swirl, drip, ruffle (MorphSVG).
- **Colour theme** (swatches) recolours frosting and trims live.
- **Toppers and extras** drop in from above with a bounce and a tiny sparkle.
- **Inscription** types onto the cake in script font in real time (SplitText per character, safe length limit).
- Running **estimate range** counts up/down (tabular numerals), with "final quote confirmed by the baker".
- Progress as a cake being filled/iced, not a bar.
- Save state locally so refresh does not lose the build. "Share my design" copies a link that re-renders the same cake.
- Submit sends a structured enquiry (email + optional Instagram DM deep link), with the cake snapshot as an image. Success state = box closes and ribbon ties.

Accessibility: every option is a real form control; the live cake has a text summary in an `aria-live="polite"` region ("3 tiers, vanilla, blush drip, gold star topper").

---

## 6. HEADER, NAV, FOOTER

- **Header:** wordmark set as **piped-icing lettering** (SVG path that draws on first load, then static). Nav items hover with a small icing-swirl underline that draws. On scroll the header condenses into a pill; a persistent **"Design your cake"** cake-box button stays reachable (bottom-right thumb zone on mobile).
- **Mobile menu:** a full-screen sheet where items rise like layers of a cake, with a large tappable "Order" box at the bottom. Native `<dialog>`/popover with focus trap, Esc to close.
- **Footer:** "The Box" described in §1 (section 8). Includes real contact, hours, service area, social, policies, allergen notice, accessibility statement link.
- **404:** "Oops, somebody dropped the cake." Cake slides off the stand, splats, a button "Bake a new route" returns home.
- **Empty / error / success states:** all illustrated and written with warmth and humour.

---

## 7. IMAGERY RULES

- Hero and category visuals use the illustration kit until real photos exist.
- Real photos: macro, natural light, cutouts for the cake stand, never stretched. Faces of customers only with permission.
- No stock photos, no AI-generated "photos of cakes" presented as the baker's work.
- Provide the owner a **shot list** (`docs/PHOTO-SHOT-LIST.md`): 12 hero cakes, 3 angles each (front, 45-degree, macro), one process set (mixing, piping, boxing), one portrait of the baker, one packaging shot.

---

## 8. TECH AND PERFORMANCE GUARDRAILS (wow without wrecking speed)

- Keep the existing stack; do not change frameworks. In an islands framework hydrate with `client:visible`/`idle`.
- **Libraries** (all verified as current in Nov 2026):
  - **GSAP** with ScrollTrigger, SplitText, DrawSVG, MorphSVG, Flip, MotionPath, Inertia. Now **100% free including commercial use** under the standard license.
  - **Motion** (`motion`, vanilla `animate` mini ~3 kB) for springs/gestures where GSAP is overkill.
  - **View Transitions API** for page and shared-element transitions (native, no JS cost).
  - **Lenis** smooth scroll **optional**; only if it never breaks native scroll, anchors, find-in-page or keyboard.
  - **dotLottie** (`@lottiefiles/dotlottie-web`) or **Rive** for the loader and the idle cupcake **only if** an animation file exists; check each asset's licence; prefer hand-built SVG + GSAP otherwise.
  - **canvas-confetti** or a tiny custom canvas for sprinkles; **Matter.js** (lazy) only if physics-based crumbs/sprinkles are truly worth it.
  - **Three.js / R3F**: allowed for one optional 3D turntable of a simple cake **only if** lazy-loaded after first paint with a static SVG fallback. Default is no 3D.
- **Load order:** LCP element is the static hero illustration/headline (inline SVG, no JS needed). Animation libraries load after LCP (dynamic import, `requestIdleCallback`), and per-section on `IntersectionObserver`.
- **Budgets for this site (revised):** critical path JS <= 60 KB gzip before interaction; total animation JS <= 160 KB gzip, lazily loaded; LCP <= 1.8 s mobile; INP <= 100 ms; CLS <= 0.02. Animations run at 60 fps on a mid-range Android; if frame rate drops, degrade automatically (fewer particles, no parallax). Use `navigator.hardwareConcurrency`, `deviceMemory`, `saveData` and `prefers-reduced-motion` to pick a **motion tier** (full / lite / static).
- Animate only `transform`, `opacity`, `clip-path`, `filter` (sparingly) and SVG path attributes. Pause everything off-screen and when the tab is hidden.
- Never block interaction: no scroll-jacking that traps the user; the hero intro is skippable and never gates content.

---

## 9. HOW TO WORK: VISUAL SELF-REVIEW LOOP (mandatory)

Previous iterations looked dull because nothing was ever looked at. For every phase:
1. Build it.
2. Start the dev server and use **Playwright** to capture screenshots at **390x844, 768x1024, 1440x900** and a **screen recording / frame sequence** of each animation (hero load, category hover, configurator choices, loader, page transition, footer).
3. **Look at the images**, then write an honest critique: Does this look like a premium cake brand or a template? Where is it boring? What is misaligned, flat, cramped or generic? Score 1 to 10 (design / delight / polish).
4. Fix, recapture, compare before/after. Repeat until delight >= 9 and nothing looks template-like.
5. Save evidence in `docs/qa/visuals/phase-N/`.
6. **Stop and show me** after Phase 1 (the Design Lab, §10). Do not proceed to the whole site until I approve the look.

Reference study (look at these for craft and structure, **do not copy any layout, art or branding**): on Awwwards, "A Café You Stay With for a While" (an interactive cake cabinet element), "Wildwood Bakery" (illustrated e-commerce), "Haywood Padgett" (playful, scroll-triggered illustration), "Bernice Bakery", "Doughy", "The Bakery" (physics-based interactions), and the bakery set in recent Awwwards/CSS Design Awards winners. Extract *principles* (illustration-led, tactile, story-driven), then design something original for Cakeopedia.

---

## 10. PHASES (one PR each, stop for approval after Phase 1)

**Phase 1: "Design Lab" (approve this before anything else).**
Cake kit + `/cake-kit` preview, motion tokens, the loader, the hero ("The Batter"), the cake-stand category chooser with 3 types fully animated, the frosting-wipe page transition between home and one other page, header and footer ("The Box"). Screenshots and recordings. This is the whole look-and-feel in one slice.

**Phase 2:** remaining category animations, gallery with piped borders and shared-element transitions, The Recipe conveyor, availability calendar, testimonials.

**Phase 3:** configurator with the live cake, save/share, structured submission.

**Phase 4:** 404/empty/error states, idle delight, Easter egg, reduced-motion and low-end tiers, mobile polish.

**Phase 5:** performance, accessibility, security, SEO/AEO/GEO and evidence gate (master directive Parts D and E). Motion must still pass: keyboard-only, screen reader, reduced motion, 4x CPU throttle, Slow 4G.

---

## 11. DEFINITION OF "WOW" FOR THIS SITE (the acceptance test)

A first-time visitor on a phone should, within 5 seconds, think "this is a cake brand, and this is fun". Within 30 seconds they should have played with something (candle, category stand, configurator). They should be able to describe one thing they'd screenshot. If a stranger would call it "a nice template", it fails.
