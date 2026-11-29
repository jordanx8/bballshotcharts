# team-selection Specification

## Purpose

Lets viewers switch the whole site between the two supported teams, LSU Tigers and New Orleans Pelicans, and keeps that choice consistent across pages, links and stored preferences.

## Requirements

### Requirement: Team toggle on both pages
The shot charts page and the Insights page SHALL show a toggle at the top with exactly two options, LSU Tigers and New Orleans Pelicans. Choosing one SHALL make every chart, table and filter on the page show that team's data.

#### Scenario: Switch to the Pelicans
- **WHEN** the viewer selects New Orleans Pelicans on the shot charts page
- **THEN** the court, shots, player list, game list and zone table show Pelicans data only

#### Scenario: Switch on the Insights page
- **WHEN** the viewer selects New Orleans Pelicans on the Insights page
- **THEN** every Insights section shows Pelicans data

### Requirement: Team in links and preferences
The selected team SHALL be kept in the page address and remembered in the browser. A team in the address SHALL override the remembered one. With neither, the site SHALL show LSU.

#### Scenario: Shared Pelicans link
- **WHEN** a viewer opens a copied link for the Pelicans view
- **THEN** the page opens on the Pelicans with the same filters

#### Scenario: Existing LSU link
- **WHEN** a viewer opens a link made before the toggle existed, with no team in it
- **THEN** the page opens on LSU, as before

#### Scenario: Return visit
- **WHEN** a viewer who last chose the Pelicans opens the site with no team in the address
- **THEN** the page opens on the Pelicans

### Requirement: Team carries between pages
The link between the shot charts page and the Insights page SHALL keep the selected team.

#### Scenario: Navigate to Insights
- **WHEN** the viewer is on the Pelicans shot charts and follows the link to Insights
- **THEN** the Insights page opens on the Pelicans

### Requirement: Switching team resets team-specific selections
Switching team SHALL reset the selections that belong to one team (season, player, game or opponent, and Compare with) to the new team's defaults. It SHALL keep view settings that apply to both teams (chart view, dot layer, minimum attempts and minimum possessions).

#### Scenario: Player selected before switching
- **WHEN** an LSU player is selected and the viewer switches to the Pelicans
- **THEN** the whole Pelicans team is shown and the chart view stays the same

### Requirement: Team-named headings
The page title and main heading SHALL name the selected team.

#### Scenario: Pelicans heading
- **WHEN** the Pelicans are selected on the shot charts page
- **THEN** the heading and browser tab title name the Pelicans rather than LSU

### Requirement: Clear message when a team has no data
When the selected team's data cannot be loaded, the site SHALL say that this team's data is unavailable and keep the toggle usable.

#### Scenario: Pelicans data not yet published
- **WHEN** the Pelicans are selected and their data files are missing
- **THEN** the page says the Pelicans data is unavailable and the viewer can switch back to LSU
