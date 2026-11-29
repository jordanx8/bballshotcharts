# Spec Delta

## MODIFIED Requirements

### Requirement: Half-court drawing
The chart SHALL draw the selected team's half court at true scale, including the rim, lane, restricted-area arc and the 3-point line with straight corner segments. For LSU it SHALL be an NCAA men's court (22' 1.75" arc, 21' 7.875" corners, 12-ft lane). For the Pelicans it SHALL be an NBA court (23' 9" arc, 22' corners, 16-ft lane).

#### Scenario: Court renders
- **WHEN** the chart loads
- **THEN** the half court, including the 3-point line, is drawn and shots plot in their true positions relative to it

#### Scenario: NBA court
- **WHEN** the Pelicans are selected
- **THEN** the court shows the NBA 3-point line and lane, and a 24-foot Pelicans three plots outside the arc

## ADDED Requirements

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
