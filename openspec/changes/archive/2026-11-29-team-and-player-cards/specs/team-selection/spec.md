# Spec Delta

## ADDED Requirements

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
