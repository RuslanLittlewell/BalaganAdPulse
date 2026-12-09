## Context

See proposal.md for the motivation. Steps are computed from the organization's data each time the list is read (`domain/steps.ts`), so a step has no stored state; only the welcome and the hiding of the whole list are stored, on the membership. The platform administrator's table computes the same steps for the whole organization from counts, with the Telegram step done when any active `ADMIN` linked it.

## Goals / Non-Goals

Goals: skip stored per membership and step, shown to the person, and visible to the platform administrator as a red mark.

Non-goals: undoing a skip, skipping on behalf of another person, any report of skips outside the platform administrator's list.

## Decisions

A table `onboarding_skip` holds `membership_id`, `step` and `created_at`, with a unique pair of the first two and a cascade from the membership. Alternative: a text array column on `membership`. Rejected, because the platform query needs to read skips of all administrators and a table reads with one grouped query, while an array would add a column to the hottest table for a rarely used value.

The step list in the domain gets a `skipped` flag. `done` wins: a step the data shows as done is reported as not skipped, so a stored skip never hides progress and needs no cleanup when the person later does the step.

Order is computed as before, with the open step being the first one that is neither done nor skipped. A skipped step is never locked. The list ends when every step is done or skipped, which the web reads from the same flags.

The step enum moves `telegram` to the front of the admin and manager lists in `STEPS_BY_ROLE`. The order is data in one place, so no migration is needed; people who already have the list see the new order the next time they open it.

For the platform administrator, the registry reads the skips of active `ADMIN` memberships of the listed organizations in one grouped query and passes them to `organizationSteps`, which marks a step skipped when it is not done and the organization has a skip for it. Alternative: count a skip only when every administrator skipped it. Rejected, because one administrator passing a step over already says the organization does not do it in the way the agency expects, and the platform administrator wants to see it.

The route is `POST /api/onboarding/steps/:step/skip`. The step name is validated against the caller's own list, so a manager skipping `kpi` is answered 404 and nothing is stored. The route is idempotent.

The dialog shows a small "Пропустить" button on every step that is not done and not skipped, a "Пропущено" label on a skipped step with its "go" action kept, and renames the footer button to "Пропустить всё".

## Risks / Trade-offs

A person skips the Telegram step by habit and never gets reminded → the skipped step stays in the list and the platform administrator sees it in red, which is the point of the mark.

The menu count shows done steps out of all steps, so an item whose steps are all skipped disappears with a count below the total → intended, the item leaves when nothing is left to handle.

## Migration Plan

One additive migration creates `onboarding_skip`. Nothing existing changes, and rollback is dropping the table and the code that reads it.
