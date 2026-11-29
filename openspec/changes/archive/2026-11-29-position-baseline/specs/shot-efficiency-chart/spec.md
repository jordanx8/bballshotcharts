# Spec Delta

## ADDED Requirements

### Requirement: Same-position comparison toggle
When a single player with a known position is selected, the chart SHALL offer a "Same position" toggle naming that position. It SHALL be off by default and hidden for the whole team or for players with no known position. Turning it on SHALL make the hex map and zone view compare against shooters of that position from the conferences chosen in "Compare with". The choice SHALL be remembered in the same browser.

#### Scenario: Off by default
- **WHEN** a viewer selects a guard for the first time
- **THEN** the toggle shows "Same position (G)", unchecked, and comparisons use all positions

#### Scenario: Turn it on
- **WHEN** the viewer turns the toggle on with a guard selected and "Power conferences" chosen
- **THEN** hexagon colors, zone ratings, tooltips and the zone table compare against power-conference guards

#### Scenario: Works with Compare with
- **WHEN** the toggle is on and the viewer switches "Compare with" to SEC only
- **THEN** comparisons use SEC guards

#### Scenario: Whole team
- **WHEN** the whole team is selected
- **THEN** the toggle is hidden and comparisons use all positions

#### Scenario: Selected shots unchanged
- **WHEN** the viewer turns the toggle on or off
- **THEN** the selected shots, their counts and the Heat view do not change

### Requirement: Position baseline is always named
While a same-position comparison is active, every label that names the baseline (legends, tooltips, the zone table header and the freshness line) SHALL include the position, and the freshness line SHALL show that baseline's game and shot counts.

#### Scenario: Labels while on
- **WHEN** the toggle is on for a center with "SEC only" chosen
- **THEN** the labels read like "SEC avg, centers" and the freshness line shows the SEC centers baseline's games and shots
