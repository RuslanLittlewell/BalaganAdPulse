## 1. Source health in the API

- [x] 1.1 Add a domain function that turns a connection's status, errors, update times and the last three days of spend and leads into green, yellow or red with a reason code
- [x] 1.2 Return `health` on every connection of the integration list and every site of the SEO list, and document it in OpenAPI
- [x] 1.3 Cover each state and threshold in the API tests

## 2. Chips, popup and strip in the web

- [x] 2.1 Build the chip with logo, name, status dot and update time, and the row Источники with + Источник
- [x] 2.2 Build the popup with the update and lead times, Обновить, API, the reason and Переподключить
- [x] 2.3 Build the warning strip above the metrics for red sources
- [x] 2.4 Replace the block Интеграции on the project page and remove its old cards; add Russian and English copy
- [x] 2.5 Leave the chips, the popup, Переподключить and the strip without web tests; the API tests cover every health state

## 3. Close

- [x] 3.1 Run `npm test`, the web tests and the type-checks until green; `openspec validate project-source-chips --strict`
