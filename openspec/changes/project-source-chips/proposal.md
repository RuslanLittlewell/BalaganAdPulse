## Why

The block Интеграции on the project page shows each connection as a large card with its last update
and a button row. A member cannot tell at a glance whether the data they are reading is fresh, and
a failed connection looks like a line of small red text inside one card. A broken source should be
visible before the member reads a number that stopped updating.

## What Changes

- The block Интеграции becomes a row Источники of chips, one chip per connection of the project:
  the source logo, its name, a status dot and the time of its last update.
- Each source has a status: green when its data is fresh, yellow when it is late or its leads fall
  behind its spend, red when the connection failed or lost access.
- A click on a chip opens a popup with the update and lead times, the buttons Обновить and API, and
  for a failed source the reason and a button Переподключить.
- The button + Источник opens the existing flow for adding a connection.
- A warning strip above the project's metrics names every red source and its reason, and stays
  until the source turns green.
- The old block Интеграции is removed from the project page.

## Capabilities

### New Capabilities

- `project-source-status`: the status of a project's sources, the chips that show it, the popup
  and the warning strip.

### Modified Capabilities

None.

## Impact

- API: the integration list names the status of each source, and the SEO site list does the same.
- Web: the project page replaces the Интеграции block with the chips row and the warning strip;
  the connection forms and the add flow are reused.
- No schema change.
