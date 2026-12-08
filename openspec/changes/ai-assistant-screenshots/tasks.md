## 1. Workspace and safety

- [ ] 1.1 Add the `apps/help-shots` workspace with `@playwright/test`, a TypeScript config, and the scripts `help:shots` and `help:shots:stale` in the root `package.json`
- [ ] 1.2 Implement the safety guards: local-address check on `HELP_SHOTS_BASE_URL` (default `http://127.0.0.1:5173`) and the demo-only database check by a direct query
- [ ] 1.3 Implement the demo sign-in with the account of the role a scenario names
- [ ] 1.4 Write `node --test` tests for the guards: a local address, a production address, a database with only the demo organization and a database with another one. Run `npm test` and `npm run test:web` until both pass

## 2. Runner

- [ ] 2.1 Define the scenario types and the loader that finds every scenario file
- [ ] 2.2 Implement the runner: one browser context per scenario and language, the fixed viewport, scale, clock, reduced motion and animation-off rule, waiting for fonts, and the 10-second wait for each target
- [ ] 2.3 Implement marking: the outline and number badge drawn over each target and removed after the picture
- [ ] 2.4 Implement masking by `data-mask` and the page text scan for phone numbers and emails outside masked elements, with the demo-domain exception
- [ ] 2.5 Implement the file writer that saves `docs/help/images/<article>/<step>.<language>.png` only when the bytes differ, and the final report with the failure exit code
- [ ] 2.6 Write `node --test` tests for the pure parts: the scan and its demo-domain exception, the writer's compare-before-write, the report's exit code, and the badge numbering. Run `npm test` and `npm run test:web` until both pass

## 3. Targets in the web app

- [ ] 3.1 Create `apps/web/src/shared/config/help-targets.ts` listing every `data-testid` the scenarios use
- [ ] 3.2 Add the `data-testid` attributes to the marked elements for the fourteen articles of `ai-assistant-help`, and `data-mask` to the elements that show member and lead names, emails, phones and avatars
- [ ] 3.3 Run `npm run test:web` and the type check, and confirm the attributes change no behavior or style

## 4. Scenarios

- [ ] 4.1 Seed the demo organization with fixed, fake content on the `demo.adpulse.test` domain, covering the pages the scenarios visit
- [ ] 4.2 Write the fourteen scenarios, one per article of `ai-assistant-help`, each with the role it needs
- [ ] 4.3 Run `npm run help:shots`, review every picture for the right mark and for leaked data, fix scenarios and masks until all pass, and commit the pictures with the articles

## 5. Staleness report

- [ ] 5.1 Implement the page-key to path map and the report command using commit times from git
- [ ] 5.2 Write tests for the report against a temporary git repository: a scenario edit, a page change, and nothing stale. Run `npm test` and `npm run test:web` until both pass

## 6. Documents and checks

- [ ] 6.1 Document the one-time browser install, the commands, the scenario format and the target list in CONTRIBUTING
- [ ] 6.2 Run `npm run help:index` and ask the assistant one question per article to confirm the pictures appear in its answers
- [ ] 6.3 Run `openspec validate ai-assistant-screenshots --strict`, then `npm test` and `npm run test:web` once more
