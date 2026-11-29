# Spec Delta

## ADDED Requirements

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
