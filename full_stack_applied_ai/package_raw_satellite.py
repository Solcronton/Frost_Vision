"""Create size-bounded archives of only the usable JPEGs in the published manifest."""
import csv
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'dist/open_image_release'
OUT.mkdir(parents=True,exist_ok=True)
RAW=ROOT/'data/raw/satellite'
BUDGET=17_000_000
with (ROOT/'data/satellite_features.csv').open(encoding='utf-8',newline='') as f:
    records=sorted(csv.DictReader(f),key=lambda r:(r['date_utc'],r['station'],r['sensor']))
group=[]
groups=[]
size=0
for row in records:
    p=RAW/row['filename']
    s=p.stat().st_size+300
    if group and size+s>BUDGET:
        groups.append(group);group=[];size=0
    group.append((p,row));size+=s
if group:groups.append(group)
for i,group in enumerate(groups,1):
    target=OUT/f'FrostVision_Open_Images_{i:02}.zip'
    with ZipFile(target,'w',ZIP_DEFLATED) as z:
        for p,r in group:
            z.write(p,f"{r['date_utc'][:4]}/{r['sensor']}/{p.name}")
        z.write(ROOT/'docs/SATELLITE_IMAGES.md','SATELLITE_IMAGES.md')
        z.write(ROOT/'data/satellite_features.csv','satellite_features_all_parts.csv')
    with ZipFile(target) as z:
        assert z.testzip() is None
    print(target.name, len(group), target.stat().st_size)
