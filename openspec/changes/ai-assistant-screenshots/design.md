## Context

See proposal.md for the motivation and the spec for the behavior. The articles, their image references and the index command come from `ai-assistant-help`: an article names `images/<id>/<file>.png`, and indexing fails when a named file is missing. This change produces those files.

Facts about the current setup:

- The repository is an npm workspaces monorepo with `apps/api`, `apps/web`, `apps/landing`, `packages/access-policy`, and a root `scripts/` folder tested with `node --test`.
- The API has a seed (`composition/seed-cli.ts`, `seed-project-mock-data.ts`) that builds a demo organization with mock projects.
- The project rule on UI tests says the web app has no component or page tests and that nothing renders a React component in a test. The generator is documentation tooling, so it sits outside that rule, and the spec says it never runs under the test commands.
- Playwright is not yet a dependency.

## Goals / Non-Goals

**Goals:**

- One command remakes the pictures of one article or of all of them.
- A changed interface shows up as a failure with the article, step and element named.
- Pictures are byte-stable when nothing changed, so a pull request shows only real differences.

**Non-Goals:**

- Visual regression testing. The generator does not compare pictures to decide pass or fail.
- Video, GIF or interactive tours.
- Running in CI. It needs a seeded stack, and the first version runs by hand.

## Decisions

### A separate workspace, `apps/help-shots`

It holds the runner, the scenario files and the report command. It has `@playwright/test` as a dev dependency and is never imported by the API or web images. Alternative: a folder of scripts in `scripts/`. That folder is tested with `node --test` and installs nothing, and Playwright's browser download does not belong in it.

### Scenarios are typed TypeScript objects

```
{ article: "create-task", role: "MANAGER", steps: [
  { page: "/tasks", mark: ["task-new-button"], then: { click: "task-new-button" } },
  ...
] }
```

A typed object catches a misspelled field at compile time, and the runner reads it with no parsing step. Targets are `data-testid` values only. Alternative: YAML files. They add a parser and give no type check. Alternative: CSS selectors. They break when styles change, which is the failure this design avoids.

### `data-testid` as the contract between the app and the scenarios

The marked elements get a `data-testid` in `apps/web`. The attribute does not change behavior or styles. A scenario file lists the ids it needs, and the runner fails when one is absent. A short list in `apps/web/src/shared/config/help-targets.ts` names every id, so removing a button while keeping its id in the list is visible in review. Alternative: role and label locators from Playwright. They follow translated text, so a scenario would need a different locator per language.

### Marking by drawing on the page

Before the picture, the runner injects a `<div>` positioned over the target's bounding box with an outline and a number badge, and removes it afterwards. The picture is a plain page screenshot, so no image library and no post-processing are needed. The marks use a fixed color and size from one constant. Alternative: draw on the PNG with an image library. That needs coordinates from the page and a native dependency.

### Masking by marker and by scan

Elements with `data-mask` get `filter: blur(6px)` before the picture. A scan of the page text with two regular expressions (phone-like numbers, email addresses) fails the scenario on any match outside a masked element, except addresses on the demo domain. The demo organization uses `*.demo.adpulse.test` addresses, so a real address that leaked into the seed fails the run. Alternative: trust the demo data. A seed edit months later could put a real address in it.

### Safety checks before opening a page

The runner reads its base address from `HELP_SHOTS_BASE_URL` (default `http://127.0.0.1:5173`) and exits unless the host is `localhost` or `127.0.0.1`. It then runs one direct Prisma query with `DATABASE_URL` to confirm that the only organization in the database is the demo one, so no endpoint is added to the API. The default uses `127.0.0.1` because `localhost` can resolve to another local server on `::1` and the pictures would show the wrong app.

### Stable pictures

The runner opens a browser context with a 1280 by 800 viewport, a device scale of 1, the locale and time zone of the language being run, `reducedMotion: "reduce"`, a fixed clock through `page.clock`, and a style rule that disables transitions and animations. Fonts load from the app, so the runner waits for `document.fonts.ready`. It compares the new PNG bytes with the file on disk and writes only when they differ. The language is set through the same stored preference the app reads, so the real language switch is exercised.

### Staleness through git

The report command compares the modification commit time of each picture with two things: the scenario file, and the last commit touching the page files the article covers. The article's header lists page keys, and a map in `apps/help-shots/src/pages.ts` ties each key to a path in `apps/web/src`. It uses `git log -1 --format=%ct -- <path>`. File modification times lie after a checkout, and commit times do not.

### Output reaches the index command through the existing path

The generator writes where articles already point. `help:index` from `ai-assistant-help` uploads them. No new storage route is needed.

## Risks / Trade-offs

- [Scenarios break often as the interface changes] → That is the intended signal. A failure names the step, and fixing a scenario is a one-line change to a test id.
- [Fonts or rendering differ between machines, so pictures differ by pixels] → The report and the "write only when different" rule would show noise. The runner pins the browser version through Playwright's lockfile entry, and the first version is run on one machine, the maintainer's. A later change can move it to a container.
- [`data-testid` clutters the components] → The list is short, the ids are in one file, and no behavior changes.
- [The scan misses a name or a company in free text] → Masking is by marker for those. The seed holds invented names only, so a real one would have to be added on purpose.
- [The generator touches real data by mistake] → Two guards run before any page opens: the local address and the demo-only database. The generator also writes nothing to the database, because a scenario that creates something (a task, an invite) runs against the demo organization and the seed can be reset.
- [Playwright's browser download is large] → It is a one-time `npx playwright install chromium` for the developers who run this.

## Migration Plan

There is no schema change and no existing data is touched.

1. Add the `apps/help-shots` workspace and run `npm install`. Only the root lockfile changes, so container images are unaffected.
2. Add the `data-testid` and `data-mask` attributes in `apps/web`.
3. Seed the demo organization with `docker compose exec api npm run seed` and its mock-data step, then run `npm run help:shots`.
4. Commit the pictures with the articles in the same pull request, then run `npm run help:index` so the base picks them up.

Rollback: remove the workspace. The articles keep their last pictures.
