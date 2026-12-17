# FrostVision
**Can an airport weather reading tell us what visibility will be like a few hours later?**

FrostVision answers that question by replaying real historical airport observations for **Patna** and **Delhi**. It predicts visibility 1, 3 and 6 hours after the chosen starting time, estimates the chance of visibility below 200 metres, then shows what the station actually reported. It checks itself against a simple guess: **whatever visibility is now will stay the same**.

**You get:** a dashboard you can open offline, both Python models, and reproducible test results. This is not live weather, does not forecast your street or route, and is not travel or aviation safety advice. Low visibility is a proxy, not a confirmed observation of fog.

## Open it on Windows
1. Download **FrostVision_Antigravity.zip** to Downloads. Right-click → **Extract All**.
2. In **Antigravity**, choose **File → Open Folder**, then select the extracted **FrostVision** folder containing this README.
3. To see the result, open `site/index.html` in Brave or Edge (double-click in File Explorer). The prebuilt dashboard needs no Python, internet, account or AWS credentials.
4. Choose an airport and historical replay. Compare **model**, **no-change baseline**, and **actual** in the same row. Read [one example in plain English](docs/RESULTS.md) and the [short presentation script](docs/DEMO_SCRIPT.md).

If your browser blocks local files, open PowerShell in this folder and run `py -m http.server 8000 --bind 127.0.0.1 --directory site`, then open `http://127.0.0.1:8000` in Brave. Press **Ctrl+C** to stop it.

## The four departments

| Department | Responsibility |
|---|---|
| [Cloud & Website Deployment Engineer](cloud_website_deployment/README.md) | Package the website, verify the public AWS S3 source, and document Amplify hosting. |
| [Data Scientist](data_scientist/README.md) | Clean NOAA data, build the tabular model, test it against the no-change baseline, and export probabilities and intervals. |
| [Deep Learning Engineer](deep_learning/README.md) | Train a small GRU on several hours of observations and evaluate it on unseen winter data. |
| [Full Stack & Applied AI Engineer](full_stack_applied_ai/README.md) | Turn the model output into an understandable dashboard with plain JavaScript. |

## Rebuild the results
Run from the project root in PowerShell. Use Python 3.12 for the tested environment.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe data_scientist\run.py
.\.venv\Scripts\python.exe deep_learning\train.py
.\.venv\Scripts\python.exe cloud_website_deployment\package.py
```

The full ZIP includes the cleaned observations so you don't need to download the raw CSVs to retrain. For a cold start from the source, run the data scientist command with `--refresh` (internet required if the raw files aren't cached). The package step regenerates the dashboard payload and both ZIPs inside `dist/`. On Linux or macOS, use `.venv/bin/python` and forward slashes.

## What was actually built and what remains

- Built: historical NOAA ingestion, forecasting and no-change baseline, sequence-model benchmark, and local offline dashboard.
- Not built: live feeds, street-level fog maps, route safety advice, or a production AWS site.
- [AWS deployment instructions](cloud_website_deployment/README.md) are ready. Review your billing plan before publishing. The team must record the actual AWS use in its demo and submit only if eligible.
- [AI tools and sources](docs/CREDITS.md). Before representing this as a team entry, review and understand the code and verify the organizer's current rules.

## Satellite image data
The dashboard has an offline NASA Worldview gallery and a separate station-versus-satellite forecasting experiment. All 2,619 usable original images are included; no image-data pack is needed. The image experiment uses only older daily images; switching the gallery does not retrain or change the main replay. See [image data and reproduction](docs/SATELLITE_IMAGES.md).

See [measured satellite results](docs/SATELLITE_RESULTS.md).
