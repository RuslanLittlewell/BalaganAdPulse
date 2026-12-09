## Context

The organizations list is one query that returns every organization with counts. Listing every person there would grow the answer by the size of the instance.

## Goals / Non-Goals

Goals: see an organization's people from the table, fetched only when the row is opened.

Non-goals: editing people, impersonation, a list of invitations.

## Decisions

A separate endpoint, read on expand and cached by the web client, keeps the list answer small. The endpoint answers not found for an unknown organization and is behind the same platform administrator check as the rest of the router.

A person is a membership with its user: id, name, email, login, role, status, whether a Telegram link exists, and the user's last activity. Ordered by role (admins first), then by name.

Client-access accounts have no email or login of their own and still appear, with the name alone.

## Risks / Trade-offs

A large organization returns many rows → the list is not paged, as the largest organization holds tens of members.
