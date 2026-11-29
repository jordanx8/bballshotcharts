# Spec Delta

## ADDED Requirements

### Requirement: Maintain a power-conference shot baseline
The system SHALL maintain baseline shot totals for field-goal attempts by every team in the ACC, Big Ten, Big 12, SEC and Big East, LSU included, in every completed game they played that season, conference and non-conference. Totals SHALL be kept per conference, by court location and 2- or 3-point attempt, with attempts, makes and points.

#### Scenario: Game between two power-conference teams
- **WHEN** a completed game between teams from two different power conferences is processed
- **THEN** each team's attempts are added under its own conference and the game is counted once

#### Scenario: Game against a non-power opponent
- **WHEN** a power-conference team plays a completed game against a team outside those conferences
- **THEN** the power-conference team's attempts are included and the opponent's attempts are not

### Requirement: Publish power-conference and SEC-only baselines
The system SHALL publish, for each season, a combined baseline summing all five power conferences and an SEC-only baseline. Each SHALL report its label, games, attempts and excluded attempts.

#### Scenario: Combined equals the sum of conferences
- **WHEN** a season's data is rebuilt
- **THEN** every location total in the combined baseline equals the sum of that location's totals across the five conferences

#### Scenario: SEC-only baseline
- **WHEN** a season's data is rebuilt
- **THEN** the SEC-only baseline contains exactly the SEC teams' attempts

### Requirement: Look up conference membership each season
The system SHALL determine each season's power-conference membership from the source's conference standings, not from a fixed list. It SHALL stop the run with a clear error, changing no data, if membership for any of the five conferences cannot be read.

#### Scenario: Realignment between seasons
- **WHEN** data for two seasons is built and a team changed conferences between them
- **THEN** each season's baseline counts that team under the conference it belonged to that season

#### Scenario: Membership lookup fails
- **WHEN** the standings for one of the five conferences cannot be fetched or list no teams
- **THEN** the run fails with an error naming that conference and no data files are changed

### Requirement: Upgrade previously processed games
The system SHALL re-process any previously processed game whose stored data predates the per-conference format or was split using different conference membership, without manual steps.

#### Scenario: Old-format game file
- **WHEN** a run finds a processed game stored in the SEC-only format
- **THEN** that game is fetched again and stored with per-conference totals

## MODIFIED Requirements

### Requirement: Classify 2 vs 3 and result from source fields
The system SHALL decide whether an attempt is a 2 or a 3 from the source's points-attempted value. When that value is missing or zero on a shooting play, it SHALL use the source's score value for the play instead. Whether the attempt was made, and its points, SHALL come from the source's scoring fields. The system SHALL NOT infer these from shot location or description text.

#### Scenario: Three near the arc
- **WHEN** the source marks an attempt as a 3-point attempt whose location sits on the arc
- **THEN** the stored record is a 3-point attempt

#### Scenario: Points attempted missing
- **WHEN** a game's shooting plays report zero points attempted but a score value of 2 or 3
- **THEN** each play is stored as a 2- or 3-point attempt according to its score value, and free throws (score value 1) are still excluded

### Requirement: Exclude shots without a valid location
The system SHALL exclude any attempt that lacks a valid court location from location-based baseline totals and record how many attempts were excluded.

#### Scenario: Missing coordinates
- **WHEN** a power-conference team's attempt has no valid court location
- **THEN** it is left out of baseline location totals and counted in that baseline's excluded-attempts figure in the data metadata

### Requirement: Reprocessing is idempotent
The system SHALL produce the same stored data no matter how many times a game is processed.

#### Scenario: Game fetched twice
- **WHEN** a game that was already processed is fetched and processed again with unchanged source data
- **THEN** the LSU shot records and every baseline's totals are identical to before

#### Scenario: Source correction after the game
- **WHEN** the source corrects a game's play-by-play within the re-fetch window
- **THEN** the stored data reflects the corrected plays without double-counting the original

### Requirement: Fetch only new or recently finished games
The system SHALL fetch only completed games that are unprocessed, finished within the last 3 days, or due for an upgrade. Games not yet completed SHALL NOT be fetched.

#### Scenario: Routine nightly run
- **WHEN** a run starts and all older completed games are processed and up to date
- **THEN** only games completed since the last run, plus those within the re-fetch window, are requested from the source

#### Scenario: Scheduled game
- **WHEN** a game on a power-conference team's schedule has not finished
- **THEN** it is not fetched and contributes no data

### Requirement: Keep data current on a schedule
The system SHALL run the data update automatically every night during the season and on manual request. It SHALL commit updated data to the repository only when the data changed.

#### Scenario: Nightly run with new games
- **WHEN** the nightly update runs after LSU or other power-conference games were completed
- **THEN** the new data is committed to the repository

#### Scenario: Nightly run with nothing new
- **WHEN** the nightly update runs and no data changed
- **THEN** no commit is made

#### Scenario: Manual backfill of a season
- **WHEN** a maintainer triggers the update manually for a given season
- **THEN** all completed games for that season are processed and committed

## REMOVED Requirements

### Requirement: Maintain an SEC shot baseline
**Reason**: Replaced by "Maintain a power-conference shot baseline", which keeps SEC totals as one of five conferences.
**Migration**: The SEC-only comparison is still published as its own baseline (see "Publish power-conference and SEC-only baselines"). Existing game files are upgraded automatically.
