# Spec Delta

## ADDED Requirements

### Requirement: Player card for a selected player
When one player is selected, the shot charts page SHALL show a card at the top of the chart with the player's headshot, name, jersey number, position and ESPN's season averages (GP, MIN, PTS, REB, AST, FG%, 3P%, FT%), labeled as season averages. The averages SHALL NOT change with the filters. The card SHALL NOT appear for the whole team.

#### Scenario: Pick a player
- **WHEN** the viewer selects Herbert Jones
- **THEN** the card shows his headshot, his jersey number, his position and his season averages, such as 6.7 PTS in 20 GP

#### Scenario: Filters don't change averages
- **WHEN** a player is selected and the viewer filters to away games
- **THEN** the shot chart changes but the card's season averages stay the same

#### Scenario: Whole team
- **WHEN** "Whole team" is selected
- **THEN** no player card is shown

### Requirement: Player card fallbacks
The player card SHALL show the player's initials when no headshot is available or the image fails to load, and SHALL say season averages are unavailable when none were saved.

#### Scenario: Headshot fails to load
- **WHEN** a selected player's headshot image can't be loaded
- **THEN** the card shows a circle with the player's initials in its place

#### Scenario: No saved averages
- **WHEN** a selected player has no saved season averages
- **THEN** the card shows the player's name and says season averages are unavailable
