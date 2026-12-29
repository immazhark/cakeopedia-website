# Cakeopedia website

Repository foundation for an existing Austin, Texas custom home-baking business.
The intended website presents genuine previous creations, an approved current menu
and a dependable custom-enquiry journey.

## Current state (reconciled 28 December 2026)

Commercial launch is on HOLD. Evidence classes: **Implemented** (in code), **Locally verified** (run on a developer machine with synthetic data), **CI verified**, **Staging verified**, **Production verified**, **Blocked** (needs an outside party) and **Owner pending**. The dated detail is in [progress](docs/progress.md) and [handoff](docs/handoff.md); the canonical decisions are in [owner-confirmations](docs/owner-confirmations.md).

| Area | Class | Note |
|---|---|---|
| Static Astro site: home, three inspiration galleries, menu and pricing, size guide, FAQ, enquiry form | Implemented, locally verified, CI verified | Frozen Couture Atelier design; owner approved the look, colours and logo on 16 Dec 2026. |
| Worker API on D1 and R2: enquiry intake, replay safety, outbox, private uploads, Access-protected owner area (inbox, quotes, calendar, prices, menu, photos), erasure ledger, backup tooling, maintenance jobs | Implemented, locally verified, CI verified | `npm test` runs 396+ tests with synthetic data. |
| Protected staging Worker | Staging verified (closed smoke, 25 Dec) | Open enquiry and upload success paths are proven locally only: the staging run needs a person to tick Turnstile. Current version: see handoff. |
| Production Worker, DNS, public enquiries, live email, indexing | Not enabled | Old closed deploy (30 Nov); migrations, gallery bucket and daily encrypted backup are done; no custom domain, Turnstile and Resend secrets absent. Needs separate authorisation ([activation](docs/activation-and-rollback.md)). |
| Photo and price changes on the static pages | Manual | An operator rebuilds with the approved media and deploys ([checklist](docs/production-release-checklist.md), step 5). No automatic hook: a remote build has no approved media. |
| Policy and privacy wording | Legal review | Owner answers are complete (16 Dec 2026). Drafts only; nothing legal is published. |
| Screen-reader and real-device acceptance, full restore drill | Not done | Human-only: the drill needs the offline reader key. |

There is no checkout, customer account or analytics. Use Node 24.22.3, then `npm ci` and `npm run verify`. `npm run dev` starts the local preview, `npm run dev:api` the closed local Worker and `npm run db:local` applies migrations locally only. There is no deployment or mail-send script. See [local development](docs/local-development.md).

## Start here

1. Read [AGENTS.md](AGENTS.md), then [handoff](docs/handoff.md) and
   [progress](docs/progress.md).
2. Use the [master plan](docs/master-plan.md) for product scope and milestones.
3. Take one task from the [backlog](docs/backlog.md), checking its dependencies
   and the current task's authority before implementation.
4. Record material decisions in [decisions](docs/decisions.md) and actual evidence
   in the progress/handoff records. ChatGPT Chat must retrieve current files;
   conversation memory is not automatic repository synchronisation.

## Documentation

- [Creative brief](docs/creative-brief.md)
- [Site and public content](docs/site-and-content.md)
- [Enquiry and private operations](docs/enquiry-contract.md)
- [Service and cost register](docs/service-register.md)
- [Acceptance criteria](docs/acceptance.md)
- [Content approval status](docs/content-status.md)
- [Research evidence](docs/research-evidence.md)
- [Contributing](CONTRIBUTING.md) and [security](SECURITY.md)

## Cost and publication policy

Use suitable commercially permitted free resources first. No unapproved spending,
trials with billing, cloud activation or deployment. Keep customer records, private
owner responses, home addresses, secrets and original media out of this public repo.
Publish only genuine permission-cleared media and verified facts. A public repository
does not grant a licence to reuse Cakeopedia branding or photographs; no open-source
licence has been selected for the project's own work.

## Next milestone

Clear the launch hold: owner answers and qualified review (open items: [register](docs/owner-confirmations.md), section 9), then production deploy and domain, each under its own authorisation. Code work that needs no outside input is tracked in [backlog](docs/backlog.md).
