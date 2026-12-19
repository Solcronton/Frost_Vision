# Member 4 — Forecast Experience (review handoff)

Branch: \`feat/akash-forecast-experience\`  
Owner: \`tripathiiakash\`  
Scope: HTML/CSS/JavaScript experience, not model retraining, raw observations, or AWS deployment.

## Purpose
Make the existing historical winter-visibility dashboard understandable within a three-minute demo. A user selects one archived issue time, compares the +1/+3/+6-hour tabular forecasts, then chooses to reveal the historical station observation. A matching GRU forecast is displayed when the independent forecast export has the same station, issue timestamp, horizon and observed target.

## Changes
- \`site/experience-core.js\`: small pure testable matching and ranking library.
- \`site/experience.js\`: interactive historical replay, a featured Delhi 2025-01-08 case, horizon buttons, simulated visibility scene, model/error display and recorded-outcome reveal.
- \`site/index.html\`: renders the experience **before** the original charts/metrics, while retaining all existing content.
- \`site/style.css\`: responsive styling for new elements.
- \`full_stack_applied_ai/test_experience.cjs\`: synthetic tests and optional real-data checks.

## Research and safety boundaries
- No live weather, traffic or road-safety claim. This is **historical airport visibility**, with <200 m low visibility used as the outcome.
- The illustrative scene is expressly *not* a physical visibility simulator or geospatial map.
- When a GRU case has no matching observed target, its individual prediction is **not displayed**.
- Actual observations are hidden within the interactive panel until the user presses Reveal. The existing research table remains visible further down the dashboard.
- Single-case winners are expressly not presented as overall model superiority.
- All existing raw observations, satellite imagery, trained models and evaluation metrics remain unchanged.

## How to test (from repository root)
1. \`node --check site/app.js\`
2. \`node --check site/experience-core.js\`
3. \`node --check site/experience.js\`
4. \`node full_stack_applied_ai/test_dashboard.cjs --real\`
5. \`node full_stack_applied_ai/test_experience.cjs --real\`
6. \`python -m http.server 8000 --directory site\`; open \`http://localhost:8000\`.

**Manual browser checks:**
- Select Delhi/Patna and different historical issue times. Verify both existing dashboard and new panel update.
- Click **Explore Delhi's January 8 fog case**; verify it selects Delhi and the January 8, 2025 5:30 AM IST archived issue.
- Switch +1/+3/+6 horizon. Verify the scene and risk values update, and the recorded outcome hides until the next reveal.
- Click Reveal; inspect matched tabular/GRU/baseline absolute errors.
- Check desktop and mobile widths. Existing satellite selectors and image browser must still work.
- Check browser console and **Network** for missing site assets.
- Run optional Playwright tests if Chromium is available.

## Integration/merge notes
- Keep \`dashboard-data.js\` generated from the repository's official packaging step; the new UI reads it but does not rewrite it.
- No npm install, new frontend framework, backend, AWS credentials or external API is required.
- The project lead should review on GitHub and merge into \`main\` only after tests and visual acceptance.
- This branch intentionally does not change the official demo script or the ML team's files.

## Review checklist
- [ ] Node checks pass
- [ ] New synthetic + real export tests pass
- [ ] Existing dashboard tests pass
- [ ] Browser (desktop and mobile) verified
- [ ] Featured scenario exists in exported files
- [ ] Existing satellite gallery still functions
- [ ] AWS deployment owner confirms published site and path behavior
- [ ] Project lead approves and merges
