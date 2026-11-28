# site-publishing Specification

## Purpose

Publishes the shot chart as a public static website on GitHub Pages that always serves the latest committed data, with no server to run.

## Requirements

### Requirement: Static site on GitHub Pages
The site SHALL be served as static files from GitHub Pages with no server-side code. It SHALL load its shot data from the committed data files.

#### Scenario: Visitor opens the site
- **WHEN** a visitor opens the site's GitHub Pages address
- **THEN** the shot chart loads using the latest published data

### Requirement: Redeploy when site or data changes
The site SHALL be redeployed automatically whenever the site files or the committed data change on the main branch, including data commits made by the scheduled update.

#### Scenario: Nightly data commit
- **WHEN** the scheduled update commits new data
- **THEN** the published site serves that new data without any manual step

#### Scenario: Site code change
- **WHEN** a change to the site files is pushed to the main branch
- **THEN** the published site reflects that change

### Requirement: Last good deployment stays live
The published site SHALL stay available with its previous content when a data update or deployment fails.

#### Scenario: Failed update
- **WHEN** a data update run fails
- **THEN** the site keeps serving the last successfully deployed data

### Requirement: Clear error when data cannot load
The site SHALL show a readable message instead of an empty or broken chart when its data files cannot be loaded.

#### Scenario: Data file missing
- **WHEN** the site cannot load its data files
- **THEN** it displays a message that the data is unavailable

### Requirement: Remove legacy script and exports
The repository SHALL no longer contain the legacy one-off chart script or the exported CSV files once the new pipeline and site are in place.

#### Scenario: After the change
- **WHEN** the change is complete
- **THEN** `main.py`, `lsu_2025-26_pbp.csv`, `lsu_player_makes.csv` and `lsu_player_misses.csv` are gone from the repository
