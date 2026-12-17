# Full Stack & Applied AI Engineer

Open `site/index.html` in Brave or another browser. No server, npm install, internet or sign-in is needed once `dashboard-data.js` is beside the page. Select a station, replay issue time and horizon. Compare the last reading, prediction, actual result and simple no-change baseline. The forecast chart/table compares archived targets, not travel advice. Probability below the visibility threshold is not a diagnosis of fog.

The Python export must assign `window.FROSTVISION={science,deep}`; `deep` is optional. The UI renders the export offline and never invents results or fetches live forecasts. For this export, counts and baselines match across the two experiments; the integration test also checks every displayed case against the GRU output. The “what the forecast had to work with” section shows issue-time inputs and validation-only feature importance, not causal explanations. Timestamps are shown in India Standard Time. Unknown numbers are shown as —.

Syntax check: `node --check site/app.js`. Visual check: open dashboard, change both station and horizon, and verify all four cards and the table update. Temporarily opening a copy without the export should instead show a clear unavailable state.

Run the interaction tests from the project root: `node full_stack_applied_ai/test_dashboard.cjs --real`. The test checks fixtures and renders the archived NOAA export into a small simulated DOM.
