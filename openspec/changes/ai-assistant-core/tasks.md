## 1. Foundations

- [ ] 1.1 Add the `assistant` resource to `packages/access-policy` with all four actions for `ADMIN`, `MANAGER`, `GUEST`, `CLIENT` and `CLIENT_ADMIN`
- [ ] 1.2 Add `apps/api/prisma/models/assistant.prisma` with `AssistantConversation`, `AssistantMessage` and `AssistantUsage`, create the migration with `prisma migrate dev`, and confirm it applies to a copy of the development database without touching existing rows
- [ ] 1.3 Add `@anthropic-ai/sdk` to `apps/api`, and add an `assistant` section to `shared/infrastructure/config.ts` that reads `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `ASSISTANT_DAILY_TOKEN_BUDGET` and `ASSISTANT_MAX_OUTPUT_TOKENS`, and is `null` when the key is missing
- [ ] 1.4 Add the four keys with empty values to `.env.example` and `apps/api/.env.example`
- [ ] 1.5 Cover the permission matrix rows and the config parsing (key missing, defaults, invalid budget) with tests, and run `npm test` and `npm run test:web` until both pass

## 2. Findings rules

- [ ] 2.1 Create `modules/assistant/domain/thresholds.ts` with the named constants from the design
- [ ] 2.2 Implement the campaign rules in `domain/findings.ts` as pure functions: `NOT_SPENDING`, `SPEND_WITHOUT_RESULTS`, `COST_RISING`, `CTR_FALLING`, `FREQUENCY_HIGH` and `KPI_BEHIND`, with the evidence figures on each finding and the skip notice when a previous period is empty
- [ ] 2.3 Implement the project rules in `domain/project-findings.ts`: `AD_IMPORT_FAILING`, `LEAD_IMPORT_FAILING`, `LEADS_NOT_ARRIVING` and `UNTAGGED_WEBSITE_LEADS`, using `sourceHealth` for the import states
- [ ] 2.4 Implement ordering by severity then spend, and the cap of 25 with the count of the rest
- [ ] 2.5 Write a unit test for every rule at its boundary values (exactly 30 percent, 5 results, 1,000 impressions, 80 percent, 10 leads), for the skipped comparison, for ordering and for the cap, and run `npm test` and `npm run test:web` until both pass

## 3. Read queries in other modules

- [ ] 3.1 Add `intakeStats(actor, projectId, window)` to the `leads` module, counting leads by origin for the window with the reach filter of `projectCrmFigures`, and export it through the module's `index.ts`
- [ ] 3.2 Add `utmCoverage(actor, projectId, window)` to the `leads` module, counting website leads, those with both `utm_term` and `utm_content`, and those linked to a campaign
- [ ] 3.3 Add `statusOf(actor, projectId)` to the `integrations` module, returning the public status fields, the lead import fields, the source health, and whether a website key exists with its site count, and never selecting a token or the key value
- [ ] 3.4 Write integration tests against the test database for the three queries: counts per origin, coverage with partly tagged leads, the empty case, a project the member does not reach, another organization's project, and a result that holds no secret field. Run `npm test` and `npm run test:web` until both pass

## 4. Tools and the chat core

- [ ] 4.1 Declare the read ports in `modules/assistant/application/ports.ts` and write `composition/wiring/assistant.ts` binding them to the project, campaign, KPI, lead and integration use cases
- [ ] 4.2 Implement the tools in `application/tools.ts`: `list_projects`, `get_campaign_figures`, `analyze_project`, `analyze_all_projects`, `get_lead_intake`, `get_utm_coverage` and `get_integration_status`, each with a Zod input schema, a declared resource and action, the actor passed through, not-found and validation failures returned as tool errors, and period defaults and limits from the spec
- [ ] 4.3 Write the system prompt in `domain/instructions.ts` with every rule the design lists, and the extra paragraph for client members
- [ ] 4.4 Define the `AssistantModel` port and implement `AnthropicModel` in `infrastructure/anthropic-model.ts` with streaming, tool-use blocks, a request timeout and the output token cap
- [ ] 4.5 Implement the chat use case in `application/chat-use-cases.ts`: budget check, conversation creation, the bounded tool loop with a final call that has no tools, parallel tool runs, usage recording, abort on disconnect, and storing the question and the answer with tool names only
- [ ] 4.6 Implement the Prisma repositories for conversations, messages and daily usage, filtering every conversation query on the membership id
- [ ] 4.7 Write tests with a scripted model: a plain answer, a tool call then an answer, two parallel tool calls, the sixth-call cutoff, a not-found tool result, an upstream failure mid-answer, usage totals after a call, the budget refusal and the next-day reset, a follow-up that receives earlier texts but not earlier tool results, and a check that no stored row holds a tool result. Add tests that the tool list for a `CLIENT` leaves out the integration status tool and the integration findings, that a manager gets them, and that the prompt keeps each required rule, including the client paragraph. Run `npm test` and `npm run test:web` until both pass

## 5. HTTP surface

- [ ] 5.1 Implement the routes in `presentation/http`: `GET /api/assistant/status`, `GET` and `DELETE` for conversations, and `POST /api/assistant/conversations/:conversationId/messages` streaming server-sent events with the five event kinds, the keep-alive line and the disconnect abort
- [ ] 5.2 Add the Zod schemas (text between 1 and 4000 characters, `new` or a uuid as the conversation id), the per-member rate limit of 20 messages per 10 minutes on the message route, and the 429 responses with `Retry-After` and the budget message
- [ ] 5.3 Mount the routes in `ROUTE_MOUNTS` and `create-routes.ts`, wire the module in `create-container.ts`, answer 503 on every route but status when the assistant is off, and add the OpenAPI document for the endpoints
- [ ] 5.4 Write Supertest tests against the real database with the scripted model: status on and off, status for a `PARTNER`, 403 for a partner, a successful chat for a `CLIENT`, 503 when off, a streamed answer with its events in order, 400 on empty and on over-long text, the twenty-first message, the budget refusal, listing newest first, reading, deleting, 404 on another member's conversation including an admin's request, 404 from a tool for a project outside the member's grants, and 404 from a tool when a client asks about another client's project. Run `npm test` and `npm run test:web` until both pass

## 6. Web panel

- [ ] 6.1 Create `features/assistant` with the API calls, the event-stream reader, the `useAssistantChat` hook, and React Query hooks for the status and the conversation list
- [ ] 6.2 Create `widgets/assistant-panel` with the message list, the streaming answer, the tool notice, the input, the conversation list, new and delete actions, and the error display. The panel imports `Button` itself and takes its behavior through props
- [ ] 6.3 Add the header entry point shown only when the status is enabled, opening the panel through a callback prop
- [ ] 6.4 Add every label to `ru.ts` and `en.ts` and read them through `t("assistant....")`
- [ ] 6.5 Write tests for the stream reader (fragments split across chunks, each event kind, an error event, an abort) and for the hooks that render nothing (status, conversation list, send with a refused response). Write no component test. Run `npm test` and `npm run test:web` until both pass

## 7. Check against the real model and documents

- [ ] 7.1 Set a real key in the local environment, run the stack with `docker compose up -d --build --renew-anon-volumes api`, and ask the assistant on a demo organization: a weekly summary, a question no finding explains, a request to change data, a request for a lead's phone number and a request for a website key. Record each answer against the spec
- [ ] 7.2 Change the README line that says AI analysis is out of scope, and document the new settings and the privacy note in the README
- [ ] 7.3 Run `openspec validate ai-assistant-core --strict`, then `npm test` and `npm run test:web` once more
