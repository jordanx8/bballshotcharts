# shot-data-ingest Specification

## Purpose

Keeps an accurate, current record of every LSU and New Orleans Pelicans field-goal attempt and possession, plus the baselines they're compared with (power conferences, all of Division I and SEC only for LSU; the NBA average for the Pelicans), pulled from ESPN and committed to the repository as JSON.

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
- **WHEN** the nightly update runs after LSU or other power-conference games were completed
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

### Requirement: Record shooter position
The system SHALL record each field-goal attempt's shooter position as guard, forward or center, taken from the game's box score. Guard-type listings (G, PG, SG) SHALL count as guard and forward-type listings (F, SF, PF) as forward. Any other or missing listing SHALL leave the position unknown.

#### Scenario: LSU shot position
- **WHEN** an LSU player listed as "G" in the box score takes a shot
- **THEN** the stored LSU shot record has position guard

#### Scenario: Specific listings folded in
- **WHEN** a baseline team's player is listed as "PF"
- **THEN** their shots count as forward shots

#### Scenario: Unknown position
- **WHEN** a player is listed as "NA" or has no position
- **THEN** their shots still count in the all-positions baselines and in no position baseline

### Requirement: Publish same-position baselines
For each published baseline (power conferences and SEC only), the system SHALL also publish guard, forward and center baselines with the same location totals format. Each SHALL report its label, games, attempts and excluded attempts. The all-positions baselines SHALL keep the same totals as before.

#### Scenario: Positions add up
- **WHEN** a season's data is rebuilt
- **THEN** for every location, the guard, forward and center totals plus the unknown-position shots equal the all-positions total

#### Scenario: All-positions unchanged
- **WHEN** the same games are processed before and after this change
- **THEN** the all-positions power-conference and SEC-only baselines have identical location totals

#### Scenario: Stored games upgraded
- **WHEN** a run finds processed games stored without position information
- **THEN** those games are fetched again and stored with positions, without manual steps

### Requirement: Maintain an all-Division I baseline
The system SHALL maintain and publish an all-Division I baseline built from field-goal attempts by every Division I team, LSU included, in every completed game they played that season. Shots by non-Division I opponents SHALL NOT count. The all-D1 baseline SHALL also be published in guard, forward and center versions.

#### Scenario: Game between two D1 teams outside the power conferences
- **WHEN** a completed game between two non-power Division I teams is processed
- **THEN** both teams' attempts are added to the all-D1 baseline and to neither the power-conference nor the SEC baseline

#### Scenario: Game against a non-D1 opponent
- **WHEN** a Division I team plays a completed game against a non-Division I team
- **THEN** only the Division I team's attempts are counted

#### Scenario: Existing baselines unchanged
- **WHEN** the same games are processed before and after this change
- **THEN** the power-conference and SEC-only baselines, all positions and per position, have identical location totals

### Requirement: Look up Division I membership in one request
The system SHALL determine each season's Division I conferences and teams from the source's Division I standings. It SHALL stop the run with a clear error, changing no data, if that response is malformed, if any of the five power conferences is missing or empty, or if implausibly few teams are listed.

#### Scenario: Membership read
- **WHEN** a run starts for a season
- **THEN** every Division I conference and its teams are recorded for that season

#### Scenario: Power conference missing
- **WHEN** the Division I standings response does not include one of the five power conferences
- **THEN** the run fails with an error naming that conference and no data files are changed

### Requirement: Rebuild possessions for LSU games
For every processed LSU game, the system SHALL rebuild every possession for both LSU and the opponent. Each SHALL record team, half, start and end clock, length, how it started, context (transition or half court), whether it included an offensive rebound, how it ended, points (including free throws), second-chance points, and field-goal, free-throw and turnover counts.

#### Scenario: Offensive rebound
- **WHEN** LSU misses, gets the offensive rebound and scores
- **THEN** it is one LSU possession marked as including an offensive rebound, with those points counted as second-chance points

#### Scenario: And-one
- **WHEN** LSU makes a shot while fouled and then the free throw
- **THEN** it is one LSU possession worth 3 points

#### Scenario: Transition
- **WHEN** LSU gets a defensive rebound and shoots 5 seconds later
- **THEN** that possession's context is transition

### Requirement: Possessions reconcile with the box score
For every LSU game, the sum of each team's possession points SHALL equal that team's final score. A game whose possessions don't reconcile SHALL be marked unprocessed with a reason instead of being published.

#### Scenario: Reconciled game
- **WHEN** an LSU game's possessions are rebuilt
- **THEN** LSU's possession points add up to LSU's final score and the opponent's to the opponent's final score

#### Scenario: Rules miscount
- **WHEN** rebuilt possession points differ from a team's final score
- **THEN** that game is withheld with a reason naming both totals

### Requirement: Record LSU lineups on possessions
Each possession SHALL record the five LSU players on the floor when it started, tracked from the box score starters and substitutions. A possession without exactly five LSU players SHALL be flagged, excluded from lineup data, and counted in the run summary.

#### Scenario: Substitution
- **WHEN** an LSU player subs out and another subs in during a dead ball
- **THEN** the next possession's lineup has the incoming player instead of the outgoing one

#### Scenario: Lineup check
- **WHEN** a season's LSU possessions are rebuilt
- **THEN** the run summary reports how many possessions were flagged for not having five LSU players

### Requirement: Publish LSU possessions
The system SHALL publish all LSU-game possessions for a season as one file. Each LSU shot record SHALL reference the possession it belongs to.

#### Scenario: Join shots to possessions
- **WHEN** a season's data is rebuilt
- **THEN** every LSU shot references an LSU possession in the same game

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
