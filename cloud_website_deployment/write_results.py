"""Build the project-results note from the actual exported metrics."""
from pathlib import Path
from package import load_payload

def generate(payload, target):
    science, deep = payload["science"], payload["deep"]
    names = {s["id"]:s["name"] for s in science["stations"]}
    deep_lookup = {(r["station"],r["horizon"]):r for r in deep["metrics"]}
    tabular = science["metrics"]
    aligned = all(
        (d:=deep_lookup.get((r["station"],r["horizon_h"])))
        and r["n"]==d["n"] and abs(r["persistence_mae"]-d["persistence_mae"]) < .001
        for r in tabular
    )
    sample = next(r for r in science["replays"] if names[r["station"]]=="Delhi" and r["issue_utc"].startswith("2025-01-01T00:00"))
    f = next(x for x in sample["forecasts"] if x["horizon_h"]==1)
    case = (
        "## The output you can show someone\n\n"
        "**Delhi airport, Jan 1, 2025, 5:30 a.m. IST → one hour later**\n\n"
        f"- Last reported visibility: **{sample['last_m']:g} m**.\n"
        f"- Model forecast: **{f['predicted_m']:g} m**. The no-change baseline said **{f['persistence_m']:g} m**.\n"
        f"- Actual report: **{f['actual_m']:g} m**. The model missed by **{abs(f['predicted_m']-f['actual_m']):g} m**; the baseline missed by **{abs(f['persistence_m']-f['actual_m']):g} m**.\n"
        f"- The model estimated a **{100*f['probability']:.1f}%** chance of under {science['threshold_m']} m, but it didn't happen. Being closer in metres does not mean it got the risk call right.\n"
    )
    unit = lambda v:f"{v:,.0f}"
    wins = sum(r["model_mae"]<r["persistence_mae"] for r in tabular)
    d_wins = sum(r["mae"]<r["persistence_mae"] for r in deep["metrics"])
    parts = ["# FrostVision: what we actually measured\n\n",case,"\n## Held-out test: January–February 2025\n\n",
        f"The tabular model had lower average visibility error than the no-change baseline in **{wins} of {len(tabular)}** station/horizon groups. The GRU had lower error than its own baseline in **{d_wins} of {len(deep['metrics'])}**. MAE is the mean absolute error, in metres; smaller is better. ",
        ("Case counts and baseline MAEs match between the two exports for every station and horizon. " if aligned else "The experiments' test sets differ; compare each model against its own baseline. "),
        "The model did not see these outcomes during training.\n\n",
        "| Airport | Ahead | Test rows | Below 200 m | Tabular MAE | No-change MAE | GRU MAE | GRU no-change MAE |\n|---|---:|---:|---:|---:|---:|---:|---:|\n"]
    for r in tabular:
        d = deep_lookup[r["station"],r["horizon_h"]]
        parts.append(f"| {names[r['station']]} | {r['horizon_h']} h | {r['n']:,} | {r.get('positive_n', '–')} | {unit(r['model_mae'])} | {unit(r['persistence_mae'])} | {unit(d['mae'])} | {unit(d['persistence_mae'])} |\n")
    if aligned:
        brier_wins = sum(deep_lookup[r["station"], r["horizon_h"]]["brier"] < r["brier"] for r in tabular)
        parts.append(f"\nThe GRU had a lower Brier score than the tabular model in {brier_wins} of {len(tabular)} groups. Brier score measures how close the predicted probabilities are to the observed yes/no outcomes; lower is better. That does not mean the GRU predicted visibility in metres better.\n")
    parts.append("\nThe 200 m cutoff labels low visibility, not confirmed fog. Low-visibility examples were rare. Patna's 3 h and 6 h tabular F1 was zero at the tested 50% risk cutoff, so the model is not reliable as an alert. The dashboard shows measured interval coverage for the tabular model and does not claim those ranges are guarantees. Replays show selected individual days; the benchmark uses all eligible test rows, not just the examples shown in the app.\n")
    target.write_text("".join(parts),encoding="utf-8")

if __name__ == "__main__":
    generate(load_payload(), Path(__file__).resolve().parents[1]/"docs/RESULTS.md")
