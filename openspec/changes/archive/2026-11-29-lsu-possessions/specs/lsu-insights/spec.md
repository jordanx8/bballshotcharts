# Spec Delta

## ADDED Requirements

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
