# Spec Delta

## ADDED Requirements

### Requirement: Switch between hex map and zones
The chart SHALL offer a control to switch between the hex map and the zone view. Both views SHALL show the same selected shots against the same selected baseline, and the dot overlay SHALL work in both. The chosen view SHALL be remembered in the same browser.

#### Scenario: Switch views
- **WHEN** the viewer switches from the hex map to zones
- **THEN** the court shows the zone view for the same filters and baseline, and the legend changes to explain the zone colors

#### Scenario: Dots over zones
- **WHEN** the dot overlay is on in the zone view
- **THEN** every selected shot is drawn as a make or miss on top of the zones

#### Scenario: View remembered
- **WHEN** a viewer who chose the zone view returns in the same browser
- **THEN** the zone view is shown

### Requirement: Zone view layout
The zone view SHALL divide the half court into ten zones: under 8 ft; 8–16 ft left, center and right; long 2 (16 ft to the 3-point line); corner 3 left and right; and above-the-break 3 left, center and right. A shot's zone family (2 or 3) SHALL come from whether it was a 2- or 3-point attempt.

#### Scenario: Zones on the court
- **WHEN** the zone view is shown
- **THEN** the ten zones are drawn at true scale on the court, bounded by the 8 ft and 16 ft distances and the 3-point line

#### Scenario: Three at the arc
- **WHEN** a 3-point attempt is located right at the arc
- **THEN** it counts in a 3-point zone, never the long-2 zone

### Requirement: Zone labels and ratings
Each zone SHALL show the selected shots' makes/attempts and FG%. A zone with at least the minimum attempts SHALL be colored green when its FG% is more than 3 percentage points above the selected baseline's FG% for that zone, yellow when within 3 points, and red when more than 3 points below.

#### Scenario: Above average
- **WHEN** a zone has at least the minimum attempts and its FG% is 5 points above the baseline for that zone
- **THEN** it is colored green and labelled with its makes/attempts and FG%

#### Scenario: About average
- **WHEN** a zone has at least the minimum attempts and its FG% is 2 points below the baseline for that zone
- **THEN** it is colored yellow

#### Scenario: Below average
- **WHEN** a zone has at least the minimum attempts and its FG% is 8 points below the baseline for that zone
- **THEN** it is colored red

### Requirement: Minimum attempts setting
The page SHALL let the viewer set the minimum number of attempts a zone needs before it is rated, defaulting to 10. Zones below the minimum SHALL be drawn gray with their numbers still shown and no rating. The setting SHALL be remembered in the same browser.

#### Scenario: Default minimum
- **WHEN** a viewer opens the zone view for the first time and a zone has 9 attempts
- **THEN** that zone is gray and still shows its makes/attempts and FG%

#### Scenario: Viewer lowers the minimum
- **WHEN** the viewer sets the minimum to 5
- **THEN** a zone with 6 attempts is colored by its rating

#### Scenario: Invalid entry
- **WHEN** the viewer enters a value below 1 or above 50
- **THEN** the setting is clamped to that range

### Requirement: Zone details on hover or tap
The zone view SHALL show, for a zone the viewer hovers over or taps, the zone's name, makes/attempts, FG%, the selected baseline's FG% for that zone (labelled with the baseline's name), the difference in percentage points and the rating, or that there are too few attempts.

#### Scenario: Inspect a zone
- **WHEN** the viewer hovers over or taps a zone
- **THEN** its name, makes/attempts, FG%, the named baseline's FG%, the difference and its rating are displayed

### Requirement: Zone colors readable without color
Zone ratings SHALL NOT rely on hue alone. Every zone SHALL show its numbers, the three rating colors SHALL differ clearly in lightness, and the legend SHALL name what each color means and the current minimum attempts.

#### Scenario: Legend in zone view
- **WHEN** the zone view is displayed
- **THEN** the legend shows the green, yellow, red and gray swatches with their meanings and the current minimum

#### Scenario: Phone width
- **WHEN** the zone view is shown on a 375-pixel-wide screen
- **THEN** every zone's makes/attempts remain readable and zone details open on tap

## MODIFIED Requirements

### Requirement: Zone table
The chart SHALL show a table of the same ten zones as the zone view. For the selected shots, each zone SHALL show makes/attempts, FG%, the selected baseline's FG% and the difference in percentage points, with a swatch showing its rating. Rows below the minimum attempts setting SHALL be greyed. The table SHALL also show a totals row.

#### Scenario: Zone figures
- **WHEN** shots are selected
- **THEN** each zone row shows that zone's makes/attempts, FG%, the selected baseline's FG%, the difference and its rating swatch

#### Scenario: Rows below the minimum
- **WHEN** a zone has fewer attempts than the minimum attempts setting
- **THEN** its row is greyed and shows no rating swatch

#### Scenario: 2 vs 3 decides zone family
- **WHEN** a 3-point attempt is located right at the arc
- **THEN** it counts in a 3-point zone, never the long-2 zone

### Requirement: Filters
The chart SHALL let the viewer filter the selected shots by player (or whole team), game or opponent, home or away, half, and assisted vs unassisted makes. The hex map, zone view, dots and zone table SHALL all reflect the current filters. The baseline SHALL NOT change with filters.

#### Scenario: Pick a player
- **WHEN** the viewer selects one player
- **THEN** the hex map, zone view, dots and zone table show only that player's shots

#### Scenario: Combine filters
- **WHEN** the viewer selects a player and "away" games only
- **THEN** only that player's shots in away games are shown

#### Scenario: Filters leave nothing
- **WHEN** the current filters match no shots
- **THEN** the chart says no shots match and shows no hexagons, rated zones or dots
