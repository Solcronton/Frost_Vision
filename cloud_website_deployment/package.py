"""Validate model exports, build browser payload and create ZIPs."""
import argparse
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

PROJECT = Path(__file__).resolve().parents[1]
SITE = PROJECT / "site"

def load_payload(project=PROJECT):
    science, deep = (json.loads((project / "data" / f"{name}.json").read_text(encoding="utf-8")) for name in ("science", "deep"))
    stations = {station["id"] for station in science["stations"]}
    assert len(stations) >= 1 and science["threshold_m"] == 200
    assert science["metrics"] and deep["metrics"] and science["replays"]
    assert {r["station"] for r in science["replays"]} == stations
    for r in science["replays"]:
        assert r["forecasts"]
        for f in r["forecasts"]:
            assert f["horizon_h"] in (1, 3, 6)
            assert 0 <= f["probability"] <= 1
            assert f["actual_m"] >= 0 and f["persistence_m"] == r["last_m"]
    return {"science":science, "deep":deep}

def write_browser_payload(payload):
    body = json.dumps(payload, ensure_ascii=True, allow_nan=False, separators=(",", ":"))
    (SITE / "dashboard-data.js").write_text("window.FROSTVISION = " + body + ";\n", encoding="utf-8")

def candidates(base):
    for file in sorted(base.rglob("*")):
        parts = file.relative_to(base).parts
        if not file.is_file() or file.is_symlink() or any(p in {"__pycache__", ".pytest_cache", "node_modules", "raw", "dist"} or (p.startswith(".") and p != ".gitignore") for p in parts):
            continue
        if file.suffix.lower() not in {".zip", ".pyc", ".pyo", ".log"}:
            yield file

def pack(out):
    out.mkdir(parents=True, exist_ok=True)
    for base, prefix, label in ((PROJECT, Path("FrostVision"), "FrostVision_Antigravity.zip"),
                                (SITE, Path(), "FrostVision_site.zip")):
        with ZipFile(out / label, "w", ZIP_DEFLATED) as archive:
            for file in candidates(base):
                archive.write(file, (prefix / file.relative_to(base)).as_posix())
        with ZipFile(out / label) as archive:
            assert archive.testzip() is None
            name = "FrostVision/site/index.html" if prefix.parts else "index.html"
            assert name in archive.namelist()
        print(out / label)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=PROJECT/"dist")
    parser.add_argument("--assets-only", action="store_true")
    args = parser.parse_args()
    payload = load_payload()
    write_browser_payload(payload)
    if not args.assets_only:
        from write_results import generate
        generate(payload, PROJECT/"docs/RESULTS.md")
        pack(args.out.resolve())
