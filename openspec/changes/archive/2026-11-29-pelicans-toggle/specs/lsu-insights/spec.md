# Spec Delta

## ADDED Requirements

### Requirement: Insights cover the selected team
Every Insights section (shot quality vs shot making, assist network, play type and possession context, lineups and combinations, and on/off) SHALL show the selected team's data. Shot quality SHALL use that team's baseline: NBA average for the Pelicans.

#### Scenario: Pelicans shot quality
- **WHEN** the Pelicans are selected on the Insights page
- **THEN** expected points per shot come from the NBA average baseline for the same kind of attempt from that spot

#### Scenario: Pelicans lineups
- **WHEN** the Pelicans are selected and the 5 size is chosen
- **THEN** the table lists Pelicans five-man units with offensive, defensive and net ratings per 100 possessions

### Requirement: Possession context names the period
The possession context table SHALL label start-of-period possessions "Start of a half" for LSU and "Start of a quarter" for the Pelicans.

#### Scenario: Pelicans context labels
- **WHEN** the Pelicans are selected
- **THEN** the context table shows a "Start of a quarter" row and no "Start of a half" row

### Requirement: Play types cover NBA shot wording
The play-type table SHALL classify NBA shot descriptions into named play types, including step-backs, turnaround and post shots, and tip-ins and putbacks. College descriptions SHALL keep their current categories.

#### Scenario: NBA step-back three
- **WHEN** a Pelicans 3-point attempt is described as a step back jump shot
- **THEN** it counts under the step-back 3 play type

#### Scenario: LSU table unchanged
- **WHEN** LSU is selected
- **THEN** the play-type categories and figures are the same as before this change
