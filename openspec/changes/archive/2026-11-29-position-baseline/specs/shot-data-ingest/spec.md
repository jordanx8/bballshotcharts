# Spec Delta

## ADDED Requirements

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
