# shot-efficiency-chart Specification

## Purpose

Shows where LSU or New Orleans Pelicans players shoot and how efficient they are from each area of the court, on that league's court, compared with the selected baseline (the power-conference, Division I or SEC average for LSU; the NBA average for the Pelicans), so viewers can spot strengths and weaknesses at a glance.

## Requirements

### Requirement: Half-court drawing
The chart SHALL draw the selected team's half court at true scale, including the rim, lane, restricted-area arc and the 3-point line with straight corner segments. For LSU it SHALL be an NCAA men's court (22' 1.75" arc, 21' 7.875" corners, 12-ft lane). For the Pelicans it SHALL be an NBA court (23' 9" arc, 22' corners, 16-ft lane).

#### Scenario: Court renders
- **WHEN** the chart loads
- **THEN** the half court, including the 3-point line, is drawn and shots plot in their true positions relative to it

#### Scenario: NBA court
- **WHEN** the Pelicans are selected
- **THEN** the court shows the NBA 3-point line and lane, and a 24-foot Pelicans three plots outside the arc

### Requirement: Hex map sized by shot volume
The chart SHALL show the selected shots as hexagons on the court, with each hexagon's size reflecting how many selected shots came from that area. Areas with no selected shots SHALL show no hexagon.

#### Scenario: Frequent spot
- **WHEN** a player has taken many more shots from one area than from another
- **THEN** the hexagon for the frequent area is visibly larger

### Requirement: Hex color shows efficiency vs the selected baseline
Each hexagon SHALL be colored by the selected shots' points per shot near that area minus the selected baseline's average there, smoothed with nearby shots and pulled toward the baseline average when few shots exist. Above-average and below-average SHALL use clearly distinct colors, and average SHALL be neutral.

#### Scenario: Above-average area
- **WHEN** the selected shots near an area score well above the baseline points per shot there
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
The chart SHALL show, for a hexagon the viewer hovers over or taps, the attempts, makes, points per shot, the selected baseline's points per shot for that area (labelled with the baseline's name), and the difference.

#### Scenario: Inspect a hexagon
- **WHEN** the viewer hovers over or taps a hexagon
- **THEN** its attempts, makes, points per shot, the named baseline's points per shot and the difference are displayed

### Requirement: Dot overlay toggle
The chart SHALL offer a toggle that overlays every selected shot as a dot, distinguishing makes from misses. Each dot SHALL reveal its game, half, clock and play description on hover or tap.

#### Scenario: Toggle on
- **WHEN** the viewer turns the dot overlay on
- **THEN** each selected shot appears at its location marked as a make or miss

#### Scenario: Inspect a dot
- **WHEN** the viewer hovers over or taps a dot
- **THEN** the shot's opponent, date, half, clock and description are shown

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

### Requirement: Legend and freshness
The chart SHALL show a legend explaining hexagon size and color and the muted style. It SHALL also show when the data was last updated and which baseline is selected, with its game and shot counts.

#### Scenario: Viewer reads legend
- **WHEN** the chart is displayed
- **THEN** the legend, the last-updated time and the selected baseline's name and size are visible

### Requirement: Works on phones
The chart and its controls SHALL be usable at phone width without horizontal scrolling, and every hover interaction SHALL also work by tap.

#### Scenario: Phone viewer
- **WHEN** the page is viewed on a 375-pixel-wide screen
- **THEN** the court, filters and zone table fit the width and hexagon/dot details open on tap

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

### Requirement: Heat view of shot attempts
The chart's view control SHALL offer a Heat view alongside the hex map and zones. The Heat view SHALL show where the selected shots were taken as a smoothed heatmap on the court, darker where more attempts were taken, with makes and misses counted the same.

#### Scenario: Switch to Heat
- **WHEN** the viewer chooses the Heat view
- **THEN** the court shows a heatmap of the selected shots, and the chosen view is remembered in the same browser

#### Scenario: Concentrated shooter
- **WHEN** a player has taken most of their attempts at the rim
- **THEN** the area around the rim is the darkest part of the heatmap

#### Scenario: Empty floor
- **WHEN** no selected shots were taken in or near an area of the court
- **THEN** that area shows the plain court with no heat color

### Requirement: Heat colors show raw attempts
Heat colors SHALL represent raw attempt counts on a single-hue light-to-dark scale fitted to the current selection. The legend SHALL label its color steps with the attempt counts they stand for and SHALL NOT express them as percentages or rates.

#### Scenario: Legend in attempts
- **WHEN** the Heat view is displayed
- **THEN** the legend shows its color steps labelled with numbers of attempts

#### Scenario: Different selections
- **WHEN** the viewer changes from the whole team to a single player
- **THEN** the heatmap and its legend numbers update to that player's attempts

### Requirement: Heat details on hover or tap
The Heat view SHALL show, for a spot the viewer hovers over or taps, how many selected attempts were taken within 3 ft of that spot and how many of them were made.

#### Scenario: Inspect a spot
- **WHEN** the viewer hovers over or taps a spot on the heatmap
- **THEN** the number of selected attempts within 3 ft and the makes among them are displayed

### Requirement: Heat view independent of efficiency settings
The Heat view SHALL reflect the shot filters and support the dot overlay. The comparison baseline and the minimum-attempts setting SHALL NOT change it.

#### Scenario: Filters apply
- **WHEN** the viewer selects a player and "away" games only in the Heat view
- **THEN** the heatmap shows only that player's away attempts

#### Scenario: Baseline ignored
- **WHEN** the viewer switches "Compare with" between Power conferences and SEC only in the Heat view
- **THEN** the heatmap and its legend do not change

#### Scenario: Dots over heat
- **WHEN** the dot overlay is on in the Heat view
- **THEN** every selected shot is drawn as a make or miss above the heatmap

#### Scenario: Phone width
- **WHEN** the Heat view is shown on a 375-pixel-wide screen
- **THEN** the court, view control and legend fit without horizontal scrolling and spot details open on tap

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

### Requirement: All Division I comparison choice
The "Compare with" control SHALL offer "All Division I" in addition to "Power conferences" and "SEC only". Power conferences SHALL remain the default for new viewers. When chosen, every comparison on the page, including the same-position comparison, SHALL use the all-Division I baseline, and labels SHALL name it.

#### Scenario: Menu choices
- **WHEN** a new viewer opens the page
- **THEN** the "Compare with" menu lists Power conferences (selected), All Division I and SEC only

#### Scenario: Choose All Division I
- **WHEN** the viewer chooses All Division I
- **THEN** hex colors, zone ratings, tooltips and the zone table compare against all Division I shooters, labels read "D1 avg", and the freshness line shows the D1 baseline's games and shots

#### Scenario: With same position
- **WHEN** All Division I is chosen and the Same position toggle is on for a forward
- **THEN** comparisons use Division I forwards and labels read "D1 avg, forwards"

### Requirement: Zones follow the league's 3-point line
The ten zones SHALL keep the same names for both teams, with boundaries drawn from the selected team's court. A Pelicans corner three SHALL fall in a corner-3 zone wherever the NBA line is straight.

#### Scenario: NBA corner three
- **WHEN** a Pelicans 3-point attempt is taken 22 feet from the rim along the baseline, about 7 feet up from the rim line
- **THEN** it counts in a corner-3 zone, not an above-the-break zone

#### Scenario: NBA long two
- **WHEN** a Pelicans 2-point attempt is taken 23 feet from the rim straight out front
- **THEN** it counts in the long 2 zone

### Requirement: Compare with lists the team's baselines
The Compare with menu SHALL list only the selected team's baselines: power conferences, all of Division I and SEC only for LSU, and NBA average for the Pelicans. With a single option, the menu SHALL still show its name.

#### Scenario: Pelicans baseline
- **WHEN** the Pelicans are selected
- **THEN** Compare with shows NBA average, and the Hex and Zones labels say "NBA avg"

#### Scenario: Same position for a Pelicans player
- **WHEN** a single Pelicans guard is selected and Same position is on
- **THEN** Hex and Zones compare against NBA guards and the labels name the position

### Requirement: Period filter follows the league
The half filter SHALL offer halves (and overtime) for LSU and quarters (and overtime) for the Pelicans, and dot details SHALL name the period the same way.

#### Scenario: Fourth-quarter Pelicans shots
- **WHEN** the Pelicans are selected and the viewer filters to the 4th quarter
- **THEN** only Pelicans shots from the 4th quarter are shown

### Requirement: Player card for a selected player
When one player is selected, the shot charts page SHALL show a card at the top of the chart with the player's headshot, name, jersey number, position and ESPN's season averages (GP, MIN, PTS, REB, AST, FG%, 3P%, FT%), labeled as season averages. The averages SHALL NOT change with the filters. The card SHALL NOT appear for the whole team.

#### Scenario: Pick a player
- **WHEN** the viewer selects Herbert Jones
- **THEN** the card shows his headshot, his jersey number, his position and his season averages, such as 6.7 PTS in 20 GP

#### Scenario: Filters don't change averages
- **WHEN** a player is selected and the viewer filters to away games
- **THEN** the shot chart changes but the card's season averages stay the same

#### Scenario: Whole team
- **WHEN** "Whole team" is selected
- **THEN** no player card is shown

### Requirement: Player card fallbacks
The player card SHALL show the player's initials when no headshot is available or the image fails to load, and SHALL say season averages are unavailable when none were saved.

#### Scenario: Headshot fails to load
- **WHEN** a selected player's headshot image can't be loaded
- **THEN** the card shows a circle with the player's initials in its place

#### Scenario: No saved averages
- **WHEN** a selected player has no saved season averages
- **THEN** the card shows the player's name and says season averages are unavailable
