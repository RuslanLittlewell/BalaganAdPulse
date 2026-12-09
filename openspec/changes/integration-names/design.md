## Context

The source tabs of a project are built from its integrations, and from campaigns and KPI targets that name an account without an integration. Only an integration is a stored object that can hold a name.

## Goals / Non-Goals

Goals: rename a connected account's tab and keep the original reachable.

Non-goals: renaming tabs of SEO sites, renaming accounts that have no integration, renaming campaigns themselves.

## Decisions

The name lives on `project_integration.name`, nullable. The existing `PATCH /projects/:id/integrations/:integrationId` takes `{ leadsEnabled?, name? }` with at least one present; `name: null` or an empty string clears it. Alternative: a new endpoint. Rejected, because the PATCH already is the integration's settings and passes the same access check.

Only a member who may update integrations sees the context menu. The name travels with the integration list, which the service gives to members who may read integrations, so those members see the renamed tab; others keep the provider and number.

The tab label is the name when set, otherwise the existing provider and number. The tooltip always shows the original provider and number, and is shown only for a tab that has a name, after a one second delay, through `WarmTooltip`.

Tabs get an optional per-item `hint` and `onEdit`; `Tabs` wraps the label in the tooltip and the context menu. A right click does not select the tab.

## Risks / Trade-offs

A name that looks like another tab's name → names are not unique, and the tooltip tells them apart.

## Migration Plan

One additive nullable column. Rollback drops it.
