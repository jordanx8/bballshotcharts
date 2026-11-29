# Spec Delta

## ADDED Requirements

### Requirement: Heat view of shot attempts
The chart's view control SHALL offer a Heat view alongside the hex map and zones. The Heat view SHALL show where the selected shots were taken as a smoothed heatmap on the court, darker where more attempts were taken, with makes and misses counted the same.

#### Scenario: Switch to Heat
- **WHEN** the viewer chooses the Heat view
- **THEN** the court shows a heatmap of the selected shots, and the chosen view is remembered in the same browser

#### Scenario: Concentrated shooter
- **WHEN** a player has taken most of their attempts at the rim
- **THEN** the area around the rim is the darkest part of the heatmap

#### Scenario: Empty floor
- **WHEN** no selected shots were taken in or near an area of the court
- **THEN** that area shows the plain court with no heat color

### Requirement: Heat colors show raw attempts
Heat colors SHALL represent raw attempt counts on a single-hue light-to-dark scale fitted to the current selection. The legend SHALL label its color steps with the attempt counts they stand for and SHALL NOT express them as percentages or rates.

#### Scenario: Legend in attempts
- **WHEN** the Heat view is displayed
- **THEN** the legend shows its color steps labelled with numbers of attempts

#### Scenario: Different selections
- **WHEN** the viewer changes from the whole team to a single player
- **THEN** the heatmap and its legend numbers update to that player's attempts

### Requirement: Heat details on hover or tap
The Heat view SHALL show, for a spot the viewer hovers over or taps, how many selected attempts were taken within 3 ft of that spot and how many of them were made.

#### Scenario: Inspect a spot
- **WHEN** the viewer hovers over or taps a spot on the heatmap
- **THEN** the number of selected attempts within 3 ft and the makes among them are displayed

### Requirement: Heat view independent of efficiency settings
The Heat view SHALL reflect the shot filters and support the dot overlay. The comparison baseline and the minimum-attempts setting SHALL NOT change it.

#### Scenario: Filters apply
- **WHEN** the viewer selects a player and "away" games only in the Heat view
- **THEN** the heatmap shows only that player's away attempts

#### Scenario: Baseline ignored
- **WHEN** the viewer switches "Compare with" between Power conferences and SEC only in the Heat view
- **THEN** the heatmap and its legend do not change

#### Scenario: Dots over heat
- **WHEN** the dot overlay is on in the Heat view
- **THEN** every selected shot is drawn as a make or miss above the heatmap

#### Scenario: Phone width
- **WHEN** the Heat view is shown on a 375-pixel-wide screen
- **THEN** the court, view control and legend fit without horizontal scrolling and spot details open on tap
