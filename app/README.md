# PeakPlan web app

An interactive monthly hotel-market outlook for Downtown Las Vegas, the Strip, and Las Vegas overall. Select a market to trace its last 24 observed months into the next 12 forecast months. Use the calendar to review occupancy and average daily rate (ADR), explore earlier forecasts on the Accuracy page, or carry a month’s estimates into the what-if planner.

## Open or share the demo

Open `app/dist/index.html` in a browser after building. The single HTML file includes the forecasts, fonts, photograph, and application. You can rename it to `PeakPlan.html` and send it to a teammate who can download it and open it in their browser. A saved copy keeps the data snapshot from its build. The build folder is Git-ignored.

For development, run these commands from the repository root with Node.js 22.12+ and npm.

```sh
cd app
npm ci
npm run dev
```

Open the local address printed by Vite. Run `npm test` to check the data integration and `npm run build` to type-check and recreate the portable page. Use `npm run build:release` to run the same build as GitHub Pages. The release build requires the final forecasts, observations, scores and historical forecast rows. Python is needed only to regenerate the notebook exports.

## Forecast data

The build reads the completed notebook exports from the repository. The forecast period is October 2026 through September 2027. Share a hosted link after navigating to preserve the page, market, selected month, metric and chosen backtest cutoff.

| Source | Behavior |
| --- | --- |
| [Final forecasts](../outputs/forecasts/final_forecasts.csv) | 72 rows from Notebook 03, one per market, metric, and forecast month. The Outlook shows the selected forecast, its 80% prediction range, and the prior-year observation. The what-if planner and guided questions use these same forecasts. |
| [Historical accuracy](../outputs/evaluation/app_accuracy.csv) | Six rows from Notebook 03. The Accuracy page compares each selected model’s mean absolute error with repeating last year and shows the share of actuals within the forecast range. |
| [Observed monthly targets](../data/processed/monthly_targets.csv) | The chart takes its dates, occupancy and ADR directly from the market observations, ending at the forecast cutoff. |
| [Backtest predictions](../outputs/evaluation/backtest_predictions.csv) | The build extracts the selected model and matching last-year benchmark for each market, metric and historical cutoff. The Accuracy page shows the 12 observations following that cutoff and pools errors by forecast horizon across cutoffs. |
| [Candidate forecasts](../outputs/forecasts/candidate_forecasts.csv) | Notebook 02’s model comparisons. If the final forecasts are absent, the fallback preview uses seasonal ETS trained on data since January 2022. |

The data loader checks complete monthly series, model and window names, interval bounds, units, and evaluation keys. Rebuild after regenerating notebook exports to refresh the bundled data. The backtest results and selection rationale are in the [forecast report](../docs/forecast_results.md).

Occupancy values in the source are fractions. The app displays them as percentages and differences in percentage points. ADR is USD per occupied room night. Demand labels use each market’s trailing 36 observed occupancy values. The what-if estimate multiplies available rooms by days in the month, assumed occupancy, and the adjusted nightly rate. Guided questions calculate their answers from the same exports and run offline.

## Publish from main

The [PeakPlan Pages workflow](../.github/workflows/peakplan-pages.yml) runs the data tests and release build on pull requests targeting `main`. After a qualifying merge or push to `main`, it publishes the tested HTML to the [project site](https://markarmstbowl.github.io/95835-time-series-final-project/). The URL stays the same across releases.

1. In **Settings → Pages**, set **Source** to **GitHub Actions**. The **github-pages** environment must allow the `main` branch.
2. Open a pull request to `main` from the feature branch. **Test and build site** validates the PR. The production deployment runs after merging changes to the app, its CSV inputs or the workflow.
3. Follow **Actions → PeakPlan Pages → Deploy main to GitHub Pages** for the published URL. To redeploy the current release, choose **Run workflow** and select `main`.
4. To take the site offline, disable **PeakPlan Pages** under **Actions**, then choose **Unpublish site** in **Settings → Pages**.

## Sources and credits

Forecast inputs come from the [LVCVA Executive Summary](https://www.lvcva.com/research/reports/post/lvcva-executive-summary-of-southern-nevada-tourism-indicators/). The header photograph is Carol M. Highsmith’s 2009 *Night aerial view, Las Vegas, Nevada*, from the [Library of Congress](https://www.loc.gov/item/2010630632/). It illustrates the destination across all three views. Fonts are DM Sans and Instrument Serif. The portable page embeds the third-party license notices.
