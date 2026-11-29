# lsu-insights Specification

## Purpose

Explains the selected team's offense (LSU or the New Orleans Pelicans) beyond shot locations on a separate Insights page: who takes good shots and who makes them, who creates for whom, how possessions start and finish, and how lineups perform.

## Requirements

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

### Requirement: Possession context
The Insights page SHALL show LSU's possessions by context (transition, second chance, half court, and after an opponent's score), with possessions, share, points per possession and turnover rate. With a player selected, it SHALL cover possessions with that player on the floor.

#### Scenario: Context table
- **WHEN** the Insights page loads for the whole team
- **THEN** each context row shows its possessions, share of all possessions, points per possession and turnover rate

#### Scenario: Player selected
- **WHEN** a player is selected
- **THEN** the context table covers only possessions with that player on the floor

### Requirement: Play type efficiency
The Insights page SHALL show the selected shots grouped by play type from ESPN's wording (such as dunk, layup, driving layup, floater, tip-in, catch-and-shoot 3, pull-up and mid-range jumper), with attempts, share, FG% and points per shot. Play types with fewer than 10 attempts SHALL be greyed.

#### Scenario: Play types for a player
- **WHEN** a player is selected
- **THEN** the play-type table covers that player's shots

#### Scenario: Tip-in dunk
- **WHEN** ESPN describes a shot as a "tip in dunk"
- **THEN** it counts as a tip-in

### Requirement: Lineups
The Insights page SHALL show five-man LSU lineups with offensive and defensive possessions, points per 100 possessions each way, and net rating. Only lineups with at least a viewer-adjustable minimum number of possessions (default 25, remembered in the same browser) SHALL be listed, and each row SHALL show its possession counts.

#### Scenario: Minimum possessions
- **WHEN** a lineup has 18 offensive and defensive possessions combined and the minimum is 25
- **THEN** that lineup is not listed

#### Scenario: Player selected
- **WHEN** a player is selected
- **THEN** only lineups including that player are listed

### Requirement: Player on/off
The Insights page SHALL show, for each LSU player, offensive, defensive and net points per 100 possessions with the player on the floor and off it, with possession counts both ways.

#### Scenario: On/off row
- **WHEN** the Insights page loads
- **THEN** each player row shows on-floor and off-floor ratings with their possession counts

### Requirement: Lineup combinations by size
The lineups section SHALL let the viewer choose a group size of 5, 4, 3 or 2 players. It SHALL list every group of that many LSU players who shared the floor, with offensive and defensive possessions, points per 100 possessions each way, and net rating. It SHALL open on 5 and remember the chosen size in the same browser. With a player selected, only groups including that player SHALL be listed.

#### Scenario: Three-man groups
- **WHEN** the viewer chooses size 3
- **THEN** the table lists three-player groups, and each group's possessions count every possession with all three of them on the floor

#### Scenario: Default opens on five
- **WHEN** a viewer opens the Insights page for the first time
- **THEN** the lineups table shows five-man units, as before

#### Scenario: Player selected
- **WHEN** a player is selected and the size is 2
- **THEN** only pairs including that player are listed

#### Scenario: Size remembered
- **WHEN** a viewer who chose size 4 returns in the same browser
- **THEN** the table opens on four-man groups

### Requirement: Minimum possessions per group size
Each group size SHALL have its own minimum possessions, defaulting to 25 for 5, 50 for 4, 100 for 3 and 150 for 2. The viewer SHALL be able to change it, and each size SHALL remember its value separately. Groups below the minimum SHALL be left out, with a note saying how many.

#### Scenario: Default minimum for pairs
- **WHEN** the viewer switches to size 2 for the first time
- **THEN** the minimum shows 150 and pairs with fewer than 150 possessions are left out with a count of how many

#### Scenario: Sizes keep their own minimum
- **WHEN** the viewer sets size 3's minimum to 60, switches to size 5 and back to 3
- **THEN** size 5 shows its own minimum and size 3 shows 60 again

### Requirement: Combination table is sortable
Every column of the lineups and combinations table SHALL be sortable, it SHALL start sorted by net rating from high to low, and the viewer's chosen sort SHALL survive switching sizes and changing filters.

#### Scenario: Sort survives a size switch
- **WHEN** the viewer sorts by possessions and switches from size 4 to size 3
- **THEN** the three-man groups are listed by possessions

### Requirement: Insights cover the selected team
Every Insights section (shot quality vs shot making, assist network, play type and possession context, lineups and combinations, and on/off) SHALL show the selected team's data. Shot quality SHALL use that team's baseline: NBA average for the Pelicans.

#### Scenario: Pelicans shot quality
- **WHEN** the Pelicans are selected on the Insights page
- **THEN** expected points per shot come from the NBA average baseline for the same kind of attempt from that spot

#### Scenario: Pelicans lineups
- **WHEN** the Pelicans are selected and the 5 size is chosen
- **THEN** the table lists Pelicans five-man units with offensive, defensive and net ratings per 100 possessions

### Requirement: Possession context names the period
The possession context table SHALL label start-of-period possessions "Start of a half" for LSU and "Start of a quarter" for the Pelicans.

#### Scenario: Pelicans context labels
- **WHEN** the Pelicans are selected
- **THEN** the context table shows a "Start of a quarter" row and no "Start of a half" row

### Requirement: Play types cover NBA shot wording
The play-type table SHALL classify NBA shot descriptions into named play types, including step-backs, turnaround and post shots, and tip-ins and putbacks. College descriptions SHALL keep their current categories.

#### Scenario: NBA step-back three
- **WHEN** a Pelicans 3-point attempt is described as a step back jump shot
- **THEN** it counts under the step-back 3 play type

#### Scenario: LSU table unchanged
- **WHEN** LSU is selected
- **THEN** the play-type categories and figures are the same as before this change
