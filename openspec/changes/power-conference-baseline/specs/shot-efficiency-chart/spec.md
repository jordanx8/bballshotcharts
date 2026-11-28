# Spec Delta

## ADDED Requirements

### Requirement: Choose the comparison baseline
The chart SHALL offer a "Compare with" control with two choices: Power conferences (the default) and SEC only. Every comparison on the page SHALL use the chosen baseline, and the choice SHALL NOT change which LSU shots are selected.

#### Scenario: Default baseline
- **WHEN** a viewer opens the page for the first time
- **THEN** comparisons use the power-conference baseline and the control shows "Power conferences"

#### Scenario: Switch to SEC only
- **WHEN** the viewer chooses "SEC only"
- **THEN** hexagon colors, hexagon details and the zone table compare against the SEC baseline, and the selected shots stay the same

#### Scenario: Choice remembered
- **WHEN** a viewer who chose "SEC only" returns to the page in the same browser
- **THEN** the SEC-only baseline is selected again

## RENAMED Requirements

- FROM: `### Requirement: Hex color shows efficiency vs SEC`
- TO: `### Requirement: Hex color shows efficiency vs the selected baseline`

## MODIFIED Requirements

### Requirement: Hex color shows efficiency vs the selected baseline
Each hexagon SHALL be colored by the selected shots' points per shot near that area minus the selected baseline's average there, smoothed with nearby shots and pulled toward the baseline average when few shots exist. Above-average and below-average SHALL use clearly distinct colors, and average SHALL be neutral.

#### Scenario: Above-average area
- **WHEN** the selected shots near an area score well above the baseline points per shot there
- **THEN** that hexagon shows the above-average color

#### Scenario: Single lucky make
- **WHEN** a player has made the only shot taken in an area
- **THEN** that hexagon is not shown as strongly above average

### Requirement: Hex details on hover or tap
The chart SHALL show, for a hexagon the viewer hovers over or taps, the attempts, makes, points per shot, the selected baseline's points per shot for that area (labelled with the baseline's name), and the difference.

#### Scenario: Inspect a hexagon
- **WHEN** the viewer hovers over or taps a hexagon
- **THEN** its attempts, makes, points per shot, the named baseline's points per shot and the difference are displayed

### Requirement: Zone table
The chart SHALL show a table of nine zones: rim, paint left/right, mid-range left/center/right, corner 3 left/right, wing 3 left/right, and top 3. For the selected shots, each zone SHALL show attempts, makes, FG%, points per shot, the selected baseline's points per shot and the difference. It SHALL also show a totals row.

#### Scenario: Zone figures
- **WHEN** shots are selected
- **THEN** each zone row shows that zone's raw attempts and efficiency figures alongside the selected baseline's figures

#### Scenario: 2 vs 3 decides zone family
- **WHEN** a 3-point attempt is located right at the arc
- **THEN** it counts in a 3-point zone, never a mid-range zone

### Requirement: Filters
The chart SHALL let the viewer filter the selected shots by player (or whole team), game or opponent, home or away, half, and assisted vs unassisted makes. The hex map, dots and zone table SHALL all reflect the current filters. The baseline SHALL NOT change with filters.

#### Scenario: Pick a player
- **WHEN** the viewer selects one player
- **THEN** the hex map, dots and zone table show only that player's shots

#### Scenario: Combine filters
- **WHEN** the viewer selects a player and "away" games only
- **THEN** only that player's shots in away games are shown

#### Scenario: Filters leave nothing
- **WHEN** the current filters match no shots
- **THEN** the chart says no shots match and shows no hexagons or dots

### Requirement: Legend and freshness
The chart SHALL show a legend explaining hexagon size and color and the muted style. It SHALL also show when the data was last updated and which baseline is selected, with its game and shot counts.

#### Scenario: Viewer reads legend
- **WHEN** the chart is displayed
- **THEN** the legend, the last-updated time and the selected baseline's name and size are visible
