# Spec Delta

## ADDED Requirements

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
