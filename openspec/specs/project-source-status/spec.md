# project-source-status Specification

## Purpose
TBD - created by archiving change project-source-chips. Update Purpose after archive.

## Requirements

### Requirement: The project page lists its sources as chips

The project page SHALL show, for members who may manage the project's integrations, a row Источники with one chip for every connection of the project: Meta and Google Ads accounts, and the Search Console and Analytics connections of its sites. A chip SHALL show the source's logo, its name, a status dot and the time of its last successful update, as the hour and minute for an update of today and as the day otherwise. A source that has never updated SHALL show no time. The row SHALL end with a button + Источник that opens the flow for adding a connection. The page SHALL NOT show the former block Интеграции. Members who may not manage integrations SHALL see neither the row nor the strip.

#### Scenario: A project with three sources
- **WHEN** a manager opens a project connected to Meta, Google Ads and Search Console
- **THEN** the row shows three chips with their logos, names, status dots and update times, followed by + Источник

#### Scenario: Adding a source
- **WHEN** a manager presses + Источник
- **THEN** the flow for adding a connection opens

#### Scenario: A guest
- **WHEN** a guest opens the same project
- **THEN** no row of sources is shown

### Requirement: Every source has a green, yellow or red status

A source SHALL be red when its connection needs the member's action: its token expired or was refused, access to the account was lost, or its last update failed. It SHALL be yellow, when not red, when its last successful update, of ad data or of leads when they are switched on, is more than 6 hours old, or when the account spent money in the last three days and the project received no leads from it in the same days, neither from Meta nor in the CRM. It SHALL be green otherwise. A source still running its first update SHALL be green. The status SHALL be computed by the API and the web SHALL NOT derive it.

#### Scenario: A fresh source
- **WHEN** a Meta source updated its ads 5 hours ago and its leads 20 minutes ago
- **THEN** its dot is green

#### Scenario: A late source
- **WHEN** a Meta source has not updated its ads for 7 hours
- **THEN** its dot is yellow

#### Scenario: Leads fall behind
- **WHEN** a Meta source with leads switched on has not updated its leads for 7 hours
- **THEN** its dot is yellow

#### Scenario: Spend without leads
- **WHEN** an account spent money on each of the last three days and no lead from it arrived in those days
- **THEN** its dot is yellow

#### Scenario: A failed connection
- **WHEN** the last update of a Google Ads source failed because access was lost
- **THEN** its dot is red

### Requirement: A chip opens a popup

A click on a chip SHALL open a popup that shows the time of the last update, the time of the last lead update when leads are switched on, the buttons Обновить and API with their present behavior, and the state of the connection. When the source is red, the popup SHALL also show the reason in words and a button Переподключить that opens the connection form of that source. When the source is yellow, the popup SHALL say why. Pressing Обновить SHALL start an update as it does today and SHALL show the source as updating until it finishes.

#### Scenario: The popup of a healthy source
- **WHEN** a manager clicks the chip of a green Meta source
- **THEN** the popup shows Обновление and Лиды with their date and time, Обновить and API

#### Scenario: The popup of a failed source
- **WHEN** a manager clicks the chip of a red source
- **THEN** the popup shows the reason and Переподключить, and pressing it opens the connection form

#### Scenario: Refreshing from the popup
- **WHEN** a manager presses Обновить
- **THEN** an update starts and the chip shows that it is updating

### Requirement: A red source raises a warning above the metrics

While any source of the project is red, a warning strip SHALL stand above the project's metrics, naming each red source and its reason and offering Переподключить for it. The strip SHALL stay until every source is green or yellow and SHALL NOT be dismissible.

#### Scenario: One red source
- **WHEN** Google Ads is red and Meta is green
- **THEN** the strip names Google Ads with its reason, and nothing names Meta

#### Scenario: The source recovers
- **WHEN** the red source updates successfully
- **THEN** the strip disappears
