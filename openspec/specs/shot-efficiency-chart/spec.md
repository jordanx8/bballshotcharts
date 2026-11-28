# shot-efficiency-chart Specification

## Purpose

Shows where LSU players shoot and how efficient they are from each area of the court compared with the power-conference or SEC average, so viewers can spot strengths and weaknesses at a glance.

## Requirements

### Requirement: Half-court drawing
The chart SHALL draw an NCAA men's half court, including the rim, lane, restricted-area arc and the 3-point line (22' 1.75" arc with straight corner segments), at true scale.

#### Scenario: Court renders
- **WHEN** the chart loads
- **THEN** the half court, including the 3-point line, is drawn and shots plot in their true positions relative to it

### Requirement: Hex map sized by shot volume
The chart SHALL show the selected shots as hexagons on the court, with each hexagon's size reflecting how many selected shots came from that area. Areas with no selected shots SHALL show no hexagon.

#### Scenario: Frequent spot
- **WHEN** a player has taken many more shots from one area than from another
- **THEN** the hexagon for the frequent area is visibly larger

### Requirement: Hex color shows efficiency vs SEC
Each hexagon SHALL be colored by the selected shots' points per shot near that area minus the SEC average there, smoothed with nearby shots and pulled toward the SEC average when few shots exist. Above-average and below-average SHALL use clearly distinct colors, and average SHALL be neutral.

#### Scenario: Above-average area
- **WHEN** the selected shots near an area score well above the SEC points per shot there
- **THEN** that hexagon shows the above-average color

#### Scenario: Single lucky make
- **WHEN** a player has made the only shot taken in an area
- **THEN** that hexagon is not shown as strongly above average

### Requirement: Mute areas with too few shots
The chart SHALL show hexagons with too little nearby shot data in a neutral muted style that makes no efficiency claim.

#### Scenario: Sparse area
- **WHEN** an area has fewer nearby selected shots than the minimum threshold
- **THEN** its hexagon is drawn muted and its details say there are not enough shots

### Requirement: Hex details on hover or tap
The chart SHALL show, for a hexagon the viewer hovers over or taps, the attempts, makes, points per shot, the SEC points per shot for that area, and the difference.

#### Scenario: Inspect a hexagon
- **WHEN** the viewer hovers over or taps a hexagon
- **THEN** its attempts, makes, points per shot, SEC points per shot and the difference are displayed

### Requirement: Dot overlay toggle
The chart SHALL offer a toggle that overlays every selected shot as a dot, distinguishing makes from misses. Each dot SHALL reveal its game, half, clock and play description on hover or tap.

#### Scenario: Toggle on
- **WHEN** the viewer turns the dot overlay on
- **THEN** each selected shot appears at its location marked as a make or miss

#### Scenario: Inspect a dot
- **WHEN** the viewer hovers over or taps a dot
- **THEN** the shot's opponent, date, half, clock and description are shown

### Requirement: Zone table
The chart SHALL show a table of nine zones: rim, paint left/right, mid-range left/center/right, corner 3 left/right, wing 3 left/right, and top 3. For the selected shots, each zone SHALL show attempts, makes, FG%, points per shot, the SEC points per shot and the difference. It SHALL also show a totals row.

#### Scenario: Zone figures
- **WHEN** shots are selected
- **THEN** each zone row shows that zone's raw attempts and efficiency figures alongside the SEC figures

#### Scenario: 2 vs 3 decides zone family
- **WHEN** a 3-point attempt is located right at the arc
- **THEN** it counts in a 3-point zone, never a mid-range zone

### Requirement: Filters
The chart SHALL let the viewer filter the selected shots by player (or whole team), game or opponent, home or away, half, and assisted vs unassisted makes. The hex map, dots and zone table SHALL all reflect the current filters. The SEC baseline SHALL NOT change with filters.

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
The chart SHALL show a legend explaining hexagon size and color and the muted style. It SHALL also show when the data was last updated.

#### Scenario: Viewer reads legend
- **WHEN** the chart is displayed
- **THEN** the legend and the last-updated time are visible

### Requirement: Works on phones
The chart and its controls SHALL be usable at phone width without horizontal scrolling, and every hover interaction SHALL also work by tap.

#### Scenario: Phone viewer
- **WHEN** the page is viewed on a 375-pixel-wide screen
- **THEN** the court, filters and zone table fit the width and hexagon/dot details open on tap
