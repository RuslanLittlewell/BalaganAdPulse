## 1. Impact figures

- [ ] 1.1 Add a query to the `leads` module returning website leads by sending host for a project and a window, with the reach filter of the other intake queries, and export it through the module's `index.ts`
- [ ] 1.2 Add a query to the `integrations` module returning the number of campaigns an integration's account feeds, and export it through the module's `index.ts`
- [ ] 1.3 Write integration tests against the test database for both queries: counts per host, a window with none, a project the member does not reach, and campaigns per account. Run `npm test` and `npm run test:web` until both pass

## 2. Registry entries

- [ ] 2.1 Add `websiteKey.create` and `websiteKey.rotate`, calling the website key use cases, with the 7-day lead figure on rotate and with the key dropped from every return value
- [ ] 2.2 Add `websiteKey.sites` with host validation, the added and removed lists in the card, and the figure for each removed host
- [ ] 2.3 Add `websiteKey.remove` with the warning style and the 7-day lead figure
- [ ] 2.4 Add `adIntegration.leads` calling `setLeadsEnabled`, with the already-in-that-state answer and the warning style when turning off
- [ ] 2.5 Add `adIntegration.disconnect` with the account, the campaign count and the warning style, resolving candidates by provider and account when a project has several
- [ ] 2.6 Restrict every entry to the roles the matrix gives `integration` and `lead-intake-key`, and add no entry for connecting, replacing a token or refreshing
- [ ] 2.7 Write integration tests with the scripted model against the real database: each action creating its pending row and changing nothing, each confirm changing exactly what the spec says, the rotate making the old key refuse a lead, the removal making a lead refused, sites added and removed, an invalid host, the already-in-that-state answers, a key that already exists, no key to replace, two integrations on one project, a `MANAGER` offered the tools, and a `GUEST`, a `CLIENT_ADMIN` and a `PARTNER` offered none. Add the assertion that no stored row, tool result, card parameter or model request holds a key value, and a test that a pasted token reaches no tool. Run `npm test` and `npm run test:web` until both pass

## 3. Prompt and diagnosis link

- [ ] 3.1 Extend the system prompt with the integration rules: read status and intake before proposing, no secrets, no refresh, point to the screen for tokens, and the finding-to-fix table
- [ ] 3.2 Write tests that the prompt keeps each rule and each row of the table, and a scripted-model test that an `UNTAGGED_WEBSITE_LEADS` finding yields the article name and no action, and a `LEADS_NOT_ARRIVING` finding may yield the lead import action
- [ ] 3.3 Run `npm test` and `npm run test:web` until both pass

## 4. Web copy and checks

- [ ] 4.1 Add the card wording for each integration action and warning to `ru.ts` and `en.ts`, and make the result line link to the integration screen
- [ ] 4.2 Write a test for the result-to-link mapping of the new targets. Write no component test. Run `npm test` and `npm run test:web` until both pass
- [ ] 4.3 Add a line to the help articles on connecting a form and an ad account saying the assistant can change these settings after a confirm
- [ ] 4.4 On a demo organization with the flag on, ask for each action in both languages as a `MANAGER`, ask the same as a `CLIENT_ADMIN`, paste a fake token, ask for the website key, ask for a refresh, and try a message that tries to confirm for the member. Record each outcome against the spec
- [ ] 4.5 Run `openspec validate ai-assistant-integration-actions --strict`, then `npm test` and `npm run test:web` once more
