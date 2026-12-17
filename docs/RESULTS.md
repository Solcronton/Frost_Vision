# FrostVision: what we actually measured

## The output you can show someone

**Delhi airport, Jan 1, 2025, 5:30 a.m. IST → one hour later**

- Last reported visibility: **50 m**.
- Model forecast: **83.8 m**. The no-change baseline said **50 m**.
- Actual report: **300 m**. The model missed by **216.2 m**; the baseline missed by **250 m**.
- The model estimated a **91.0%** chance of under 200 m, but it didn't happen. Being closer in metres does not mean it got the risk call right.

## Held-out test: January–February 2025

The tabular model had lower average visibility error than the no-change baseline in **6 of 6** station/horizon groups. The GRU had lower error than its own baseline in **5 of 6**. MAE is the mean absolute error, in metres; smaller is better. Case counts and baseline MAEs match between the two exports for every station and horizon. The model did not see these outcomes during training.

| Airport | Ahead | Test rows | Below 200 m | Tabular MAE | No-change MAE | GRU MAE | GRU no-change MAE |
|---|---:|---:|---:|---:|---:|---:|---:|
| Patna | 1 h | 1,394 | 25 | 504 | 567 | 396 | 567 |
| Patna | 3 h | 1,389 | 25 | 536 | 651 | 487 | 651 |
| Patna | 6 h | 1,385 | 25 | 489 | 1,130 | 605 | 1,130 |
| Delhi | 1 h | 1,399 | 91 | 274 | 482 | 474 | 482 |
| Delhi | 3 h | 1,393 | 91 | 442 | 517 | 662 | 517 |
| Delhi | 6 h | 1,389 | 91 | 623 | 867 | 723 | 867 |

The GRU had a lower Brier score than the tabular model in 6 of 6 groups. Brier score measures how close the predicted probabilities are to the observed yes/no outcomes; lower is better. That does not mean the GRU predicted visibility in metres better.

The 200 m cutoff labels low visibility, not confirmed fog. Low-visibility examples were rare. Patna's 3 h and 6 h tabular F1 was zero at the tested 50% risk cutoff, so the model is not reliable as an alert. The dashboard shows measured interval coverage for the tabular model and does not claim those ranges are guarantees. Replays show selected individual days; the benchmark uses all eligible test rows, not just the examples shown in the app.
