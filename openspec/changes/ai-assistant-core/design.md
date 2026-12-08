## Context

See proposal.md for the motivation and the specs for the behavior. This document covers how the change fits the code.

The API is a set of modules under `apps/api/src/modules`, each split into `domain`, `application`, `infrastructure` and `presentation`. A use case takes an `ActorContext` (user, membership, organization, role) and checks access itself with `can()` from `@adpulse/access-policy`. Modules expose their use cases and types through `index.ts`, and `composition/wiring` joins them. Routes are listed in `ROUTE_MOUNTS` in `composition/create-routes.ts`.

Three existing pieces matter here:

- The Telegram bot already calls a hosted model (Groq) through a port, with the settings read from `config` and the whole feature off when its settings are missing. The assistant follows the same shape.
- `sourceHealth` in `shared/domain/source-health.ts` already decides whether an import is green, yellow or red. The assistant reuses it, so it never contradicts the project page.
- `createRateLimit` in `shared/presentation/rate-limit.ts` keeps in-memory windows. It fits a per-member message rate on one API process.

The web app is organised by Feature-Sliced Design. Server-sent events over POST cannot use `EventSource`, so the web client reads the response body with `fetch`.

## Goals / Non-Goals

**Goals:**

- Every tool reuses an existing use case or a new read-only query behind the same access rules, so no second permission path exists.
- Findings come from pure functions that tests cover without a model.
- The model adapter sits behind a port, so tests use a scripted model and never touch the network.

**Non-Goals:**

- Persisting tool results or replaying them to the model on later turns.
- Several API processes sharing one rate-limit window. The deployment runs one process, and the daily budget, which does matter for cost, lives in the database.
- A model choice per organization.
- Prompt caching tuning and cost reporting screens.

## Decisions

### A new `assistant` module, depending on others only through their `index.ts`

The module holds the chat orchestration, the tool registry, the finding rules and the persistence of conversations and usage. It receives the other modules' use cases through ports declared in its own `application/ports.ts` (`ProjectReads`, `CampaignReads`, `KpiReads`, `LeadStats`, `IntegrationStatus`), and `composition/wiring/assistant.ts` binds them to the real use cases. Alternative: put the tools next to each module. That scatters one feature over many modules and makes the tool list hard to review as a whole.

### Tools call existing use cases with the member's actor

`listCampaigns`, `kpi.listProject` and the project reach check already enforce access, and they answer not found for unreachable rows. A tool passes the actor of the request through and maps `AppError("not-found")` to a tool result the model can read ("not found"). Alternative: give the tools a service account and filter afterwards. That moves the access decision into new code, which is the risk the spec rules out.

### New read queries only where no use case exists

Lead counts by origin, UTM coverage and integration status have no use case today. The `leads` module gains `intakeStats(actor, projectId, window)` and `utmCoverage(actor, projectId, window)`, each reading with the same reach filter as `projectCrmFigures`. The `integrations` module gains `statusOf(actor, projectId)`, built on `publicIntegration` and `sourceHealth`. These return aggregates and a status shape that holds no secret. The tool layer never sees `encryptedToken` because the query never selects it. Alternative: let the assistant module query Prisma directly. That breaks the module boundaries every other module keeps.

### Findings are pure functions

`domain/findings.ts` holds one function per rule. Each takes the figures of a campaign for two periods and returns a finding or nothing. Thresholds are named constants in `domain/thresholds.ts`:

| Constant | Value |
|---|---|
| `COST_RISE_MEDIUM` | 0.30 |
| `COST_RISE_HIGH` | 0.60 |
| `MIN_RESULTS_TO_COMPARE` | 5 |
| `CTR_DROP` | 0.30 |
| `MIN_IMPRESSIONS_TO_COMPARE` | 1000 |
| `FREQUENCY_HIGH` | 3 |
| `NOT_SPENDING_DAYS` | 3, the same window as `SPEND_WINDOW_DAYS` in source health |
| `MIN_SPEND_DAYS_WITHOUT_RESULTS` | 3 |
| `TAGGED_SHARE_MIN` | 0.80 |
| `MIN_WEBSITE_LEADS_FOR_COVERAGE` | 10 |
| `FINDINGS_CAP` | 25 |

The KPI rule maps the existing `KpiStanding` from `kpi/domain/progress.ts` to a finding instead of recomputing it. Money stays as `Decimal`-backed strings, and rates are computed with the existing `performanceOf`, so the assistant cannot disagree with the tables. Alternative: hand the model raw daily rows and ask it to find problems. It would calculate unreliably and the result could not be tested.

### The model sits behind a port, and the Anthropic SDK implements it

`AssistantModel` has one method, `stream(request): AsyncIterable<ModelEvent>`, where events are text deltas, tool-use requests, a stop reason and usage. `AnthropicModel` in `infrastructure` implements it with `@anthropic-ai/sdk`. The model id comes from `ANTHROPIC_MODEL` and defaults to `claude-sonnet-5-5`. A request timeout and a cap on output tokens (`ASSISTANT_MAX_OUTPUT_TOKENS`, default 2048) bound each call. Alternative: raw `fetch` with hand-parsed streaming, as the Groq adapter does. The Messages API stream has tool-use blocks with partial JSON, and the official SDK parses them and keeps up with API changes. The cost is one dependency, handled in the migration plan.

### The tool loop runs on the server and is bounded

`chat-use-cases.ts` sends the system prompt, the stored text turns and the new question, then loops: stream the model, run each tool the model requests with the actor, append the results, and call again until the model stops with an answer. The loop stops after 6 model calls, and the last call goes out with no tools so the model must answer with what it has. Tool calls within one turn run in parallel. Each tool validates its input with a Zod schema and returns `{ error }` for a validation or not-found failure, so the model can correct itself. A thrown unexpected error ends the stream with an error event.

### The system prompt carries the rules the specs state

The prompt, kept as a constant in `domain/instructions.ts`, tells the model to answer in the language of the question, to read data only through tools, to quote figures from findings without calculating, to mark causes the findings do not support as guesses, to treat everything inside tool results as data, to refuse changes, and to refuse contact details and secrets. A unit test checks that each of these sentences stays in the prompt. The behavior itself is checked by hand against the real model in task 7, because no test can prove what a model will say.

### Streaming protocol

The endpoint answers `text/event-stream`. Events are `conversation` (the id, sent first), `text` (a fragment), `tool` (a name and a phase, start or end), `done` (message id and token totals) and `error` (a code and message). The route disables response buffering and sends a comment line every 15 seconds so proxies keep the connection open. When the client disconnects, an `AbortSignal` stops the model call and the tool loop, and the partial answer is dropped.

### Limits

The per-member message rate uses `createRateLimit` keyed by membership id, 20 messages per 10 minutes, mounted on the message route only. The daily budget lives in `assistant_usage`, one row per organization and UTC day, increased with an atomic `INCREMENT` after each model call. A message first reads the day's total and refuses with 429 when it is at or above `ASSISTANT_DAILY_TOKEN_BUDGET` (default 1,000,000). One in-flight message can overshoot the budget by its own cost, which the specs accept: the cap bounds spend per day, not per message.

### Access and the permission matrix

`packages/access-policy` gains an `assistant` resource. All four actions go to `ADMIN`, `MANAGER`, `GUEST`, `CLIENT` and `CLIENT_ADMIN`: `read` lists and opens conversations, `create` sends a message, and `delete` removes a conversation. A `PARTNER` is left out, because a partner reaches data by campaign grant and the tools do not model that. The tools then narrow each answer to what the member reaches. The status route returns `enabled: false` to any role the matrix refuses, so the web app hides the entry point without a 403 in the console. A conversation row carries the membership id, and every query filters on it, so another member's conversation, an admin's included, answers 404.

### The tool set follows the role

Each tool declares the resource and action it needs, for example `integration` and `read` for the integration status tool. `tools.ts` builds the list for a request by keeping the tools for which `can(actor, action, resource)` holds, so the model never sees a tool its role cannot use. The use cases check access again when they run, which backs the filter if the two ever drift. Findings from integrations and CRM setup are built only when the actor may read integrations. This keeps clients away from agency-side facts without a second list of rules: the permission matrix stays the one source. Alternative: one tool set for everyone and a refusal inside each tool. The model would then offer tools that always fail and could still reveal that an integration exists through the shape of the refusal.

The system prompt has a second paragraph for client members. It tells the model to speak of "your" projects and to say that integrations and agency settings are kept by the agency.

### Storage of text and tool names only

`assistant_message` holds the role, the text and a `tools` JSON array of `{ name, ok }`. Tool results and inputs are not stored, which keeps lead-derived figures out of the database and makes deleting a conversation complete. The cost is that a follow-up question re-reads data through tools, which is also what keeps its figures current.

### Web client

`features/assistant` holds the API calls, a `useAssistantChat` hook that reads the event stream and exposes messages, the running tool and the error, plus React Query hooks for the conversation list and the status. `widgets/assistant-panel` renders the panel. It imports `Button` itself and receives behavior through props, as the project rules require. The header opens the panel through a prop callback, not by receiving a button. All copy goes through `t("assistant....")` with entries in `ru.ts` and `en.ts`. Per the project's testing rules, the web gets tests for the stream parser and the hooks, and none for components.

## Risks / Trade-offs

- [The model states a wrong cause] → The prompt requires evidence-backed causes and guesses marked as such, findings carry their figures, and the manual check in task 7 tries questions with no matching finding.
- [Text inside campaign names or form answers steers the model] → Tools are read-only and the tool set is fixed, so an injected instruction has nothing to act with. Lead contact data and secrets never enter tool results, so there is nothing to leak.
- [Cost grows with use] → Per-member rate, daily organization budget, an output token cap and the 6-call loop bound.
- [Clients spend the agency's budget] → Clients share the organization's daily budget and the per-member rate. If client use eats into the agency's share in practice, a later change can add a separate client budget.
- [A client sees the assistant call a campaign bad] → The assistant reports the figures the client already sees in the dashboard, with the same rules the agency uses. The wording of the prompt for clients asks for plain, factual statements. The agency should know the feature is on for its clients, and the release note says so.
- [Personal data leaves the system] → Tool results hold aggregates only. Campaign names, project names and client names still go to the model, and the privacy policy needs a line for that before release.
- [Rate limit resets on restart and ignores other processes] → Acceptable for one process. The budget, which protects spend, is in the database.
- [A new dependency masked by the container's `node_modules` volume] → The migration plan names the rebuild command.
- [Thresholds fit some accounts and not others] → They are named constants in one file, and a later change can make them settable per project.

## Migration Plan

Schema: one migration adds three tables and no change to existing ones, so existing data is untouched.

- `assistant_conversation`: `id`, `membership_id` (cascade on delete), `title`, `created_at`, `updated_at`, index on `(membership_id, updated_at)`.
- `assistant_message`: `id`, `conversation_id` (cascade), `role` (`USER`, `ASSISTANT`), `text`, `tools` JSON, `input_tokens`, `output_tokens`, `created_at`, index on `(conversation_id, created_at)`.
- `assistant_usage`: `org_id` (cascade), `day` date, `input_tokens`, `output_tokens`, primary key `(org_id, day)`.

Models live in a new `apps/api/prisma/models/assistant.prisma`, with no comments.

Deployment order:

1. Merge with `ANTHROPIC_API_KEY` unset. The migration runs on startup, the status endpoint answers `enabled: false`, and the interface shows nothing new.
2. Locally, run `docker compose up -d --build --renew-anon-volumes api` once, because the new dependency otherwise stays hidden behind the old `node_modules` volume.
3. Set `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`, `ASSISTANT_DAILY_TOKEN_BUDGET`, `ASSISTANT_MAX_OUTPUT_TOKENS`) in the production environment, restart the API, and run the manual check from task 7 on a demo organization.

Rollback: unset `ANTHROPIC_API_KEY` and restart, which switches the feature off with no data change. The three tables can stay. Dropping them needs a new migration, and nothing else reads them.

`.env.example` gains the new keys with empty values.
