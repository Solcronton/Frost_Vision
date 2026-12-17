"""Download open NASA GIBS imagery for bounded Delhi/Patna winter study."""
import argparse
import csv
import io
import math
import random
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, timedelta
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import urlopen

import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
LAYER={
    'terra':'MODIS_Terra_CorrectedReflectance_TrueColor',
    'aqua':'MODIS_Aqua_CorrectedReflectance_TrueColor',
    'noaa20':'VIIRS_NOAA20_CorrectedReflectance_TrueColor',
    'snpp':'VIIRS_SNPP_CorrectedReflectance_TrueColor',
    'noaa21':'VIIRS_NOAA21_CorrectedReflectance_TrueColor',
}
STATIONS={'42181099999':('Delhi',28.5665,77.103088),'42492099999':('Patna',25.591317,85.087992)}
FIELDS='station date_utc sensor valid_fraction r_mean g_mean b_mean luma_sd bright_fraction texture status url filename marker_x marker_y'.split()
RAW=ROOT/'data/raw/satellite'

def download(job):
    station, sensor, day = job
    _,la,lo=STATIONS[station]
    n=256
    xf=n*(lo+180)/360
    yf=n*(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2
    x,y=int(xf),int(yf)
    leaf=f'{station}_{sensor}_{day}.jpg'
    url=f'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/{LAYER[sensor]}/default/{day}/GoogleMapsCompatible_Level9/8/{y}/{x}.jpg'
    ret=dict(station=station,date_utc=day,sensor=sensor,url=url,filename=leaf,marker_x=round((xf-x)*100,3),marker_y=round((yf-y)*100,3))
    cached=RAW/leaf
    try:
        if cached.exists():
            data=cached.read_bytes()
        else:
            with urlopen(url,timeout=9) as response:
                if response.headers.get_content_type()!='image/jpeg':
                    return dict(ret,status='not_jpeg')
                data=response.read(512*1024)
        with Image.open(io.BytesIO(data)) as im:
            if im.format!='JPEG' or im.size!=(256,256): return dict(ret,status='bad_image')
            a=np.asarray(im.convert('RGB'),dtype=np.float32)/255.
        lo_x,lo_y=max(0,round((xf-x)*256)-48),max(0,round((yf-y)*256)-48)
        hi_x,hi_y=min(256,round((xf-x)*256)+49),min(256,round((yf-y)*256)+49)
        crop=a[lo_y:hi_y,lo_x:hi_x]
        valid=crop.max(axis=2)>.032
        valid_fraction=float(valid.mean())
        if valid_fraction<.85: return dict(ret,status='coverage_gap',valid_fraction=valid_fraction)
        luma=(crop @ np.array([.2126,.7152,.0722],dtype=np.float32))
        edges_x=np.abs(np.diff(luma,axis=1))[valid[:,1:]&valid[:,:-1]]
        edges_y=np.abs(np.diff(luma,axis=0))[valid[1:,:]&valid[:-1,:]]
        rgb=crop[valid].mean(axis=0)
        if not cached.exists(): cached.write_bytes(data)
        return dict(ret,status='ok',valid_fraction=valid_fraction,r_mean=float(rgb[0]),g_mean=float(rgb[1]),b_mean=float(rgb[2]),
                    luma_sd=float(luma[valid].std()),bright_fraction=float((luma[valid]>.65).mean()),texture=float(np.r_[edges_x,edges_y].mean()))
    except HTTPError as e: return dict(ret,status=f'http_{e.code}')
    except (OSError,ValueError) as e: return dict(ret,status=type(e).__name__)

def jobs(years, step):
    for year in years:
        first=date(year-1,12,30)
        last=date(year,3,1)
        for i in range(0,(last-first).days,step):
            d=first+timedelta(days=i)
            for s in STATIONS:
                for sensor in LAYER:
                    if sensor=='noaa21' and year<2024: continue
                    yield s,sensor,d.isoformat()

def save(rows,name):
    p=ROOT/'data'/name
    part=p.with_suffix('.tmp')
    with part.open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=FIELDS);w.writeheader()
        w.writerows(sorted(rows,key=lambda r:(r['station'],r['date_utc'],r['sensor'])))
    part.replace(p)

def retry_transient(workers):
    """Retry only temporary transport or 5xx failures once, leaving gaps documented."""
    with (ROOT/'data/satellite_manifest.csv').open(newline='',encoding='utf-8') as f:
        rows=list(csv.DictReader(f))
    todo=[r for r in rows if r['status'] in {'URLError','TimeoutError','ConnectionResetError','SSLError'} or r['status'].startswith('http_5')]
    with ThreadPoolExecutor(workers) as pool:
        retried=list(pool.map(download, ((r['station'],r['sensor'],r['date_utc']) for r in todo)))
    keys=lambda r:(r['station'],r['sensor'],r['date_utc'])
    replacements={keys(r):r for r in retried}
    rows=[replacements.get(keys(r),r) for r in rows]
    save(rows,'satellite_manifest.csv')
    save((r for r in rows if r['status']=='ok'),'satellite_features.csv')
    print(f'Retried {len(todo)} temporary failures; recovered {sum(r["status"]=="ok" for r in retried)} tiles.',flush=True)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--step',type=int,default=1,help='Days between attempts (default: all days)')
    parser.add_argument('--workers',type=int,default=12)
    parser.add_argument('--retry-transient',action='store_true')
    args=parser.parse_args()
    if not (1<=args.workers<=16 and args.step>=1): parser.error('workers 1–16; step must be positive')
    RAW.mkdir(parents=True,exist_ok=True)
    if args.retry_transient:
        retry_transient(args.workers)
        return
    todo=list(jobs(range(2021,2026),args.step))
    random.Random(4821).shuffle(todo)
    rows=[]
    with ThreadPoolExecutor(args.workers) as pool:
        pending={pool.submit(download,job) for job in todo}
        for i,f in enumerate(as_completed(pending),1):
            rows.append(f.result())
            if i%100==0:
                print(f'{i}/{len(todo)} processed; {sum(r["status"]=="ok" for r in rows)} usable',flush=True)
                save(rows,'satellite_manifest.csv')
                save((r for r in rows if r['status']=='ok'),'satellite_features.csv')
    save(rows,'satellite_manifest.csv')
    ok=[r for r in rows if r['status']=='ok']
    save(ok,'satellite_features.csv')
    print(f'{len(ok)}/{len(todo)} usable tiles',flush=True)

if __name__=='__main__': main()
