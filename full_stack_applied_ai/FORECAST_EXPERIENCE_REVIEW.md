# Member 4 · Forecast replay review

This branch integrates the team's frozen station forecasts with the satellite archive. It changes the browser, tests and PR checks. It needs no additional runtime service, account or key. The model, observation and imagery files remain unchanged.

## Demo

Open the site from the repository or the extracted site ZIP. The default Delhi 8 January 2025 replay starts at 05:30 IST. Compare the tabular and six-hour sequence estimates, then reveal the +1h station report. Change to +6h to explore the recovery. The interval overlay shows the range of historical errors. Use the false alarm shortcut to show why even a high probability can be wrong. Explore performance and the satellite comparison separately.

## Implementation

- The UI reads window.FROSTVISION once. experience-core.js normalizes both forecast schemas. Duplicate keys, invalid target timestamps and inconsistent persistence values are excluded. A GRU match requires the same station, UTC issue, horizon, observation and baseline. Its prob_below_200 field defines the event. Missing estimates render as dashes. Zero remains a valid distance.
- app.js owns selection and reveal state. Links carry station, issue and h. A new selection masks the outcome across the table, chart, accessible labels and ranking. The files contain the observations, so reveal is an educational interaction and offers no access control.
- The chart compares three discrete targets. Markers are keyboard selectable. The offline airport drawing is illustrative. Only its haze changes with the tabular distance.
- When approaching the satellite archive, the browser loads the gallery scripts once. Its independent sensor and date filters cannot alter forecasts. UTC image dates can differ from local dates. Only the separate fusion experiment uses older images.
- The tabular and GRU benchmark rows are shown together when case counts and both persistence scores agree. Full tabular per-case estimates are only available for the curated replays. Avoid computing aggregate skill from these examples.

## Verify from the repository root

Use Node 22+, Python 3.12 and the project requirements for the ML unit tests. Playwright is a development dependency. Run these commands from a clean checkout.

    node full_stack_applied_ai/test_experience.cjs --real
    node full_stack_applied_ai/test_dashboard.cjs --real
    python -m unittest discover -s tests
    python -m unittest data_scientist.test_run deep_learning.test_gru image_data_scientist.test_run
    python deep_learning/check_integration.py
    python cloud_website_deployment/package.py
    python -m pip install playwright==1.62.0
    python -m playwright install chromium
    python -m zipfile -e dist/FrostVision_site.zip dist/check-site
    python tests/browser_smoke.py --site dist/check-site
    python tests/browser_satellite.py

Alternatively set CHROMIUM_PATH to a compatible installed Chrome executable. Set REPLAY_SCREENSHOTS to a directory to save review images. For HTTP sharing, run python -m http.server 8000 --bind 127.0.0.1 --directory site and open http://127.0.0.1:8000. Local file links are device-specific.

## Review before merge

Confirm that the latest Forecast replay check passed and inspect its screen captures. On the team's hosted URL, open a shared case signed out, test reveal and change the sensor. Record actual AWS use in the demo. The team lead owns release and merge. This contribution used OpenAI ChatGPT and Codex for implementation, verification and documentation.
