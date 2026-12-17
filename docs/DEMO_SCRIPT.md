# FrostVision presentation script (about two minutes)

**0:00–0:20 | The problem**  
“Imagine seeing only 50 metres at an airport early in the morning. Will visibility still be that low an hour later? FrostVision replays real weather observations from Delhi and Patna and checks whether a model answers that question better than just repeating the last reading.”

**0:20–0:50 | Show a real replay**  
Open Delhi → January 1, 2025, 5:30 a.m. IST → +1 hour.  
“The last reading was 50 metres. The model predicted about 84. The actual reading was 300. The model got closer than the no-change baseline of 50, but was still off by 216 metres. It also gave a high chance of below 200 metres, which didn’t happen. That’s why we show errors, not just predictions.”

**0:50–1:20 | What we tested**  
“Python learns from past visibility and weather: temperature, dew point, wind and pressure. We trained on older data, used 2024 for validation, and held back January and February 2025 for the final test. The no-change baseline is the last reading. The tabular model beat it on average visibility error in all six airport-and-horizon comparisons. A separate GRU tests whether a sequence of weather readings helps. The dashboard shows its own results as well.”

**1:20–1:45 | Where AWS fits**  
Show the public NOAA source check with the unsigned AWS CLI, and the real dashboard in a browser. **If your team deployed to Amplify**, also show the Amplify app and its HTTPS URL. Don't say it is hosted on AWS unless the URL actually works.

**1:45–2:00 | What it doesn’t solve**  
“This is historical, not live. Airport data can’t tell us whether one particular road is safe. The model can also miss low-visibility conditions. The value is seeing where the forecast helped and where it got it wrong.”

For submission, follow the organizer’s current rules, review the AI-tool disclosure, and use a public/unlisted YouTube video under three minutes. Nothing is uploaded by this package.
