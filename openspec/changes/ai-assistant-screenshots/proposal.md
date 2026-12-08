## Why

The help articles from `ai-assistant-help` need a screenshot for most steps, with the right button marked. Taking them by hand costs hours per article, and every interface change makes some of them wrong. A wrong picture in an instruction does more harm than no picture. A generator that drives the real app and takes the pictures again on demand removes both problems.

This change builds on `ai-assistant-help`. Archive that change first.

## What Changes

- Add a Playwright-based generator in a new workspace, `apps/help-shots`. It signs in to a seeded demo organization, runs scripted scenarios step by step, marks the target element of each step, and saves a screenshot per step and per language.
- Describe each scenario in a typed file beside its article: the page to open, the elements to mark, and the actions to run before the next picture.
- Add stable `data-testid` attributes to the elements the scenarios mark, so a redesign of the styles does not break them.
- Mark the target with an outline and a number drawn on the page before the picture, and cover personal data of the demo organization with a blur.
- Make the generator tell the author when a target is missing, which means the interface changed and the article may be wrong.
- Write the pictures where the article files expect them, and report which articles have pictures older than their scenario or older than the last change to the pages they cover.
- Run it by a command, `npm run help:shots`, and keep it out of `npm test`.

Out of scope: running the generator in CI, recording video, and generating articles' text.

## Capabilities

### New Capabilities

- `help-screenshots`: scenarios, the generator, marking and masking, staleness reporting and where the pictures go.

### Modified Capabilities

None.

## Impact

- New workspace `apps/help-shots` with a dev dependency on `@playwright/test`. It is not part of the API or web images.
- `apps/web`: `data-testid` attributes on the marked elements. No behavior change.
- `docs/help/images/`: generated pictures, committed.
- The seed: the demo organization needs fixed, fake content so pictures are stable. It reuses the existing mock-data seed.
- Developers run a one-time `npx playwright install chromium`.
