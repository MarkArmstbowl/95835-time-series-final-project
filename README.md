# PeakPlan

PeakPlan helps revenue managers at independent and mid-size Las Vegas hotels plan room rates and staffing budgets. It forecasts monthly market occupancy and average daily rate (ADR) for Downtown, the Strip and Las Vegas overall. The current outlook runs from **October 2026 through September 2027**, using LVCVA observations through September 2026.

Four historical backtests informed the model choices for all six market and indicator combinations. For Downtown occupancy, the selected model missed by **3.72 percentage points on average**, compared with **4.62** for repeating last year. For Strip ADR, repeating last year's rate had the lowest average error and became the final forecast. [Forecast results for all six series](docs/forecast_results.md)

## Find what you need

| Task | Start here |
| --- | --- |
| Use the product demo | [Open the deployed demo](https://markarmstbowl.github.io/95835-time-series-final-project/) or [build the current checkout locally](app/README.md). The hosted page reflects the last successful Pages deployment. |
| Prepare the pitch | [Results and interpretation](docs/forecast_results.md) · [All six models against the benchmark](outputs/figures/selected_vs_baseline.png) · [Downtown actuals and forecasts](outputs/figures/downtown_actual_vs_forecast.png) |
| Look up a month or a market’s historical error | [Final monthly forecasts](outputs/forecasts/final_forecasts.csv) · [Accuracy by market and indicator](outputs/evaluation/app_accuracy.csv) |
| Trace the source data or review the product design | [Data sources and units](data/README.md) · [Wireframe and design references](wireframe/README.md) |

## Notebook workflow

Each notebook includes its saved outputs. To reproduce the forecast from the checked-in monthly data, open **03** and run all cells. To start from the original Excel workbooks, run **02**, then **03**.

| Notebook | Input | Output |
| --- | --- | --- |
| [01 · Data preparation and exploration](notebooks/01_data_preparation.ipynb) | LVCVA annual workbooks. Its original setup downloads the workbook archive from Drive. | In-memory indicator tables and saved charts documenting the source, cleaning and exploratory analysis. |
| [02 · Forecast model development](notebooks/02_model_development.ipynb) | Eight local workbooks in `data/raw/lvcva/`. | [279 market-month observations](data/processed/monthly_targets.csv) and [1,440 candidate forecast rows](outputs/forecasts/candidate_forecasts.csv) covering ten methods and two training windows. |
| [03 · Backtesting and model selection](notebooks/03_backtesting_and_model_selection.ipynb) | The processed monthly table and models in `src/`. | Backtest predictions, scores and model selections in `outputs/evaluation/`, two comparison charts in `outputs/figures/`, and 72 selected monthly forecasts in `outputs/forecasts/final_forecasts.csv`. |

### Python setup

The project environment uses Python 3.11 or newer. Notebooks 02 and 03 have been verified with Python 3.11. Run these commands from the repository root on macOS or Linux.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

For Windows, use PowerShell.

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

In VS Code, select this project's `.venv` as the notebook kernel. Notebooks 02 and 03 resolve their paths from the repository root or the `notebooks/` directory. The web app reads observations and exported forecasts, scores and backtest rows. The app guide covers [local development and deployment from main](app/README.md).

## Repository layout

```text
data/raw/lvcva/      Original annual Excel workbooks
data/processed/      Monthly observations used for fitting and scoring
notebooks/           01 preparation → 02 model development → 03 backtesting and selection
src/                 Workbook reader and shared forecasting methods
outputs/forecasts/   Candidate forecasts from 02 and selected forecasts from 03
outputs/evaluation/  Historical predictions, accuracy, fit log and selection rationale
outputs/figures/     Backtest charts for the presentation and report
docs/                Forecast results and supporting LVCVA source report
wireframe/           Interface design references
app/                 Interactive PeakPlan web app
slides/              Reserved for the team's presentation files
```

## Course milestones

CMU 95-835, Time Series Forecasting in Python, Fall 2026.

| Deliverable | Deadline | Contents |
| --- | --- | --- |
| Part A | December 2, 2026, in class | Investment pitch (up to 10 minutes), customer and product case, backtest evidence, and plan for the investment. |
| Part B | December 9, 2026, 6:30 PM EST | Pitch video, product wireframe and reproducible forecasting notebook. |
