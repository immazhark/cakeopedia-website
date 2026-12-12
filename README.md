# Cakeopedia website

Repository foundation for an existing Austin, Texas custom home-baking business.
The intended website presents genuine previous creations, an approved current menu
and a dependable custom-enquiry journey.

## Current state (reconciled 12 December 2026)

Commercial launch is on HOLD. Evidence classes: **Implemented** (in code), **Locally verified** (run on a developer machine with synthetic data), **CI verified**, **Staging verified**, **Production verified**, **Blocked** (needs an outside party) and **Owner pending**. The dated detail is in [progress](docs/progress.md) and [handoff](docs/handoff.md); the canonical decisions are in [owner-confirmations](docs/owner-confirmations.md).

| Area | Class | Note |
|---|---|---|
| Static Astro site: home, three inspiration galleries, menu and pricing, size guide, FAQ, enquiry form | Implemented, locally verified, CI verified | Frozen Couture Atelier design; owner accepted the look on 9 Dec 2026. Final site approval is Owner pending. |
| Worker API on D1 and R2: enquiry intake, replay safety, outbox, private uploads, Access-protected owner area (inbox, quotes, calendar, prices, menu, photos), erasure ledger, backup tooling, maintenance jobs | Implemented, locally verified, CI verified | `npm test` runs 396+ tests with synthetic data. |
| Closed staging Worker | Staging verified (closed smoke) | Intake and notifications are closed there; enquiry and upload success paths are proven locally only. |
| Production Worker, DNS, public enquiries, live email, indexing | Not enabled | Closed deploy exists; no custom domain, secrets absent. Needs separate authorisation ([activation](docs/activation-and-rollback.md)). |
| Photo rebuild after the owner publishes | Blocked | Needs a build service and the `CATALOGUE_REBUILD_HOOK` secret. |
| Policy and privacy wording, allergen matrix, refund method | Owner pending / legal review | Drafts only; nothing legal is published. |
| Screen-reader and real-device acceptance, production backup drill | Not done | Human-only tasks. |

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

Clear the launch hold: owner answers and legal review, a build service for photo rebuilds, production setup and a backup drill, each under its own authorisation. Code work that needs no outside input is tracked in [backlog](docs/backlog.md).
