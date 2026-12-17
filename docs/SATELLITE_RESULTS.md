# FrostVision: does using satellite imagery help?

Used **2,619** usable images from **5** feeds. The collection attempted **2,694** tiles. Images date from December 30, 2020 through February 28, 2025, limited to the defined winter windows. A tile covers a region around Delhi or Patna, not a street.

| Feed | Usable tiles | Attempted |
|---|---:|---:|
| Aqua MODIS | 582 | 612 |
| NOAA-20 VIIRS | 606 | 612 |
| NOAA-21 VIIRS | 242 | 246 |
| Suomi NPP VIIRS | 608 | 612 |
| Terra MODIS | 581 | 612 |

On the **same 8,349** January–February 2025 station-and-horizon test rows, adding older imagery improved average visibility error in **0/6** groups and low-visibility probability error in **3/6**. These are descriptive comparisons, not statistical-significance claims.
Case-weighted average MAE across the six groups: **423.5 m** station-only, **438.7 m** with images. Case-weighted Brier: **0.0243** station-only, **0.0265** with images.

| Station | Ahead | Matched rows | Below 200m | MAE only | MAE + images | Brier only | Brier + images |
|---|---:|---:|---:|---:|---:|---:|---:|
| Patna | 1h | 1,394 | 25 | 290.3 m | 296.5 m | 0.0089 | 0.0082 |
| Delhi | 1h | 1,399 | 91 | 295.1 m | 296.4 m | 0.0225 | 0.0220 |
| Patna | 3h | 1,389 | 25 | 386.0 m | 397.1 m | 0.0140 | 0.0131 |
| Delhi | 3h | 1,393 | 91 | 456.8 m | 462.6 m | 0.0395 | 0.0420 |
| Patna | 6h | 1,385 | 25 | 498.6 m | 525.3 m | 0.0151 | 0.0157 |
| Delhi | 6h | 1,389 | 91 | 616.0 m | 656.3 m | 0.0457 | 0.0580 |

MAE measures the average miss in metres. Brier score measures probability accuracy for visibility below 200 m. Lower is better. The image experiment uses NASA images dated two UTC days before the forecast, never the same-day gallery view. The original station-only replay remains unchanged. This is a historical experiment, not a live fog detector or a safety recommendation.
