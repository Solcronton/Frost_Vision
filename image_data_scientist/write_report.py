"""Write a short, auditable Markdown report from the completed exports."""
import csv
import json
from collections import Counter
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
b=json.loads((ROOT/'data/satellite_benchmark.json').read_text(encoding='utf-8'))
with (ROOT/'data/satellite_manifest.csv').open(newline='',encoding='utf-8') as f:
    manifest=list(csv.DictReader(f))
ok=Counter(r['sensor'] for r in manifest if r['status']=='ok')
all_tiles=Counter(r['sensor'] for r in manifest)
station_names={'42181099999':'Delhi','42492099999':'Patna'}
sensor_names=dict(terra='Terra MODIS',aqua='Aqua MODIS',noaa20='NOAA-20 VIIRS',snpp='Suomi NPP VIIRS',noaa21='NOAA-21 VIIRS')
m=b['metrics']
wins_mae=sum(x['fusion_mae']<x['station_mae'] for x in m)
wins_brier=sum(x['fusion_brier']<x['station_brier'] for x in m)
n=sum(x['n'] for x in m)
def weighted(key):
    return sum(x[key]*x['n'] for x in m)/n
lines=[
'# FrostVision: does using satellite imagery help?',
'',
f'Used **{sum(ok.values()):,}** usable images from **{len(ok)}** feeds. The collection attempted **{len(manifest):,}** tiles. Images date from December 30, 2020 through February 28, 2025, limited to the defined winter windows. A tile covers a region around Delhi or Patna, not a street.',
'',
'| Feed | Usable tiles | Attempted |',
'|---|---:|---:|',
*[f'| {sensor_names[s]} | {ok[s]:,} | {all_tiles[s]:,} |' for s in sorted(all_tiles)],
'',
f'On the **same {n:,}** January–February 2025 station-and-horizon test rows, adding older imagery improved average visibility error in **{wins_mae}/{len(m)}** groups and low-visibility probability error in **{wins_brier}/{len(m)}**. These are descriptive comparisons, not statistical-significance claims.',
f'Case-weighted average MAE across the six groups: **{weighted("station_mae"):.1f} m** station-only, **{weighted("fusion_mae"):.1f} m** with images. Case-weighted Brier: **{weighted("station_brier"):.4f}** station-only, **{weighted("fusion_brier"):.4f}** with images.',
'',
'| Station | Ahead | Matched rows | Below 200m | MAE only | MAE + images | Brier only | Brier + images |',
'|---|---:|---:|---:|---:|---:|---:|---:|',
*[f'| {station_names[x["station"]]} | {x["horizon_h"]}h | {x["n"]:,} | {x["positive_n"]} | {x["station_mae"]:.1f} m | {x["fusion_mae"]:.1f} m | {x["station_brier"]:.4f} | {x["fusion_brier"]:.4f} |' for x in m],
'',
'MAE measures the average miss in metres. Brier score measures probability accuracy for visibility below 200 m. Lower is better. The image experiment uses NASA images dated two UTC days before the forecast, never the same-day gallery view. The original station-only replay remains unchanged. This is a historical experiment, not a live fog detector or a safety recommendation.',
]
(ROOT/'docs/SATELLITE_RESULTS.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
print('\n'.join(lines))
