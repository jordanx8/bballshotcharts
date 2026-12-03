# LSU and Pelicans Shot Charts

**[Open the live site → jordanx8.github.io/bballshotcharts](https://jordanx8.github.io/bballshotcharts/)**

Where LSU men's basketball and the New Orleans Pelicans take their shots, and how well they make them compared with the rest of college basketball or the NBA. The data comes from ESPN's play-by-play and updates every night during the season, so there's nothing to install: just open the link.

[![The LSU shot chart page, showing the Hex view and the zone table](docs/screenshots/hero.png)](https://jordanx8.github.io/bballshotcharts/)

## What you can do

- **Switch teams** with the "LSU Tigers | New Orleans Pelicans" toggle at the top. Each team gets its own court lines, record and standing.
- **Pick a player, game, venue, half (or quarter) and shot type** to narrow everything on the page.
- **Choose who to compare against** with "Compare with": power conferences, all of Division I or the SEC for LSU, and the NBA average for the Pelicans.
- **Share what you're looking at.** Your selections are kept in the page address, so copying the link opens the same view for someone else.
- **Use it on your phone.** The layout stacks on small screens, and dark mode follows your device.

## Shot charts

Three views of the same shots, switched with the **Hex / Zones / Heat** buttons above the court. Pick a single player and a card with their headshot and ESPN season averages appears above the chart.

| Hex | Zones | Heat |
|---|---|---|
| ![Hex view for one player](docs/screenshots/player-hex.png) | ![Zones view for one player](docs/screenshots/zones.png) | ![Heat view for one player](docs/screenshots/heat.png) |
| Each hexagon is a spot on the court. **Bigger** means more shots from there; **red** means more points per shot than the comparison, **blue** fewer. Dashed outlines are spots without enough shots to judge. | Ten zones, each labelled with makes/attempts and FG%. **Green** is more than 3 points above the comparison's FG% for that zone, **yellow** within 3, **red** more than 3 below. Gray zones have fewer than the "Min. attempts" setting. | Where the shots come from, makes and misses alike. Darker means more attempts. Hover or tap a spot for exact attempts and makes nearby. |

A few more options:

- **Show every shot** draws each make (dot) and miss (×) on top of any view.
- **Same position (G/F/C)** appears when a single player is picked, and compares them only against guards, forwards or centers.
- **By zone** next to the chart lists every zone's numbers with the difference from the comparison.

### The Pelicans, in dark mode

![Pelicans shot chart in the Zones view, in dark mode](docs/screenshots/pelicans-dark.png)

## Insights

The **Insights** tab (top left) uses the same filters to go past where shots come from.

**Shot quality vs shot making.** For each player, how good their shots are (what an average team scores on the same attempts) against how well they actually make them, plus total points added.

![Shot quality vs shot making chart and table](docs/screenshots/insights-q.png)

**Assist network.** Who sets up whom: the top passer-to-scorer pairs, a full who-assisted-whom grid, and each player's assists and points created.

![Assist network](docs/screenshots/insights-a.png)

**Lineups and combinations.** Points scored and allowed per 100 possessions for five-man units, or four-, three- and two-player groups, with a minimum-possessions filter. Below it, how the team does with each player on and off the floor.

![Five-man lineups table](docs/screenshots/insights-l.png)

There's also a **play type and possession context** section: points per possession after a stop, in transition, after an opponent's score and so on, and points per shot by play type (dunk, layup, floater, catch-and-shoot 3, pull-up…).

## On your phone

<img src="docs/screenshots/mobile.png" alt="The shot chart page on a phone" width="320">

## Good to know

- **Updated nightly** from October through April. The "Data updated" line under the heading shows when.
- **Free throws aren't included** in the shot charts. They do count in the possession and lineup numbers.
- **Small samples swing a lot.** Early in the season, or for bench players, check the attempt and possession counts before reading too much into a color.
- Data, logos and headshots come from ESPN. This is a fan project, not affiliated with LSU, the Pelicans, the NBA or ESPN.

## For developers

How the nightly fetcher, data files and GitHub Pages deploy work is in [DEVELOPMENT.md](DEVELOPMENT.md).
