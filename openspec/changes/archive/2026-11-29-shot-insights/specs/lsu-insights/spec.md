# Spec Delta

## Purpose

Explains LSU's offense beyond shot locations on a separate Insights page: who takes good shots and who makes them, who creates for whom, and, as data allows, how possessions and lineups perform.

## ADDED Requirements

### Requirement: Insights page and navigation
The site SHALL have a separate Insights page. Both the shot charts page and the Insights page SHALL show navigation to the other.

#### Scenario: Navigate to Insights
- **WHEN** a viewer on the shot charts page follows the Insights link
- **THEN** the Insights page opens

#### Scenario: Navigate back
- **WHEN** a viewer on the Insights page follows the Shot charts link
- **THEN** the shot charts page opens

### Requirement: Selections carry between pages and links
The season, player, game, venue, half, shot filter, "Compare with" choice and Same position setting SHALL be kept in the page address. Opening a page with those settings in its address SHALL apply them. Navigating between the two pages SHALL keep them.

#### Scenario: Carry a selection
- **WHEN** a viewer selects Donovan Dent with All Division I on the shot charts page and follows the Insights link
- **THEN** the Insights page opens with Donovan Dent and All Division I selected

#### Scenario: Shared link
- **WHEN** someone opens a copied Insights page address that names a player and baseline
- **THEN** the page shows that player against that baseline, regardless of their own saved preferences

### Requirement: Shot quality vs shot making
For the selected shots, the Insights page SHALL show each player's attempts, actual points per shot, expected points per shot, the difference, and total points added. Expected points SHALL be what the selected baseline scores on the same kind of attempt (2 or 3) from that spot. A team row SHALL be included.

#### Scenario: Player row
- **WHEN** a player has 100 attempts worth 110 points, and the baseline would expect 105 points from those same attempts
- **THEN** that player shows 1.10 points per shot, 1.05 expected, +0.05 shot making and +5.0 points added

#### Scenario: Two and three at the same spot
- **WHEN** a 2-point attempt and a 3-point attempt come from adjacent spots at the arc
- **THEN** each one's expected points comes from the baseline's attempts of its own kind

#### Scenario: Baseline choice applies
- **WHEN** the viewer switches "Compare with" or turns on Same position
- **THEN** expected points and shot making are recomputed against that baseline and labelled with its name

### Requirement: Quality vs making chart and minimum attempts
The Insights page SHALL plot each listed player by shot quality and shot making, sized by attempts, with reference lines at the team's shot quality and at zero making. Players below a viewer-adjustable minimum number of attempts (default 20, remembered in the same browser) SHALL be left out of the chart and greyed in the table.

#### Scenario: Minimum attempts
- **WHEN** a player has 12 attempts and the minimum is 20
- **THEN** that player is not plotted and their table row is greyed

#### Scenario: Inspect a player
- **WHEN** the viewer hovers over or taps a player's point
- **THEN** their attempts, points per shot, expected points per shot, shot making and points added are shown

### Requirement: Assist network
For the selected made field goals, the Insights page SHALL show a passer-by-scorer table of assisted makes and points, the top connections by points, each scorer's share of made field goals that were assisted, and each passer's assists and points created.

#### Scenario: Top connection
- **WHEN** one passer assisted 14 made shots by one scorer worth 42 points, more than any other pair
- **THEN** that pair is listed first among the top connections with 14 makes and 42 points

#### Scenario: Player selected
- **WHEN** a player is selected
- **THEN** that player's row and column are highlighted and the top connections only include pairs with that player

#### Scenario: Shot filter not applicable
- **WHEN** the shot filter is set to assisted or unassisted makes
- **THEN** the assist network still uses all made shots and says that the shot filter doesn't apply to it

### Requirement: Insights page works on phones
The Insights page SHALL be usable at 375 pixels wide without the page scrolling horizontally. Wide tables MAY scroll within their own area, and hover details SHALL also open by tap.

#### Scenario: Phone viewer
- **WHEN** the Insights page is viewed on a 375-pixel-wide screen
- **THEN** the page itself has no horizontal scroll and chart details open on tap
