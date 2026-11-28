# shot-data-ingest Specification

## Purpose

Keeps an accurate, current record of every LSU field-goal attempt and a power-conference shot baseline (with an SEC-only view), pulled from ESPN and committed to the repository as JSON.

## Requirements

### Requirement: Record every LSU field-goal attempt
The system SHALL store one record per LSU field-goal attempt in each completed game of the selected season. Each record SHALL include game, date, opponent, home/away, half, clock, shooter, assister (or none), court location, 2- or 3-point attempt, result, points and shot type. Free throws SHALL NOT be recorded.

#### Scenario: Shot counts match the box score
- **WHEN** a completed LSU game has been processed
- **THEN** the number of stored LSU field-goal attempts, makes and 3-point attempts for that game equals the official box score values

#### Scenario: Assisted make
- **WHEN** an LSU make lists an assisting player
- **THEN** the stored record names that player as the assister

#### Scenario: Free throws excluded
- **WHEN** a game contains LSU free-throw attempts
- **THEN** none of them appear in the stored LSU shot records

### Requirement: Classify 2 vs 3 and result from source fields
The system SHALL decide whether an attempt is a 2 or a 3 from the source's points-attempted value, and whether it was made, and its points, from the source's scoring fields. It SHALL NOT infer these from shot location or description text.

#### Scenario: Three near the arc
- **WHEN** the source marks an attempt as a 3-point attempt whose location sits on the arc
- **THEN** the stored record is a 3-point attempt

### Requirement: Maintain an SEC shot baseline
The system SHALL maintain baseline shot totals for field-goal attempts by all 16 SEC teams, LSU included, in every completed game they played that season, conference and non-conference. Totals SHALL be kept by court location and 2- or 3-point attempt, with attempts, makes and points.

#### Scenario: Game between two SEC teams
- **WHEN** a completed game between two SEC teams is processed
- **THEN** both teams' attempts are added to the baseline and the game is counted once

#### Scenario: Non-conference game
- **WHEN** an SEC team plays a completed non-conference game
- **THEN** that SEC team's attempts are included in the baseline and the opponent's attempts are not

### Requirement: Exclude shots without a valid location
The system SHALL exclude any attempt that lacks a valid court location from location-based baseline totals and record how many attempts were excluded.

#### Scenario: Missing coordinates
- **WHEN** an SEC team's attempt has no valid court location
- **THEN** it is left out of baseline location totals and counted in the excluded-attempts figure in the data metadata

### Requirement: Reprocessing is idempotent
The system SHALL produce the same stored data no matter how many times a game is processed.

#### Scenario: Game fetched twice
- **WHEN** a game that was already processed is fetched and processed again with unchanged source data
- **THEN** the LSU shot records and SEC baseline totals are identical to before

#### Scenario: Source correction after the game
- **WHEN** the source corrects a game's play-by-play within the re-fetch window
- **THEN** the stored data reflects the corrected plays without double-counting the original

### Requirement: Fetch only new or recently finished games
The system SHALL fetch only completed games that are unprocessed or finished within the last 3 days. Games not yet completed SHALL NOT be fetched.

#### Scenario: Routine nightly run
- **WHEN** a run starts and all older completed games are processed
- **THEN** only games completed since the last run, plus those within the re-fetch window, are requested from the source

#### Scenario: Scheduled game
- **WHEN** a game on an SEC schedule has not finished
- **THEN** it is not fetched and contributes no data

### Requirement: Tolerate failed or empty games
The system SHALL continue a run when an individual game fails to download or returns no plays. That game SHALL be marked unprocessed with a reason and retried on later runs.

#### Scenario: Game with no play-by-play
- **WHEN** a completed game returns no plays
- **THEN** the run finishes, other games are stored, and that game is listed as unprocessed with a reason

### Requirement: Fail loudly on unexpected source format
The system SHALL stop the run with a clear error, without overwriting committed data, when source responses lack the fields it depends on.

#### Scenario: Format change
- **WHEN** a game response is missing the shot fields the system relies on
- **THEN** the run fails with an error naming the missing field and no data files are changed

### Requirement: Keep data current on a schedule
The system SHALL run the data update automatically every night during the season and on manual request. It SHALL commit updated data to the repository only when the data changed.

#### Scenario: Nightly run with new games
- **WHEN** the nightly update runs after LSU or SEC games were completed
- **THEN** the new data is committed to the repository

#### Scenario: Nightly run with nothing new
- **WHEN** the nightly update runs and no data changed
- **THEN** no commit is made

#### Scenario: Manual backfill of a season
- **WHEN** a maintainer triggers the update manually for a given season
- **THEN** all completed games for that season are processed and committed

### Requirement: Record data freshness
The system SHALL record in the committed data the time of the last update that changed the data, the seasons available and the excluded-attempts figures.

#### Scenario: After an update with new data
- **WHEN** an update run completes successfully and the data changed
- **THEN** the metadata shows that run's completion time

#### Scenario: After an update with nothing new
- **WHEN** an update run completes and no data changed
- **THEN** the metadata keeps its previous time, so nothing needs committing
