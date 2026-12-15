## UI & Components

- All UI primitives MUST be based on **ShadCN** and live in `packages/ui/src/components/`.
- Install new ShadCN components using the CLI from the repo root: `pnpm dlx shadcn@latest add <component> -c apps/web`. Do not hand-roll custom replacements for standard ShadCN components (buttons, inputs, cards, dialogs, tables, badges, selects, etc.).
- Re-export shared primitives from `packages/ui/src/index.ts` and consume them in `apps/web` via `@alexa-medika/ui` (or `@alexa-medika/ui/components/<name>`).
- Feature-specific components in `apps/web/src/components/` must compose primitives from `@alexa-medika/ui`.

## Pull Requests & Visual Evidence

- Any PR that changes UI (`apps/web/**`, `packages/ui/**`) or changes backend/shared code that could affect or break the UI (`apps/api/**`, `packages/shared/**`, `packages/db/**`) MUST include visual evidence (screenshots, GIF, or screen recording) in the PR description proving the UI renders and behaves as expected.
- Before/after visuals are preferred for visual or layout changes; for interactive flows (login, permission gating, CRUD), include a GIF/video or step-by-step screenshots.
- Only omit visual evidence if the change is strictly non-UI (e.g., docs or CI config) and state why in the PR body.

## Agent skills

### Issue tracker

GitHub Issues on `Zalayetha/alexa-medika-technical-test` (via `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default five triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context (`GLOSSARY.md` and `docs/adr/` at the repo root). See `docs/agents/domain.md`.
