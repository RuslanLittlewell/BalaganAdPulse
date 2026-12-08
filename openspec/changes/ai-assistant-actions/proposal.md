## Why

Once the assistant explains what is wrong or how to do something, the member often has to do the work by hand: create the task, invite the colleague, give them a project. The assistant can do these steps for the member, if the member stays in control. This change lets the assistant propose a change, shows it as a card, and runs it only after the member confirms.

This change builds on `ai-assistant-core`. Archive that change first. Integration settings are a separate change, `ai-assistant-integration-actions`, because they carry the most risk.

## What Changes

- Add a propose, confirm, run flow. The model can only propose an action. A proposal becomes a stored pending action and a card in the panel. A confirm button, which is a plain request from the member's browser and not a model tool, runs it.
- Run each confirmed action through the existing use case with the confirming member's own actor. The permission checks, the tariff limits and the audit events of the use case apply as they do for the interface.
- Add actions on tasks: create a task, change a task's fields or status.
- Add actions on projects: create a project, edit a project's name, client, KPI tracking and members.
- Add actions on the team: invite a member with a role and projects, give a member access to a project, take a project away from a member.
- Show the result of each action in the conversation, with a link to what was made.
- Expire a pending action after 10 minutes, and let the member cancel it.
- Keep a record of each proposed, confirmed, cancelled and failed action.

Out of scope: deleting members, projects or tasks, changing a member's role, integration settings (the next change), undoing a confirmed action, and actions for a `GUEST` or a `PARTNER`.

## Capabilities

### New Capabilities

- `assistant-actions`: the propose, confirm and run flow, the pending action record, expiry, cancel, the card and the safety rules.
- `assistant-work-actions`: the task and project actions.
- `assistant-team-actions`: the invite and project access actions.

### Modified Capabilities

None.

## Impact

- `apps/api`: new tools that propose, a new `assistant_action` table and migration, confirm and cancel routes, an action registry that maps each action kind to a use case, and wiring to the task, project, invite and member use cases.
- `apps/web`: action cards in the panel with confirm and cancel buttons, the result line, and new copy in `ru.ts` and `en.ts`.
- The system prompt changes: the "assistant only reads" rule becomes "the assistant proposes and the member confirms".
- Data: every action writes through an existing use case, so existing audit events record the change. Existing rows are untouched.
- Cost: proposals cost tokens like any message. Confirming costs none, because it does not call the model.
