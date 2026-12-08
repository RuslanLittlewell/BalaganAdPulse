## Why

Integration settings decide where the data and the leads of every project come from. The assistant already reads their status and can name the cause of a failed import. The member then has to leave the chat, find the screen and make the change. Letting the assistant propose these changes closes that loop. These settings can also stop data or leads from arriving, so they get their own change with stricter rules than the task and team actions.

This change builds on `ai-assistant-actions` and `ai-assistant-core`. Archive both first.

## What Changes

- Add integration actions to the registry from `ai-assistant-actions`, each run through the existing use case after the member confirms.
- Website lead intake: create a project's website key, replace it, change the sites allowed to send leads, and remove the key.
- Ad integrations: turn lead import on or off for an integration, and disconnect an integration.
- Show an impact line on every card, worked out from live data: how many leads arrived through the key this week, how many campaigns an integration feeds.
- Use the warning style and stronger wording for every action that can stop data or leads: replacing or removing a key, and disconnecting.
- Keep every secret out of the chat. A new website key is never shown to the model or stored in the action. The result sends the member to the integration screen to copy it.
- Offer these actions to staff roles only, because the permission matrix keeps integrations from clients.
- Teach the assistant to link the diagnosis to the fix: when it finds `LEAD_IMPORT_FAILING` or `UNTAGGED_WEBSITE_LEADS`, it can propose the matching action or point to the help article.

Out of scope: connecting a new ad account or replacing a token (a sign-in or a token that must not pass through a chat), running a manual refresh of an import, changing OAuth settings, and any integration for a `CLIENT`, `GUEST` or `PARTNER`.

## Capabilities

### New Capabilities

- `assistant-integration-actions`: the integration actions, their impact lines, the secret rules and who may use them.

### Modified Capabilities

None.

## Impact

- `apps/api`: new registry entries in the assistant module, wired to the website key use cases of the `leads` module and the integration use cases of the `integrations` module. Two read queries for the impact lines. No schema change.
- `apps/web`: card copy and the warning wording in `ru.ts` and `en.ts`. No new component.
- Help articles: the articles for connecting a form and an ad account gain a line that the assistant can change these settings after a confirm.
- Existing audit events record each change, because the use cases write them.
