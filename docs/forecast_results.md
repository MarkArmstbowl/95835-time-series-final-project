# PeakPlan forecast results

PeakPlan produces a monthly market reference for planning hotel room rates and staffing in Downtown Las Vegas, the Strip and Las Vegas overall. The LVCVA snapshot contains 93 observed months from January 2019 through September 2026. The selected models forecast occupancy and average daily rate (ADR) for each of the next 12 months. [Source data and units](../data/README.md) · [Executed analysis](../notebooks/03_backtesting_and_model_selection.ipynb)

In the last observed month, September 2026, Downtown occupancy was 62.0% and ADR was $95.94. The Strip reported 80.1% and $184.63 for the same month. This difference matters when a manager chooses the geographic benchmark for their hotel. [Monthly observations](../data/processed/monthly_targets.csv) · [Data preparation and exploration](../notebooks/01_data_preparation.ipynb)

## October 2026 through September 2027 outlook

| Market | Highest forecast occupancy | Lowest forecast occupancy | Highest forecast ADR |
| --- | --- | --- | --- |
| Downtown | Oct 2026 · 70.7% | Aug 2027 · 47.8% | May 2027 · $111.20 |
| Strip | Apr 2027 · 87.6% | Jan 2027 · 78.6% | May 2027 · $225.06 |
| Las Vegas overall | Apr 2027 · 85.3% | Jan 2027 · 76.0% | Oct 2026 · $206.72 |

The highest-occupancy month and highest-rate month differ in each market. For example, Downtown's October occupancy forecast is 70.7%, with a nominal 80% range of 66.2–74.9%. The observed occupancy a year earlier was 75.2%. Its forecast ADR for the same month is $110.72, compared with $108.43 the year before. A manager can compare this outlook with their hotel's bookings when reviewing rates and staffing. The demand labels compare forecast occupancy with the lower and upper thirds of the market's last 36 observed months. [All 72 monthly forecasts, ranges and prior-year values](../outputs/forecasts/final_forecasts.csv)

## Model performance

Mean absolute error (MAE) measures the average size of a miss. The benchmark repeats the observed value from the same month one year earlier. The improvement column gives the percentage reduction in MAE relative to that benchmark. Coverage gives the share of observed values inside the selected model's nominal 80% interval.

| Market | Indicator | Selected model | Training history begins | Model MAE | Benchmark MAE | Improvement | Coverage |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| Downtown | Occupancy | SARIMA | Jan 2022 | 3.72 pp | 4.62 pp | 19.3% | 83.3% |
| Downtown | ADR | Robust STL + ETS | Jan 2019 | $5.43 | $6.55 | 17.1% | 100% |
| Strip | Occupancy | Harmonic regression with AR(1) errors | Jan 2022 | 2.56 pp | 3.10 pp | 17.5% | 89.6% |
| Strip | ADR | Seasonal naïve | Jan 2022 | $10.64 | $10.64 | 0.0% | 97.9% |
| Las Vegas overall | Occupancy | Harmonic regression with AR(1) errors | Jan 2022 | 2.70 pp | 3.05 pp | 11.3% | 87.5% |
| Las Vegas overall | ADR | Seasonal ETS | Jan 2022 | $9.49 | $9.74 | 2.6% | 100% |

Occupancy errors are in percentage points (pp). ADR errors are in USD per occupied room night. The archived tables also report RMSE, and the candidate-level comparison includes MAPE and average interval width. [Selected-model accuracy](../outputs/evaluation/app_accuracy.csv) · [All 120 candidate results](../outputs/evaluation/backtest_metrics.csv)

![Selected and benchmark mean absolute error for occupancy and ADR across all three markets](../outputs/figures/selected_vs_baseline.png)

**Downtown occupancy.** The lowest-MAE candidate was an all-history seasonal VAR (2.90 pp), but its intervals averaged 68.6 pp wide. Recent-window seasonal ETS also had lower MAE (3.49 pp), with only 32 of 48 actuals inside its nominal 80% range. The team chose recent-window SARIMA for an average interval width of 13.7 pp and coverage of 40 out of 48. It beat last year's benchmark at three of the four cutoffs. [Selection rationale for each series](../outputs/evaluation/model_selection.csv) · [Downtown forecasts against actuals at the latest cutoff](../outputs/figures/downtown_actual_vs_forecast.png)

**Limits by market and horizon.** For Strip and overall occupancy, the selected model reduced MAE by about 47% and 40%, respectively, at horizons 1–3. At horizons 10–12 its MAE was about 18% and 35% higher than the benchmark. Both Downtown targets beat the benchmark in all four three-month horizon groups. For Strip ADR, the benchmark itself had the lowest pooled MAE. The 2.6% gain for overall ADR came with wins at only two of four cutoffs. [Horizon and cutoff comparisons in Notebook 03](../notebooks/03_backtesting_and_model_selection.ipynb)

## How the backtest was run

Notebook 02 generated forecasts from ten candidate methods using two training windows, one beginning in January 2019 and the other in January 2022. In Notebook 03, each fit used observations dated through its historical cutoff and predicted the next 12 months. The actuals were joined after forecasting. [Model development and candidate forecasts](../notebooks/02_model_development.ipynb) · [Forecasting methods](../src/peakplan_models.py)

| Last training month | Months scored |
| --- | --- |
| Dec 2024 | Jan–Dec 2025 |
| Mar 2025 | Apr 2025–Mar 2026 |
| Jun 2025 | Jul 2025–Jun 2026 |
| Sep 2025 | Oct 2025–Sep 2026 |

All 480 forecast calls completed, producing 5,760 forecast–actual pairs. The 24 logged warnings concerned starting values for SARIMA fits that subsequently converged. Selection used the lowest pooled MAE among complete candidates, with the documented Downtown occupancy exception. The six choices were then refitted through September 2026. [Fit log](../outputs/evaluation/fit_log.csv) · [Monthly backtest predictions](../outputs/evaluation/backtest_predictions.csv)

Each candidate was scored on 48 pairs per market and indicator. The windows overlap, so those pairs span 21 distinct observed months. The same backtests informed model selection, and the workbooks include retrospective revisions. The errors and coverage rates above describe historical performance on this snapshot. Future accuracy, performance for an individual hotel and any financial benefit would need separate evidence.
