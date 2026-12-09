## Context

The source tabs of a project are built from its integrations, and from campaigns and KPI targets that name an account without an integration. A disconnected account keeps its tab through its campaigns, so a name stored on the integration would be lost with it.

## Goals / Non-Goals

Goals: rename the tab of any ad account of a project and keep the original reachable.

Non-goals: renaming tabs of SEO sites, renaming campaigns themselves.

## Decisions

The name lives in `project_source_name (project_id, provider, account_id, name)`, keyed by the account and not by the integration. It survives a disconnect and works for an account that has campaigns but no integration. `PUT /projects/:id/source-names/:provider/:accountId` sets or clears it and passes the same check as the integration endpoints; `GET /projects/:id/source-names` lists the names to anyone who reaches the project, so every member sees them. Alternative: a column on the integration, which was built first. Rejected, because the second and third tabs of a real project had no integration and could not be renamed.

Renaming is written to the audit trail in the same transaction.

The tab label is the name when set, otherwise the existing provider and number. The tooltip always shows the original provider and number, and is shown only for a tab that has a name, after a one second delay, through `WarmTooltip`.

Tabs get an optional per-item `hint` and `onEdit`; `Tabs` wraps the label in the tooltip and the context menu. A right click does not select the tab.

## Risks / Trade-offs

A name that looks like another tab's name → names are not unique, and the tooltip tells them apart.

## Migration Plan

A new table. A migration copies the names already set on integrations and drops that column, which never reached production.
