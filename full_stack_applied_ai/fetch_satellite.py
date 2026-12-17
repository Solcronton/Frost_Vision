"""Fetch a small, offline pilot set of NASA Worldview / GIBS Terra MODIS images."""
import concurrent.futures
import io
import json
import math
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
LAYER = "MODIS_Terra_CorrectedReflectance_TrueColor"
Z = 8
TILE = 256
STATIONS = {
    "42181099999": ("Delhi", 28.5665, 77.103088),
    "42492099999": ("Patna", 25.591317, 85.087992),
}
DATES = ("2025-01-01", "2025-01-05", "2025-01-10", "2025-01-15", "2025-02-01", "2025-02-10")

def fetch(task):
    station, (name, lat, lon), day = task
    n = 2**Z
    xf = n*(lon+180)/360
    yf = n*(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2
    x, y = int(xf), int(yf)
    url = f"https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/{LAYER}/default/{day}/GoogleMapsCompatible_Level9/{Z}/{y}/{x}.jpg"
    with urlopen(url, timeout=18) as r:
        if r.headers.get_content_type() != "image/jpeg":
            raise ValueError(f"Not JPEG: {url}")
        payload = r.read(512 * 1024)
    with Image.open(io.BytesIO(payload)) as img:
        if img.format != "JPEG" or img.size != (TILE, TILE):
            raise ValueError(f"Unexpected image size or format: {url}")
        colors = list(img.convert("RGB").getdata())
        if sum(max(c) <= 8 for c in colors) / len(colors) > .2:
            print(f"Skipping {name} {day}: insufficient tile coverage")
            return None
    path = f"imagery/{station}_{day}.jpg"
    (ROOT/"site"/path).write_bytes(payload)
    view = "https://worldview.earthdata.nasa.gov/?" + urlencode({
        "l": LAYER, "t": day, "v":f"{lon-1},{lat-1},{lon+1},{lat+1}"
    })
    return dict(station=station,name=name,date_utc=day,path=path,tile_url=url,worldview_url=view,
                marker_x=round((xf-x)*100, 3),marker_y=round((yf-y)*100, 3))

def main():
    (ROOT/"site/imagery").mkdir(parents=True,exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        candidates = pool.map(fetch, ((st, meta, day) for st, meta in STATIONS.items() for day in DATES))
        records = [r for r in candidates if r is not None]
    if {r['station'] for r in records} != set(STATIONS):
        raise SystemExit("No validated imagery for one station.")
    (ROOT/"site/imagery-data.js").write_text("window.FROST_IMAGES = " + json.dumps(records, indent=2) + ";\n", encoding="utf-8")
    for key, (name, *_rest) in STATIONS.items():
        print(name, [r['date_utc'] for r in records if r['station']==key])

if __name__ == "__main__":
    main()
