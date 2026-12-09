## Context

Steps are computed from facts and from the member's skips. The platform table merges the skips of every membership of an organization. The task bot links a chat to a membership in `telegram_link` and is the only channel for reminders.

## Goals / Non-Goals

Goals: a short reminder series through the bot, and an onboarding bar that tells the platform administrator how each step ended and whether the member was reminded.

Non-goals: reminders by email, reminders for the Telegram and profile steps, reminders to people without a linked bot, a setting to turn the series off per member.

## Decisions

Who is reminded: a member with a linked chat and notifications on, a role that has the bot (admin, manager), an active organization, and the first-steps list not hidden. Others have no channel or asked for silence.

Which steps: the steps still open (not done, not skipped) among client, project, adAccount, team and kpi. Telegram cannot be reminded about through Telegram, and the profile step is the member's own business.

When: the first reminder for a step is due two days after the later of the chat link time and the last reminder of any step; later ones two days after the step's previous reminder. A worker ticks hourly, collects every due step of a member into one message, sends it, and records the time and the count per step. A step is reminded at most three times. One message per member per tick keeps a member with five open steps from getting five messages.

The record of reminders is `onboarding_reminder (membership_id, step, last_sent_at, sent_count)`, written after a successful send, so a failed send is tried again at the next tick.

The record of opened steps is `onboarding_step_open (membership_id, step, opened_at)`, written by `POST /onboarding/steps/:step/open` when the member follows a step's link in the first-steps list. It is idempotent. Alternative: infer the open from the pages the member visits. Rejected as invasive and unreliable.

The platform step list carries `opened` (any membership of the organization opened it), `remindedAt` (the latest reminder across memberships) and `reminders` (the highest count). The web derives the color: Telegram not done is red, done is green; any other step is green when done and opened, orange when done and not opened, gray when skipped, and the neutral track when open.

## Risks / Trade-offs

A member who did the work before ever opening the list shows orange although nothing is wrong → orange states a fact, not a fault, and the tooltip words it that way.

Reminding a member whose chat is blocked fails on every tick → a failure is logged and the record is not written, so the series resumes if the member unblocks the bot, and costs one request per tick otherwise.

## Migration Plan

Two additive tables. Rollback drops them with the code that uses them.
