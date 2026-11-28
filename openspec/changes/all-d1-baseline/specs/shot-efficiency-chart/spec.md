# Spec Delta

## ADDED Requirements

### Requirement: All Division I comparison choice
The "Compare with" control SHALL offer "All Division I" in addition to "Power conferences" and "SEC only". Power conferences SHALL remain the default for new viewers. When chosen, every comparison on the page, including the same-position comparison, SHALL use the all-Division I baseline, and labels SHALL name it.

#### Scenario: Menu choices
- **WHEN** a new viewer opens the page
- **THEN** the "Compare with" menu lists Power conferences (selected), All Division I and SEC only

#### Scenario: Choose All Division I
- **WHEN** the viewer chooses All Division I
- **THEN** hex colors, zone ratings, tooltips and the zone table compare against all Division I shooters, labels read "D1 avg", and the freshness line shows the D1 baseline's games and shots

#### Scenario: With same position
- **WHEN** All Division I is chosen and the Same position toggle is on for a forward
- **THEN** comparisons use Division I forwards and labels read "D1 avg, forwards"
