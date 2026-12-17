"""Use AWS CLI, without credentials, to verify the public historical source."""
import csv
import shutil
import subprocess
import tempfile
from pathlib import Path

def main():
    aws = shutil.which("aws")
    if not aws:
        raise SystemExit("Install AWS CLI first: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html")
    station = "42181099999"
    source = f"s3://noaa-global-hourly-pds/2025/{station}.csv"
    with tempfile.TemporaryDirectory() as tmp:
        target = Path(tmp) / "delhi.csv"
        subprocess.run([aws, "s3", "cp", source, str(target), "--no-sign-request", "--only-show-errors"], check=True, timeout=120)
        with target.open(newline="", encoding="utf-8-sig") as f:
            rows = csv.DictReader(f)
            if not {"STATION", "DATE", "VIS"}.issubset(rows.fieldnames or []):
                raise SystemExit("Archive schema did not match.")
            first = next(rows)
            if first["STATION"] != station:
                raise SystemExit("The station ID did not match.")
            print(f"{source}\nDelhi | {first['DATE']} UTC | raw NOAA VIS: {first['VIS']}")

if __name__ == "__main__":
    main()
