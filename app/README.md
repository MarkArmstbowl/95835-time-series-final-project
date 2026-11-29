# PeakPlan web prototype

An interactive monthly hotel-market outlook for Downtown Las Vegas, the Strip, and Las Vegas overall. Open the calendar, pick a market and month, and compare occupancy and average daily rate (ADR) with the same month last year. The what-if planner uses those figures as editable assumptions.

## Open or share the demo

Open `app/dist/index.html` in a browser after building. The single HTML file includes the forecasts, fonts, photograph, and application. You can rename it to `PeakPlan.html` and send it to a teammate who can download it and open it in their browser. A saved copy keeps the data snapshot from its build. The build folder is Git-ignored.

For development, run these commands from the repository root with Node.js 22.12+ and npm:

```sh
cd app
npm ci
npm run dev
```

Open the local address printed by Vite. Run `npm test` to check the data integration and `npm run build` to type-check and recreate the portable page. Python and the forecasting environment are only needed to regenerate the source CSVs.

## Data and model selection

The build reads the exports directly from the repository. The calendar, monthly details, chart, scenarios, and guided questions all use the same selected market and month. Share a hosted link after navigating to preserve the page, market, and month in the URL.

| Source | Behavior |
| --- | --- |
| `outputs/forecasts/candidate_forecasts.csv` | The preview consistently uses seasonal ETS with history since January 2022 for all six market/metric pairs. This fixed choice illustrates the forecasting workflow before evaluation. |
| `outputs/forecasts/final_forecasts.csv` | Takes priority when present. The app expects 12 months per metric and market, uses each series’ selected model and training window, and reads the displayed dates from the file. |
| `outputs/evaluation/app_accuracy.csv` | Enables the Accuracy results once matching final forecasts exist. Expected fields follow the [modeling handoff](../docs/modeling_handoff.md). Until then the page shows the planned evaluation. |

The data loader checks series completeness, consistent model selection, interval bounds, units, and evaluation keys. An invalid final export stops the build. Replace or merge the matching CSV exports into the **prototype branch** and rebuild to publish updated figures from Notebook 3.

Occupancy values in the source are fractions. The app displays them as percentages and differences in percentage points. ADR is USD per occupied room night. Demand labels use each market’s trailing 36 observed occupancy values. The what-if estimate multiplies available rooms by days in the month, assumed occupancy, and the adjusted nightly rate. Guided questions calculate their answers from the same exports and run offline.

## Optional branch deployment

The [Pages workflow](../.github/workflows/peakplan-preview.yml) runs on relevant pushes to `feat/web-prototype`. It builds from the lockfile and publishes the single HTML file. GitHub Pages serves one site per project repository.

1. In the repository’s **Settings → Pages → Build and deployment**, select **GitHub Actions**.
2. If **Settings → Environments → github-pages** restricts deployment branches, allow `feat/web-prototype`.
3. Push the prototype source and workflow to that branch. Find the public link in the successful deployment or **Settings → Pages**. If the first deployment ran before Pages was enabled, re-run the failed workflow after saving the settings.
4. To take the demo down, disable **PeakPlan branch preview** under **Actions**, then select **Unpublish site** under **Settings → Pages**. Later, a team-approved production workflow can target `main`.

## Sources and credits

Forecast inputs come from the [LVCVA Executive Summary](https://www.lvcva.com/research/reports/post/lvcva-executive-summary-of-southern-nevada-tourism-indicators/). The header photograph is Carol M. Highsmith’s 2009 *Night aerial view, Las Vegas, Nevada*, from the [Library of Congress](https://www.loc.gov/item/2010630632/). It illustrates the destination across all three views. Fonts are DM Sans and Instrument Serif. The portable page embeds the third-party license notices.
