## Why

A project with several ad accounts shows their tabs as the provider and a long account number, which tells a media buyer nothing. They need to call an account by a name they know.

## What Changes

- An ad account of a project, connected or not, can carry a name of up to 60 characters. The project's source tab shows the name instead of the provider and number.
- The tab's tooltip, shown after one second of hovering, keeps the original provider and account number.
- A right click on a source tab offers «Редактировать», which opens a dialog to change the name. An empty name restores the original label.

## Capabilities

### Modified Capabilities

- `project-source-status`: a source tab can be renamed and still shows its original in a tooltip.

## Impact

- `apps/api/prisma`: a table `project_source_name`.
- `apps/api/src/modules/integrations`: list and set the names, with an audit entry.
- `apps/web`: tabs with a context menu and a tooltip, the rename dialog, both dictionaries.
