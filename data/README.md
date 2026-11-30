# Data

## Source snapshot

The raw files come from the [LVCVA Executive Summary of Southern Nevada Tourism Indicators](https://www.lvcva.com/research/reports/post/lvcva-executive-summary-of-southern-nevada-tourism-indicators/), also linked from the [LVCVA Research Center](https://www.lvcva.com/research/).

`raw/lvcva/` holds the eight original workbooks, `LVCVA_2019.xlsx` through `LVCVA_2026.xlsx`.

The analysis snapshot contains **93 monthly observations, January 2019 through September 2026**. The 2026 workbook has date headers for October through December, but those months have no observations in this snapshot. YTD summaries, revision flags, and the separate year-over-year-change block are not additional monthly observations.

The accompanying August 2026 report provides source commentary and a cross-check on that month’s observed values. [Official PDF](../docs/source_reports/LVCVA_Executive_Summary_Aug2026.pdf)

## Targets and units

| Market segment | Occupancy field | ADR field |
|---|---|---|
| Las Vegas Overall | `Total Occupancy` | `Average Daily Room Rate (ADR)` |
| Strip | `Strip Occupancy` | `Strip ADR` |
| Downtown | `Downtown Occupancy` | `Downtown ADR` |

- Occupancy is stored as a fraction, so `0.62` means **62%**. The evaluation multiplies absolute occupancy errors by 100 to report percentage points.
- ADR is the average daily rate for sold rooms, in **USD**.
- Las Vegas Overall covers the broader market, including the Strip and Downtown. The forecasts describe aggregate hotel-market conditions.
- RevPAR and other published indicators are also retained for exploration. Some auxiliary fields have missing or pending values and reporting changes.

## Processing

[Notebook 01](../notebooks/01_data_preparation.ipynb) documents the extraction, label reconciliation, validation, and exploratory analysis. It creates `cleaned_market_indicators` and the two-column overall-market target table `hotel_monthly` in memory.

[Notebook 02](../notebooks/02_model_development.ipynb) rebuilds the six target series from the same local workbooks and saves them to [monthly_targets.csv](processed/monthly_targets.csv). The CSV has 279 rows, with one row per region and month and columns for occupancy and ADR.

[Notebook 03](../notebooks/03_backtesting_and_model_selection.ipynb) reads the processed CSV directly. Its unique key is `region, month`, with region IDs `overall`, `strip`, and `downtown`. At each historical cutoff the notebook slices each region’s series through that month, then applies the training window. The source observations include the COVID period. Historical values reflect retrospective revisions present in the archived workbooks.

The model selections, accuracy figures and final exports are indexed in the [forecast report](../docs/forecast_results.md).
