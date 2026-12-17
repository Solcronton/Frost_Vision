"""Verify the exported replays and GRU benchmark against NOAA hourly observations."""
import csv
import json
import unittest
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def ts(value):
    return datetime.fromisoformat(value).astimezone(timezone.utc)

class TestForecastExports(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with (ROOT / "data/hourly.csv").open(newline="", encoding="utf-8") as file:
            cls.obs = {(r["station"], ts(r["time_utc"])): float(r["vis_m"]) for r in csv.DictReader(file)}
        cls.science = json.loads((ROOT/"data/science.json").read_text(encoding="utf-8"))
        cls.deep = json.loads((ROOT/"data/deep.json").read_text(encoding="utf-8"))

    def test_correct_observations_and_time(self):
        for r in self.science["replays"]:
            station, issue = r["station"], ts(r["issue_utc"])
            self.assertEqual(r["last_m"], self.obs[station, issue])
            self.assertEqual({f["horizon_h"] for f in r["forecasts"]}, {1, 3, 6})
            for f in r["forecasts"]:
                target = ts(f["valid_utc"])
                self.assertEqual(target, issue + timedelta(hours=f["horizon_h"]))
                self.assertEqual(self.obs[station, target], f["actual_m"])
                self.assertEqual(r["last_m"], f["persistence_m"])
                self.assertLessEqual(f["lower_m"], f["upper_m"])
                self.assertTrue(0 <= f["probability"] <= 1)
                self.assertEqual(target.year, 2025)
                self.assertIn(target.month, (1, 2))

    def test_gru_observations_baseline_and_counts(self):
        seen = set()
        tally = Counter()
        for f in self.deep["forecasts"]:
            s, h, t = f["station"], f["horizon"], ts(f["issue_utc"])
            self.assertNotIn((s, h, t), seen)
            seen.add((s, h, t))
            tally[s, h] += 1
            self.assertEqual(self.obs[s,t], f["persistence_m"])
            self.assertEqual(self.obs[s,t+timedelta(hours=h)], f["actual_m"])
            self.assertTrue(0 <= f["prob_below_200"] <= 1)
        self.assertEqual(tally, {(m["station"], m["horizon"]): m["n"] for m in self.deep["metrics"]})

if __name__ == "__main__":
    unittest.main()
