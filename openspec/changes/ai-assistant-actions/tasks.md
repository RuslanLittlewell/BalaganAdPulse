## 1. Action framework

- [ ] 1.1 Add the `AssistantAction` model and its migration, and add `ASSISTANT_ACTIONS` to the config, default off, and to both `.env.example` files
- [ ] 1.2 Define the action registry types in `modules/assistant/application/actions.ts`: kind, resource, verb, input schema, `resolve` and `run`
- [ ] 1.3 Implement the repository with the conditional `PENDING` update that decides a confirm, expiry on read and on confirm, cancel, and the listing for a conversation
- [ ] 1.4 Implement the proposal path in the tool loop: build one tool per registry entry the actor may use, validate, resolve names, store the pending action and emit the `action` event, with the not-found and ambiguous tool errors
- [ ] 1.5 Implement `POST /api/assistant/actions/:id/confirm` and `POST /api/assistant/actions/:id/cancel` with the 404, 409 and 410 answers, a re-validation of stored parameters, and the use case called with the confirming request's actor
- [ ] 1.6 Add the finished-action lines to the context of the next message, limited to the last day and 10 lines
- [ ] 1.7 Update the system prompt for propose and confirm, and keep the refusals for deleting and role changes
- [ ] 1.8 Write tests with a scripted model and a fake registry entry: a proposal stores a row and changes nothing, a confirm runs once, two concurrent confirms run once, 409 on a done action, 410 after 10 minutes, cancel then confirm, another member's action answering 404 including an admin's, a use case refusal ending as failed, a role lost between proposal and confirm, an instruction hidden in tool data that confirms nothing, the follow-up line, deleting a conversation removing its actions, and the prompt keeping each rule. Run `npm test` and `npm run test:web` until both pass

## 2. Task and project actions

- [ ] 2.1 Add the registry entries `task.create` and `task.update` calling the task use cases, with the old and new values in the update card
- [ ] 2.2 Add `project.create` and `project.update` calling the project use cases, with the client move shown as from and to
- [ ] 2.3 Write integration tests against the real database for each entry: create with assignee, project and date, a personal task, an assignee outside the project, a client's task, a move to done, a new date, a client refused an update, a project beyond the tariff limit, a client's own project, another client's project, a rename, a move between clients, a client changing KPI tracking, and a delete request creating no action. Run `npm test` and `npm run test:web` until both pass

## 3. Team actions

- [ ] 3.1 Add `member.invite` calling the invite use case, with the registration link kept out of the action row, the result and the model context
- [ ] 3.2 Add `member.grantProject` and `member.revokeProject` reading `accessOf`, changing one project and submitting the full list through `setAccess`, with the warning flag on revoke
- [ ] 3.3 Make the assistant read the member's current projects before it proposes an access change, through the existing read tool set
- [ ] 3.4 Write integration tests against the real database: an invite with role and project, no link in the stored rows, a role the actor may not grant, the user limit, a guest without the tool, adding a project while keeping another, an already granted project, a member outside the actor's reach, removing a project while keeping another, the last-admin refusal, and a removal or role-change request creating no action. Run `npm test` and `npm run test:web` until both pass

## 4. Web cards

- [ ] 4.1 Extend the event reader and `useAssistantChat` with the `action` event, the confirm and cancel mutations, and the result state of each card
- [ ] 4.2 Add `ActionCard` to `widgets/assistant-panel`, with `Button` imported inside it, the warning style, the parameters in words, the result line with its link, and the failure message
- [ ] 4.3 Add the copy to `ru.ts` and `en.ts`
- [ ] 4.4 Write tests for the event reader's `action` event and for the confirm and cancel hooks, including a refused confirm. Write no component test. Run `npm test` and `npm run test:web` until both pass

## 5. Deployment gate and documents

- [ ] 5.1 Make the registry and the panel's card path depend on `ASSISTANT_ACTIONS`, and add the flag to the status endpoint so the panel knows
- [ ] 5.2 Document the flag, the confirm flow and the record of actions in the README

## 6. Check against the real model

- [ ] 6.1 Turn the flag on locally and, on a demo organization, ask for each action in both languages, a name that matches two projects, a name that matches none, a delete request, a role change request, and a message that tries to confirm for the member. Record each outcome against the specs
- [ ] 6.2 Repeat the main actions as a `CLIENT_ADMIN` and as a `GUEST`, and confirm the tools offered match the matrix
- [ ] 6.3 Run `openspec validate ai-assistant-actions --strict`, then `npm test` and `npm run test:web` once more
