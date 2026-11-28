# Spec Delta

## ADDED Requirements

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
