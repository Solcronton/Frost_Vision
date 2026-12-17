# Deep Learning Engineer

**What's my part?** I take the last six hours of airport weather and estimate two things: visibility in metres and the chance that visibility falls below 200 m. I train a small gated recurrent unit (GRU) for each horizon: one, three and six hours. A gate lets the model keep or forget parts of the previous hourly reading. For example, two stations can both report 500 m now; a steady drop from 2,000 m is different from a steady climb from 100 m. The GRU can learn to use that order instead of knowing only the latest value.

## Input and output

- **Input:** Data Scientist's `data/hourly.csv`. The input sequence ends at issue time. It has temperature, dew point, wind, pressure, log visibility, local time-of-day and a station indicator. Missing input values are replaced with the training mean after scaling (zero in scaled space), with separate missing-value markers. An observed issue and exact target hour are required; there is no filled-in target.
- **Output:** `data/deep.json`, with a row per station/horizon for metrics and a row per evaluated issue and horizon. The dashboard can match a forecast on station, issue time and horizon. UTC times end in Z. The metres forecast and the probability are separate model outputs.
- **Training:** Through 2023; 2024 selects the best epoch by validation loss. Jan–Feb 2025 is kept for testing. Training examples never use labels after 2023; validation and test issues and labels stay within their respective periods. Historical context before a split boundary is allowed if known at issue time. No test labels influence scaling, fitting or model selection.
- **Baseline:** Repeat the last observed visibility. Its probability is 100% if current visibility is below 200 m, otherwise 0%. Lower MAE, RMSE and Brier score are better. Compare the GRU only with models evaluated on the same observations.

## Reproduce from the project root

First generate the input CSV using the Data Scientist module. Requires Python with NumPy and pandas, no GPU or API key.

```powershell
$env:OPENBLAS_NUM_THREADS = "1"
python -m unittest deep_learning.test_gru
python deep_learning/train.py
```

`train.py` implements a 16-unit GRU and backpropagation in NumPy. It uses Adam, deterministic initialization, and an early-stop check. The losses are squared error on scaled log metres and binary cross-entropy for the threshold. The unit tests compare hand-derived gradients to numerical gradients and check the strict threshold. The output includes predicted visibility and uncalibrated probability, not a guaranteed confidence level. The training minimizes error in log space, so its metres MAE may not improve over a baseline. This is historical station-level replay, not confirmed fog, a road-level prediction, or a recommendation for current travel.

## Verified result

The GRU produced 8,349 held-out forecasts across six station/horizon groups. Run `python deep_learning/check_integration.py` to check that the station/horizon test counts and persistence scores agree with the tabular report, and that all 354 forecasts shown in its replay export join on the same issue and have the same observations.

The GRU had a lower Brier score than both the tabular model and persistence in all six groups. For visibility in metres, the GRU beat persistence in five groups but beat the tabular model only in Patna at +1 hour and +3 hours. For example, at Delhi +3 hours, the average absolute error was 662 m for the GRU, 442 m for the tabular model and 517 m for persistence. Lower is better. These results are for the held-out Jan–Feb 2025 observations, not a claim about other winters or locations.
