# Spec Delta

## ADDED Requirements

### Requirement: Save each team's record and standing
During each update of the current season, the system SHALL save each tracked team's overall record, standing and logo addresses from the source, with the time they were saved. An NBA standing given as a conference division SHALL be shortened to "the West" or "the East".

#### Scenario: Pelicans record
- **WHEN** the nightly update runs and the source lists the Pelicans at 6-14, 12th in Western Conference Division
- **THEN** the saved team data shows record "6-14" and standing "12th in the West", with the update time

#### Scenario: College standing kept as given
- **WHEN** the source lists LSU as "1st in SEC"
- **THEN** the saved standing is "1st in SEC"

### Requirement: Save player headshots and season averages
During each update of the current season, the system SHALL save, for each player on the tracked team's roster and each player with shots in that season, their name, jersey number, position, headshot address and the source's current-season averages: games, minutes, points, rebounds, assists, FG%, 3P% and FT%. It SHALL NOT use career or other-season figures.

#### Scenario: Player on the roster
- **WHEN** the update runs and a Pelicans player is on the roster
- **THEN** their saved record has a headshot address, jersey, position and this season's averages

#### Scenario: Player who left the roster
- **WHEN** a player has shots this season but is no longer on the roster
- **THEN** their saved record has their name and averages, and no headshot address

#### Scenario: Only career figures available
- **WHEN** the source returns career averages but no row for the current season
- **THEN** that player is saved without averages

### Requirement: Profile data never blocks the shot data
A failure to fetch or read team or player profile data SHALL NOT stop the run or change shot, possession or baseline data. The previously saved profile file SHALL be kept, and the run SHALL print a warning. Updates of past seasons SHALL leave profile files unchanged.

#### Scenario: Roster request fails
- **WHEN** the roster request fails during a nightly run
- **THEN** shots, possessions and baselines are still updated, the previous player file is kept, and a warning is printed

#### Scenario: Past-season backfill
- **WHEN** a maintainer backfills a past season
- **THEN** no team or player profile file is written for that season
