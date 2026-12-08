## Context

See proposal.md for the motivation and the spec for the behavior. This change adds entries to the action registry from `ai-assistant-actions`. The framework, the confirm route, the card and the state machine already exist, so this design covers only what is new.

Use cases the entries call:

- `leads` module, website key use cases: `read`, `create`, `rotate`, `allowSites`, `remove`, each checking `can(actor, verb, "lead-intake-key")` and project reach, and each writing an audit event.
- `integrations` module: `list`, `setLeadsEnabled` and `disconnect`, each with its own reach and role checks and its own audit event.
- The permission matrix gives `integration` and `lead-intake-key` to `ADMIN` and `MANAGER` only.
- `ai-assistant-core` already has the read tools `get_integration_status` and `get_lead_intake`, and the integration findings.

## Goals / Non-Goals

**Goals:**

- Every action that can stop data or leads carries a number the member can weigh before confirming.
- No secret value ever enters the model's context, a stored row or a card.
- Diagnosis and fix connect in one conversation.

**Non-Goals:**

- Token entry, account sign-in and replacement of a token. These need the member's own session with the ad platform.
- A manual refresh. See below.
- A rollback of a confirmed action.

## Decisions

### Entries follow the registry pattern

Each action is one registry entry with its resource and verb, so the tool list and the role filter come from the framework. The kinds are `websiteKey.create`, `websiteKey.rotate`, `websiteKey.sites`, `websiteKey.remove`, `adIntegration.leads` and `adIntegration.disconnect`. Their `run` functions call the use cases named above with the confirming member's actor. Alternative: a separate confirm path for integrations with a typed phrase. The framework's confirm is already a human click on a route the model cannot call, and a second mechanism would add code without a new guarantee.

### Impact lines are computed at proposal time from live data

`resolve` for the entries that can stop data reads one number and puts it in the card parameters:

- Key rotate, site removal and key removal: leads that arrived through the key in the last 7 days, from the lead intake query of `ai-assistant-core` (website leads by origin), and for site removal the count for that site's host.
- Disconnect: the number of campaigns the integration feeds, from the campaign repository filtered by the integration's account.

The number goes in the card and in the stored action, and the model sees it in the tool result so its text can repeat it. If the read fails, the proposal still goes ahead with a card line saying the figure is unavailable, and the card keeps the warning style. Alternative: block the proposal on a failed read. A broken read would then stop the member from fixing the very problem they came to fix.

### Secrets by omission

The website key use cases return the key. The registry entries drop it before returning: `run` returns `{ done: true, target: "integration-screen", projectId }` and nothing else, and a test asserts that no stored row, tool result, card parameter or model request contains the key value. This follows the same rule as the read tools in `ai-assistant-core`, where the status query never selects secrets. The panel turns `target` into a link, so the member copies the key where it already appears.

### A pasted token is only text

A member may paste a token into the chat. The message is stored as the member wrote it, as any message is, because the chat stores the member's text. No tool takes a token as input, the registry has no connect entry, and the prompt tells the model to ask the member to use the screen and to avoid repeating the value. The spec limits what the system does with the pasted text, not what the member types. A scan that redacts token-like strings from stored messages would be a next step, and is not in this change.

### No manual refresh

`integrations.sync` runs a real import against the ad platform. On an organization whose integrations are placeholders, such as the demo organization, it replaces good data with an error, and on a real organization it can burn API quota. The project page already has the button for a member who means it. The assistant explains where it is.

### Reading before proposing

The prompt tells the model to read the integration status and the lead intake before it proposes a key or lead-import action, and to quote the figures. A test with the scripted model checks that the tool list for a staff member carries both read tools next to the actions, and the manual check in task 4 confirms the model uses them.

### Fix suggestions come from findings

The finding kinds map to a short table kept in the prompt: `LEAD_IMPORT_FAILING` with a token reason maps to the connect article, `UNTAGGED_WEBSITE_LEADS` to the UTM article, `LEADS_NOT_ARRIVING` to the lead import action and the connect article. Only the second and third row can end in a proposal. The table is in `domain/instructions.ts` so a test can check it.

## Risks / Trade-offs

- [A member confirms a rotate and forgets that forms use the old key] → The warning, the 7-day lead figure and the result line that tells them to update the forms.
- [The lead figure is stale or wrong] → It comes from the same query as the diagnosis tool, tested in `ai-assistant-core`, and the card says "in the last 7 days".
- [A pasted token stays in a stored message] → Messages belong to the member, are deletable, and are never sent to a tool. A redaction pass is noted for later.
- [The model proposes the wrong integration when a project has two] → Resolution returns candidates with provider and account, and the card names the account.
- [Disconnect is irreversible without a sign-in] → The warning says so, and the assistant points to the connect article.
- [Demo organizations lose their placeholder integrations to a disconnect] → The card names the account, and nothing else protects them. Staff who disconnect a demo integration would do the same in the interface.

## Migration Plan

No schema change and no data change. The entries go behind the existing `ASSISTANT_ACTIONS` flag, so deploying this change with the flag on enables them for staff roles at once.

1. Deploy with the flag as it is. If the flag is on, the integration actions appear for staff.
2. Run the checks of task 4 on a demo organization first.
3. Roll back by removing the entries or by turning the flag off, which also stops the task and team actions.

## Open Questions

None that change the specs or the tasks.
