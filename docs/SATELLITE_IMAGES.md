# Satellite imagery and the forecasting experiment

## What is included

FrostVision uses public [NASA Worldview / Global Imagery Browse Services](https://worldview.earthdata.nasa.gov/) true-color corrected reflectance from five satellite/instrument feeds: Terra MODIS, Aqua MODIS, NOAA-20 VIIRS, Suomi NPP VIIRS, and NOAA-21 VIIRS where offered in the study period (2024–25). The collector checks every calendar day in the selected Delhi and Patna winter windows from December 30 of the preceding year through the end of February, for 2021–25. This is a bounded study of two stations and five open feeds, not all satellite data on the internet. NOAA-21 was not queried for earlier winters in this study.

Each candidate is logged in `data/satellite_manifest.csv` with the exact source URL and status. `data/satellite_features.csv` retains all usable tiles found in that search. The archive can contain overlapping looks and coverage gaps, so tile counts are not counts of independent storms. The offline dashboard includes every usable JPEG for the full study period and draws the NOAA airport station ring as a separate web overlay. It does not alter the original JPEG. Use the year, date, station and satellite filters to browse the complete set. Open the NASA Worldview link for the original daily layer and attribution.

## Which pixels go into the model?

We sample a window near the airport marker inside the Web Mercator tile. We discard tiles with less than 85% non-black pixels in that window; swath gaps and other imagery problems can still remain. For accepted images, we summarize RGB, lightness variation, bright-pixel share and texture. These are coarse graphical features, not measured fog or a satellite cloud classification.

For a forecast issued on Jan 10 UTC, the experimental model can use images dated Jan 8 UTC. It does not see Jan 9–10 images. The rule avoids same-day leakage, but archived daily imagery does not establish operational delivery times. Cases without an eligible image are excluded from **both** models in this comparison. The main replay remains the original station model and is not changed by gallery selections.

See [the image data scientist role](../image_data_scientist/README.md) for the matched station-only versus station-plus-satellite comparison. A lower score on one retrospective metric does not guarantee better forecasts on new days.

## Reproduce the image update

The delivered package already includes the extracted features, holdout metrics and browser assets. To repeat the NASA imagery portion, install Pillow and the project requirements, then run:

```
python full_stack_applied_ai/collect_satellite.py
python -m unittest image_data_scientist.test_run
python image_data_scientist/run.py
python full_stack_applied_ai/export_satellite_gallery.py
python image_data_scientist/write_report.py
python cloud_website_deployment/package.py
```

The collector uses read-only requests to NASA GIBS, caches validated JPEGs under `data/raw/satellite`, and writes a manifest of failures or gaps. An internet connection is required to regenerate that cache, not to run the dashboard. Retrying later may recover temporary source errors. Do not describe the daylight image as ground truth or the forecast as live travel advice.
