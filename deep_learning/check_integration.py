"""Verify GRU metrics and replay keys against the Data Scientist exports."""
import json
from math import isclose
from pathlib import Path


def main():
    path = Path("data")
    science = json.loads((path / "science.json").read_text(encoding="utf-8"))
    deep = json.loads((path / "deep.json").read_text(encoding="utf-8"))
    groups = {(r["station"], r["horizon"]): r for r in deep["metrics"]}
    for row in science["metrics"]:
        other = groups[row["station"], row["horizon_h"]]
        assert row["n"] == other["n"], (row, other)
        assert isclose(row["persistence_mae"], other["persistence_mae"], abs_tol=1e-5)
        assert isclose(row["persistence_brier"], other["persistence_brier"], abs_tol=1e-5)
    forecasts = {(r["station"], r["issue_utc"], r["horizon"]): r for r in deep["forecasts"]}
    assert len(forecasts) == len(deep["forecasts"])
    count = 0
    for replay in science["replays"]:
        for f in replay["forecasts"]:
            row = forecasts[replay["station"], replay["issue_utc"], f["horizon_h"]]
            assert row["actual_m"] == f["actual_m"]
            assert row["persistence_m"] == f["persistence_m"]
            assert 0 <= row["prob_below_200"] <= 1
            count += 1
    print(f"Matched {len(groups)} metric groups and {count} displayed replay forecasts.")


if __name__ == "__main__":
    main()
