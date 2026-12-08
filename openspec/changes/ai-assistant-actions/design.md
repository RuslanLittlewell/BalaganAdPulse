## Context

See proposal.md for the motivation and the specs for the behavior. This change adds writes to the assistant module from `ai-assistant-core`. That module builds its tool list per request from the permission matrix, streams events, and stores conversations per member.

Facts about the use cases this change calls:

- `tasks` has `create`, `update` and related use cases with their own `assertCan` and reach checks.
- `projects` has `create(actor, NewProject)` and `update(actor, id, ProjectChange)`, where `NewProject` carries `clientId`, `name` and `memberIds`, and `ProjectChange` carries `clientId`, `name` and `kpiTracked`.
- `invites` has `create(actor, CreateInviteInput)` with `role`, `projectIds`, `clientId` and `email`.
- `members` has `accessOf(actor, id)` and `setAccess(actor, id, input)`, which replaces a member's grants.
- The permission matrix gives `invite` create to `ADMIN` and `CLIENT_ADMIN`, `member` update to `ADMIN`, `task` update to staff, and `project` create and update to staff and clients.
- Each use case writes its own audit event, and the tariff gate runs inside the use cases that add users or projects.

## Goals / Non-Goals

**Goals:**

- The member decides every change. The model cannot cause a write by any wording of its output or of the data it reads.
- Actions reuse the use cases, so no rule is written twice.
- Adding a new action later means writing one registry entry, which the integration change does.

**Non-Goals:**

- Undoing a confirmed action.
- Running several actions as one transaction. Each action stands alone, and the model proposes them one by one.
- Scheduled or background actions.
- Deleting anything, and changing roles.

## Decisions

### A pending action is a database row, and confirming is an HTTP route

`assistant_action` stores the proposal. `POST /api/assistant/actions/:id/confirm` is called by the panel's confirm button with the member's session. The model has no tool named confirm, and no route accepts a confirm from the tool loop. This is what makes prompt injection harmless: text in the data can at most produce a card, and a human presses the button. Alternatives: let the model confirm after the member types "yes" in the chat. The model would decide whether a message means yes, and injected text could pose as one. A signed token in the card, checked on confirm: the row plus the session already carry the same guarantee with less code.

### An action registry maps each kind to a handler

```
{ kind: "task.create", resource: "task", verb: "create",
  input: z.object({ ... }),
  resolve(actor, input): resolved params + summary,
  run(actor, params): result }
```

`resolve` turns names into ids using reach-checked lookups and builds the card text. `run` calls the use case. The registry drives three things: the tool list (a tool per entry the actor may use, by `can(actor, verb, resource)`), the proposal route inside the tool loop, and the confirm route. Alternative: one hand-written tool per action with its own code path. That repeats the validation and the card logic and lets the three places drift.

### Names resolve by lookup, ambiguity goes back to the model

`resolve` searches the member's reachable projects, clients and members by name, case-insensitive, with exact matches first. One match proceeds. Zero returns a not-found tool error. Several return the candidates (id and name) as a tool error "ambiguous", and the model asks the member. The parameters stored in the pending action hold ids and display names, so the card text and the run use the same record.

### Confirm re-checks everything

`run` calls the use case with the actor built from the confirm request's session, not the actor saved at proposal time. A role or reach that changed between the two makes the use case refuse, and the action ends as failed. The stored parameters are validated again with the same Zod schema. Ids are used as given, and the use case checks reach on each.

### State machine and concurrency

Statuses: `PENDING`, `RUNNING`, `DONE`, `FAILED`, `CANCELLED`, `EXPIRED`. Confirm does one conditional update from `PENDING` to `RUNNING` with `UPDATE ... WHERE status = 'PENDING' AND expires_at > now() RETURNING`, so two confirms cannot both run. The loser gets 409. A `RUNNING` row older than 5 minutes, left by a crash, reads as `FAILED`. Expiry is evaluated on read and on confirm, and no background job is needed. The final status and the result or the failure message are written after the use case returns.

### The result reaches the model on the next turn

After a confirm, the panel shows the card result. When the member sends the next message, the server adds one line per finished action of the conversation to the context ("Action done: task created, id ..."), built from the action table. The model can then answer "did it work" without a tool call. Only the kind, status and the id or message go in, never more.

### Links and secrets

The result holds an id and a path the panel turns into a link (for a task, a project or an invitation). An invitation's registration link is not stored in the action row or sent to the model. The panel's result line links to the members screen, where the member copies it.

### Tools are offered by the matrix, and the prompt changes

The registry reuses the filter from the read tools. A `GUEST` and a `PARTNER` have no write verb in the registry, so they get no action tool. The system prompt's rule "the assistant only reads" becomes: propose through the action tools, say that a change waits for confirmation, never say a change is done before the confirm, and refuse deletes, role changes and removal of members. Tests keep each of these sentences in the prompt.

### Web: cards through props

An `ActionCard` component in `widgets/assistant-panel` renders the card, imports `Button` itself, and receives `onConfirm` and `onCancel` through props. The panel's hook (`useAssistantChat`) adds an `action` event to the message and calls the confirm and cancel routes through React Query mutations. A destructive card uses the warning style by a flag on the action kind. No component test is written, per the project rules, and the hook and the event parser are tested.

### Alternatives for the access actions

`setAccess` replaces a member's grants. The registry entry reads `accessOf`, adds or removes the one project, and submits the full list. Doing so keeps other grants intact, and the use case still checks the rest. A dedicated "add one grant" use case would be cleaner, but it would change the members module for this one caller.

## Risks / Trade-offs

- [The model proposes the wrong record] → The card shows names and the member confirms. Ambiguity returns candidates instead of a guess.
- [The member confirms without reading] → Warning style for access removal, short cards, and parameters in plain words. The assistant cannot press the button.
- [Two confirms race] → One conditional update decides the winner.
- [Read-then-replace on grants races with another edit] → The action reads and writes inside one request and the use case checks the final state. A concurrent edit in that window is possible, as it is in the interface, and the audit event shows both changes.
- [An action's id is guessable] → Ids are random UUIDs, and the route returns 404 for another member's action.
- [Costs and rates] → Proposals count as messages in the existing rate limit and budget. Confirm and cancel cost no tokens.
- [The next turn grows with old action lines] → Only actions of the last day and at most 10 lines go in.

## Migration Plan

One migration adds a table and changes no existing one, so existing data is untouched.

`assistant_action`: `id`, `conversation_id` (cascade), `membership_id`, `kind`, `params` JSON, `summary`, `status`, `result` JSON, `failure`, `expires_at`, `created_at`, `finished_at`. Indexes on `(conversation_id, created_at)` and `(membership_id, status)`. The model goes in `apps/api/prisma/models/assistant.prisma` beside the others, with no comments.

Deploy: merge and deploy the API and web together, because the web panel must understand the `action` event. The API change alone is harmless: the model would propose cards that an old panel cannot confirm, so the registry stays disabled until the web version ships. A config flag, `ASSISTANT_ACTIONS` (default off), carries that gate. After both are live, turn it on for a demo organization first, run the checks of task 6, then enable it everywhere.

Rollback: unset `ASSISTANT_ACTIONS`. Pending actions expire on their own, and finished ones stay as a record.

## Open Questions

- Whether an organization admin should be able to switch actions off for the clients of the organization. The specs do not require it, and a switch can be added later without changing them.
