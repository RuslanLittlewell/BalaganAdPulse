## Context

The platform list reads organizations through `PrismaOrganizationRegistry`. Onboarding
steps are defined in `modules/onboarding/domain/steps.ts` and computed per membership
from organization facts. Presence is an in-memory registry and cannot answer for the
time before a restart. Sign-in belongs to a person, not to a membership: the person
signs in once and then works in the organizations they belong to.

## Goals / Non-Goals

**Goals:**
- Show onboarding progress and last activity per organization in the platform list.
- Keep the step rules in one place.
- Add no database write to the request path.

**Non-Goals:**
- A per-member activity view or a history of activity.
- Changing the in-app first-steps list or presence.

## Decisions

- **Reuse the presence principle.** The registry already refreshes each person's
  `lastSeenAt` in memory on every authenticated request. The presence service stores that
  moment in `User.lastActiveAt` at three points it already knows: when a person joins,
  when they leave (sign-out, or the sweep, which carries the exact `lastSeenAt`), and
  when the server stops gracefully, for everyone still in the registry. Requests in
  between stay in memory, so the request path gains no database write. The writes are fire
  and forget, and a failure is logged and never fails the request.
- **Store it on `User`, never on `Membership`.** `Membership` carries `updatedAt
  @updatedAt`, which Prisma moves on every `update`, so a write there would turn "last
  change of the membership" into "last activity". `app_user` has no `updatedAt`, so the
  activity write is a plain update of the one `lastActiveAt` column and touches no
  other timestamp. No raw SQL is needed. If the column ever moves to a table with
  `@updatedAt`, the write must become raw SQL that leaves that column alone.
- **Organization activity is the maximum over members.** The registry takes the maximum
  `lastActiveAt` over the users of the organization's active memberships. For a person
  who is online now, the platform list uses the registry's current `lastSeenAt` instead,
  so an active account shows the time of its latest request. A person who belongs to
  several organizations marks all of them. The platform administrator has no membership
  and marks none.
- **Compute organization progress with the existing step rules.** Export a function
  that takes the tariff and organization facts and returns the `ADMIN` steps, reusing
  `stepsFor` and the done checks. The team step needs "other staff or pending invites",
  so for an organization it counts all active staff beyond the first plus pending
  employee invites. Telegram is done when any active `ADMIN` has linked it.
- **Batch the facts.** The registry loads counts for all organizations with grouped
  queries (`groupBy` on clients, projects, integrations, memberships, invites), not one
  query set per organization, so the list stays flat as accounts grow.
- **Response shape.** Each organization gains `onboarding: { steps: [{ key, done }] }`
  and `lastActiveAt: string | null`. Both are additive.
- **Keep the data out of every other response.** `lastActiveAt` is selected only by the
  platform registry. Existing user and membership serializers use explicit field lists,
  so the new column does not reach them; a test pins `/api/auth/me` and the member list
  against it. The platform routes already require the platform administrator.

## Risks / Trade-offs

- After a crash the stored moment is the one from arrival, so the tail of that session is lost → accepted; a graceful stop flushes the exact moment.
- The presence window is five minutes, so a person returning within it is not a new arrival and writes nothing → intended; the in-memory moment covers it.
- Existing users have no stored moment until their next arrival → the table shows a dash until then.
- The platform list reads the registry of one server process → fine while the app runs as a single process, as it does on Render today.
- The team step for an organization differs slightly from a member's own view, which excludes only themselves → the organization view counts staff beyond one.

## Migration Plan

Add the nullable column in one migration. No backfill. Roll back by dropping the column.
