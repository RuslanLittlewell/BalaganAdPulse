# AdPulse

Media buyer's dashboard. Backend REST API in `apps/api` (TypeScript, Express,
PostgreSQL, Prisma, Zod), npm workspaces monorepo. See [README.md](README.md) for
the stack, layout and commands.

## Conventions

- **No comments** — the codebase carries none, and none are to be added: not in
  TypeScript, not in the Prisma schema files, not in configs. A comment you were about to
  write is a name that should have been clearer, a function that should have been
  smaller, or a decision that belongs in `openspec/` or a commit message. The two
  exceptions are machine-read directives (`/// <reference …>`, pragmas) and files
  vendored from elsewhere (`apps/web/src/shared/ui/ui/`, `apps/api/prisma/migrations/`),
  which are kept as they arrived.
- **English in the codebase, localized interface** — code, docs, commit messages
  and API error messages are English. Web interface copy lives in the typed
  Russian and English dictionaries in `apps/web/src/shared/config/ru.ts` and
  `en.ts`; reach it through `t("key")` rather than writing copy inline.
- **English prose follows unslop.** Write the README, CONTRIBUTING, OpenSpec artifacts,
  commit messages and PR descriptions by the rules of the `unslop-prose` skill
  ([source](https://github.com/cursor/plugins/blob/main/pstack/skills/unslop/SKILL.md)):
  plain words instead of AI vocabulary, active voice, whole sentences with their articles
  and verbs, no em dashes, no decorative bold or emoji, no filler, hedging or generic
  conclusions. Check a draft against these rules before handing it over. The Russian copy
  in `ru.ts` is outside them.
- **Buttons are never passed as props** — a component that shows a button imports
  `Button` itself and renders it. Its parent decides through props whether the button
  appears and what it does (`onRetry`, `canEdit`, `retryLabel`), never by handing over
  a `<Button>` element in a `ReactNode` or render-prop slot (`action`, `actions`, `extra`).
- **Commit messages follow Conventional Commits** — `type(scope): subject`, imperative
  mood, lowercase, no trailing period. Full type table and examples in
  [CONTRIBUTING.md](CONTRIBUTING.md). Do not commit without an explicit request.
- **Implementation first, then tests** — for each slice, write the implementation
  first, then cover its logic and API with tests and see them pass.
- **No UI tests** — the web app has no component or page tests, so no test renders a
  React component. Behavior is covered by integration tests of the API against the real
  database, and the web keeps only tests of logic and hooks that render nothing
  (formatting, sorting, the locale, query and mutation hooks). A change that only touches
  the interface comes with no test, and styles are changed on sight.
- **Specs first, through OpenSpec** — planning artifacts live in `openspec/`. Scaffold
  a change with `openspec new change "<name>"`, then write its `proposal.md`,
  `specs/<capability>/spec.md`, `design.md` and `tasks.md`, guided by
  `openspec instructions <artifact> --change "<name>" --json`. Never create a change
  directory by hand. `openspec validate <name> --strict` must pass before implementation
  starts, and the change is archived once its tasks are done. Phases 1–12 predate this
  and are kept as history in `docs/archive/phases-1-12/`.

## Testing

Tests need Postgres and the S3-compatible storage running
(`docker compose up -d db storage-init`) and use the separate `adpulse_test`
database. Run `npm test` from the repository root.
