# Spec Delta

## ADDED Requirements

### Requirement: Record every Pelicans field-goal attempt
The system SHALL store one record per New Orleans Pelicans field-goal attempt in each processed regular-season game. The records SHALL have the same fields as LSU shot records, with the period as a quarter or overtime. Free throws SHALL NOT be recorded.

#### Scenario: Pelicans shot counts match the box score
- **WHEN** a completed Pelicans regular-season game has been processed
- **THEN** the stored Pelicans field-goal attempts, makes and 3-point attempts for that game equal the official box score values

#### Scenario: Missed end-of-period heave
- **WHEN** a Pelicans player misses a heave at the end of a period, which the NBA box score doesn't count as a field-goal attempt
- **THEN** it is not stored as a shot record and doesn't count in the NBA baseline, though its possession is still recorded

#### Scenario: Pelicans assisted make
- **WHEN** a Pelicans make lists an assisting player
- **THEN** the stored record names that player as the assister

### Requirement: NBA regular-season games only
The system SHALL fetch and process completed NBA regular-season games, NBA Cup games included, for all 30 NBA teams. It SHALL NOT fetch or count playoff or preseason games. Each stored game SHALL record its season type.

#### Scenario: Playoff game
- **WHEN** a Pelicans playoff game is completed
- **THEN** it is not fetched and adds nothing to shot records, possessions or the NBA baseline

#### Scenario: NBA Cup game
- **WHEN** a regular-season NBA Cup game is completed
- **THEN** it is processed like any other regular-season game

### Requirement: Maintain an NBA average baseline
The system SHALL maintain an NBA baseline from field-goal attempts by all 30 NBA teams in processed regular-season games, kept by court location and 2- or 3-point attempt, with attempts, makes and points. It SHALL also keep guard, forward and center versions using the same position rules as the college baselines.

#### Scenario: Game between two NBA teams
- **WHEN** a completed NBA regular-season game is processed
- **THEN** both teams' attempts are added to the NBA baseline and the game is counted once

#### Scenario: NBA position baseline
- **WHEN** a forward's attempt is processed
- **THEN** it counts in the NBA baseline and the NBA forwards baseline, and not in the guards or centers baselines

### Requirement: Verify NBA membership before writing
The system SHALL read the NBA team list at the start of each run and stop without changing any files when it lists fewer than 30 teams or cannot be read.

#### Scenario: Incomplete team list
- **WHEN** the NBA team list comes back with fewer than 30 teams
- **THEN** the run stops with an error and no data files are changed

### Requirement: Rebuild possessions for Pelicans games
The system SHALL rebuild every possession of each processed Pelicans game for both teams, using the same possession rules as LSU games applied to quarters and overtimes. Each Pelicans possession SHALL record the five Pelicans players on the floor when it started.

#### Scenario: Possessions reconcile
- **WHEN** a Pelicans game is processed
- **THEN** each team's possession points equal its final score, or the game is withheld with a reason

#### Scenario: NBA substitution
- **WHEN** the play-by-play says one Pelicans player enters the game for another
- **THEN** later possessions' lineups include the player who entered and not the one who left

#### Scenario: Steal shown only in the turnover
- **WHEN** an opponent's turnover text credits a Pelicans player with a steal
- **THEN** the Pelicans possession that follows starts as a live-ball turnover

#### Scenario: New quarter
- **WHEN** a quarter or overtime begins
- **THEN** the open possession ends and the next one starts as a start-of-period possession

### Requirement: Season schedule covers the NBA
The automatic nightly update SHALL also run during October, so NBA games from the opening weeks are picked up, in addition to the existing November-to-April window.

#### Scenario: Late-October NBA game
- **WHEN** the nightly update runs on an October morning after a Pelicans game
- **THEN** that game's data is fetched and committed
