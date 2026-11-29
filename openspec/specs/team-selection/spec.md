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

### Requirement: Team logos in the toggle
Each option in the team toggle SHALL show that team's logo before its name. On phone-width screens the names SHALL shorten to the team's short name, with the logos kept.

#### Scenario: Toggle logos
- **WHEN** either page loads
- **THEN** the LSU option shows the LSU logo and the Pelicans option shows the Pelicans logo

#### Scenario: Phone toggle
- **WHEN** the page is viewed on a 375-pixel-wide screen
- **THEN** the toggle shows each logo with "LSU" and "Pelicans" and fits without horizontal scrolling

### Requirement: Team logo beside the heading
Both pages SHALL show the selected team's logo beside the main heading. In dark mode the logo SHALL use the team's dark-background version.

#### Scenario: Pelicans heading logo
- **WHEN** the Pelicans are selected
- **THEN** the Pelicans logo appears beside "Pelicans Shot Charts" or "Pelicans Insights"

#### Scenario: Dark mode logo
- **WHEN** the viewer's device is in dark mode
- **THEN** the heading logo is the team's dark-background version

### Requirement: Record and standing beside the heading
Both pages SHALL show the selected team's overall record and standing on the heading line, as of the last data update, for example "6-14 · 12th in the West". When no saved record is available, the line SHALL be left out and the rest of the page SHALL be unchanged.

#### Scenario: LSU record
- **WHEN** LSU is selected and the saved record is 8-0, 1st in SEC
- **THEN** the heading line shows "8-0 · 1st in SEC"

#### Scenario: No saved record
- **WHEN** the selected team has no saved record
- **THEN** no record line appears and the page otherwise loads normally
