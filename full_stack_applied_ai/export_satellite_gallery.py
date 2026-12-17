"""Copy all validated imagery into the offline dashboard and serialize its benchmark."""
import csv
import json
from pathlib import Path
import shutil
from urllib.parse import urlencode

from collect_satellite import LAYER, ROOT, RAW, STATIONS

def main():
    site=ROOT/'site'
    dest=site/'imagery/archive'
    dest.mkdir(parents=True,exist_ok=True)
    with (ROOT/'data/satellite_features.csv').open(newline='',encoding='utf-8') as f:
        rows=list(csv.DictReader(f))
    entries=[]
    for r in rows:
        day,station,sensor=r['date_utc'],r['station'],r['sensor']
        src=RAW/r['filename']
        shutil.copyfile(src,dest/src.name)
        name,lat,lon=STATIONS[station]
        view="https://worldview.earthdata.nasa.gov/?"+urlencode(dict(l=LAYER[sensor],t=day,v=f'{lon-1},{lat-1},{lon+1},{lat+1}'))
        entries.append(dict(station=station,name=name,sensor=sensor,date_utc=day,path=f'imagery/archive/{src.name}',
               tile_url=r['url'],worldview_url=view,marker_x=float(r['marker_x']),marker_y=float(r['marker_y'])))
    stats=json.loads((ROOT/'data/satellite_benchmark.json').read_text(encoding='utf-8'))
    stats['image_count']=len(rows)
    stats['gallery_count']=len(entries)
    (site/'imagery-data.js').write_text(
        'window.FROST_IMAGES = '+json.dumps(entries,separators=(',',':'))+';\n'+
        'window.FROST_IMAGE_BENCHMARK = '+json.dumps(stats,separators=(',',':'))+';\n',encoding='utf-8')
    print(f'{len(entries)} offline gallery images, {len(rows)} usable images overall')

if __name__=='__main__':main()
