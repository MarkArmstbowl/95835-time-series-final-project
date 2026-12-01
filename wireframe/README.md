# Wireframes and design references

The [original Figma prototype](https://pleat-star-72791443.figma.site/) uses sample figures to illustrate the workflow for a hotel revenue manager. The user selects a market and month, reviews the outlook and accuracy, and explores a pricing scenario or a forecast question.

The [Part 3 Outlook study](part3_outlook.html) explores a chart that joins recent observations to the 12-month forecast. Its historical chart labels are shifted forward by two years. The underlying observed period is January 2024 through September 2026, followed by the October 2026 through September 2027 forecast. Its charts load Chart.js from a CDN.

The [web application](../app/README.md) adapts the continuous history and forecast chart and the historical cutoff comparison using dated CSV rows. The forecast calendar retains a separate month detail view. The [forecast report](../docs/forecast_results.md) explains which model supplies each figure.
