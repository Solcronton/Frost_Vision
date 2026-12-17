# Image data experiment

Run `python -m unittest image_data_scientist.test_run` and `python image_data_scientist/run.py`. The latter reads the weather observations and `data/satellite_features.csv` and saves `data/satellite_benchmark.json`.

We give a second model RGB, brightness, coverage and texture features from open NASA imagery captured on the UTC calendar date **two days before** the forecast. This avoids same-day imagery, which may be captured or published after the forecast. Historical files cannot confirm when data would have been delivered operationally. Missing sensors stay missing. Both models train and test on the same available-image cases using the same settings; only their input columns differ. The 2024 window is counted for coverage and not used to tune this comparison.

Training: Jan–Feb 2021–23. Test: Jan–Feb 2025. MAE is the average miss in metres; Brier is probability error for the event visibility below 200 m. Lower is better for both. The result applies only to these retrospective stations and dates. Image features are not fog masks. The main replay remains the original station model, with this comparison shown separately.
