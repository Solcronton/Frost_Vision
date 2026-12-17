# Data Scientist
This module asks one concrete question: given the most recent airport reading and weather history, how far ahead can we predict the station's visibility better than copying its latest reading?

## Input and output
- Input: public [NOAA Global Hourly](https://www.ncei.noaa.gov/products/land-based-station/integrated-surface-database) CSVs, 2020–2025, Patna (42492099999) and Indira Gandhi International Airport, Delhi (42181099999). Files are retrieved from NOAA's public AWS archive. The archive is historical; this is not a live forecast.
- Prepared input: `data/hourly.csv`, including UTC hour, station ID, visibility in metres, temperature/dew point in Celsius, wind in m/s, and sea-level pressure in hPa. Keep station IDs as strings.
- Result: `data/science.json`, with held-out metrics and chronological replays at +1h, +3h and +6h. Replay favors an early low-visibility case per UTC day to make the dashboard educational. Metrics use all eligible held-out cases, not the replay subset.

## Reproduce
From the project root, after installing `data_scientist/requirements.txt`:

    python data_scientist/run.py

This uses the included hourly data if present. Add `--refresh` to rebuild from raw NOAA CSVs, downloading any missing source files. Internet is required when the raw cache is absent. Raw CSVs are not needed for the dashboard. Only include processed data in the distributable; the raw cache is large.

## Leakage and comparison
The latest valid reading in each right-closed UTC hour is retained; simultaneous valid readings use the lowest visibility. Missing codes and questionable QC flags are filtered; QC code 9, indicating passed gross-limits checks where defined, is retained only for nonmissing values. Missing previous readings can remain blank, but a forecast and its evaluation require a valid issue reading and a valid reading in the exact target hour; the target is never interpolated. Features include current weather, lagged visibility, trailing visibility mean, temperature minus dew point, and cyclic time. The split requires the issue and the target to belong to the same block: 2020–23 training, 2024 validation, January–February 2025 test. No test cases were used to fit models or calibrate uncertainty.

Persistence copies the last observed visibility forward. Its low-visibility probability is the binary last-reading status. The tabular model uses histogram gradient boosting for visibility (on a log scale) and separate classification for the event **visibility below 200 m**. The classifier's score is calibrated on 2024 only. Symmetric 90% nominal residual bands use held-out validation residuals; inspect actual 2025 coverage and width. These bands are not guarantees, and they may be wide because weather and reporting patterns vary.

MAE and RMSE use metres (lower is better). R² can be negative. Brier score measures probability error (lower is better); average precision is the reported PR summary, and F1 uses a 0.5 probability threshold. The cutoff is a low-visibility proxy and does not prove fog caused the reading. Two fixed stations do not establish road or route coverage. No travel safety decisions should rely on this demo.

AI assistance: OpenAI assisted with code and documentation. Review, verify, and credit this contribution in any submission.

### Explainability
The 1-hour model's top five validation permutation scores show how much MAE rose after one input was shuffled on a fixed sample of up to 2,500 validation hours. This measures dependence on inputs in those validation cases, not causation or the reason for an individual forecast. Correlated inputs can dilute each other's scores. The issue-time weather shown in a replay is context, not a feature contribution.
