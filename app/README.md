# PeakPlan web prototype

An interactive monthly hotel-market outlook for Downtown Las Vegas, the Strip, and Las Vegas overall. Open the calendar, pick a market and month, and compare occupancy and average daily rate (ADR) with the same month last year. The what-if planner uses those figures as editable assumptions.

## Open or share the demo

Open `app/dist/index.html` in a browser after building. The single HTML file includes the forecasts, fonts, photograph, and application. You can rename it to `PeakPlan.html` and send it to a teammate who can download it and open it in their browser. A saved copy keeps the data snapshot from its build. The build folder is Git-ignored.

For development, run these commands from the repository root with Node.js 22.12+ and npm.

```sh
cd app
npm ci
npm run dev
```

Open the local address printed by Vite. Run `npm test` to check the data integration and `npm run build` to type-check and recreate the portable page. Python and the forecasting environment are only needed to regenerate the source CSVs.

## Forecast data

The build reads the completed notebook exports from the repository. The forecast period is October 2026 through September 2027. Share a hosted link after navigating to preserve the page, market, and month in the URL.

| Source | Behavior |
| --- | --- |
| [Final forecasts](../outputs/forecasts/final_forecasts.csv) | 72 rows from Notebook 03, one per market, metric, and forecast month. The Outlook shows the selected forecast, its 80% prediction range, and the prior-year observation. The what-if planner and guided questions use these same forecasts. |
| [Historical accuracy](../outputs/evaluation/app_accuracy.csv) | Six rows from Notebook 03. The Accuracy page compares each selected model’s mean absolute error with repeating last year and shows the share of actuals within the forecast range. |
| [Candidate forecasts](../outputs/forecasts/candidate_forecasts.csv) | Notebook 02’s model comparisons. If the final forecasts are absent, the fallback preview uses seasonal ETS trained on data since January 2022. |

The data loader checks complete monthly series, model and window names, interval bounds, units, and evaluation keys. After regenerating the two Notebook 03 exports, rebuild to refresh the bundled data. The backtest results and selection rationale are in the [forecast report](../docs/forecast_results.md).

Occupancy values in the source are fractions. The app displays them as percentages and differences in percentage points. ADR is USD per occupied room night. Demand labels use each market’s trailing 36 observed occupancy values. The what-if estimate multiplies available rooms by days in the month, assumed occupancy, and the adjusted nightly rate. Guided questions calculate their answers from the same exports and run offline.

## Optional branch deployment

The [Pages workflow](../.github/workflows/peakplan-preview.yml) runs on relevant pushes to `feat/web-prototype`. It builds from the lockfile and publishes the single HTML file. GitHub Pages serves one site per project repository.

1. In the repository’s **Settings → Pages → Build and deployment**, select **GitHub Actions**.
2. If **Settings → Environments → github-pages** restricts deployment branches, allow `feat/web-prototype`.
3. Push the prototype source and workflow to that branch. Find the public link in the successful deployment or **Settings → Pages**. If the first deployment ran before Pages was enabled, re-run the failed workflow after saving the settings.
4. To take the demo down, disable **PeakPlan branch preview** under **Actions**, then select **Unpublish site** under **Settings → Pages**.

## Sources and credits

Forecast inputs come from the [LVCVA Executive Summary](https://www.lvcva.com/research/reports/post/lvcva-executive-summary-of-southern-nevada-tourism-indicators/). The header photograph is Carol M. Highsmith’s 2009 *Night aerial view, Las Vegas, Nevada*, from the [Library of Congress](https://www.loc.gov/item/2010630632/). It illustrates the destination across all three views. Fonts are DM Sans and Instrument Serif. The portable page embeds the third-party license notices.
