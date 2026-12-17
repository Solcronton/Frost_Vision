"""Matched ablation of past image data and weather-station features."""
import json
from pathlib import Path
import sys

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.metrics import brier_score_loss, mean_absolute_error

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from data_scientist.run import FEATURES, HORIZONS, STATIONS, frame_for, cases

FIELDS = ['valid_fraction','r_mean','g_mean','b_mean','luma_sd','bright_fraction','texture']
PERIODS = {
    'train': 'January–February 2021–2023',
    'validation': 'January–February 2024 (coverage only)',
    'test': 'January–February 2025',
}

def image_features(rows):
    rows = rows.copy()
    rows['image_day'] = pd.to_datetime(rows['date_utc'], utc=True).dt.normalize()
    rows = rows.dropna(subset=FIELDS).loc[lambda x:x.valid_fraction >= .85]
    wide = rows.pivot(index=['station','image_day'], columns='sensor', values=FIELDS)
    wide.columns = [f'image_{sensor}_{field}' for field,sensor in wide.columns]
    return wide.reset_index()

def align(rows, wide):
    rows = rows.copy()
    rows['image_day'] = rows.issue_utc.dt.normalize() - pd.Timedelta(days=2)
    return rows.merge(wide, on=['station','image_day'], how='left', validate='many_to_one')

def available(rows, columns):
    return rows.loc[rows[columns].notna().any(axis=1)]

def predict(train, test, columns):
    opts = dict(max_iter=95, max_leaf_nodes=15, min_samples_leaf=35, random_state=42, early_stopping=False)
    x,y = train[columns],train.target_m
    current = test[columns]
    reg = HistGradientBoostingRegressor(loss='absolute_error', **opts).fit(x, np.log1p(y))
    low = y < 200
    if low.nunique() == 2:
        clf = HistGradientBoostingClassifier(**opts).fit(x, low)
        p = clf.predict_proba(current)[:,1]
    else:
        p = np.repeat(low.mean(), len(test))
    return np.maximum(0,np.expm1(reg.predict(current))), p

def run():
    source = pd.read_csv(ROOT/'data/satellite_features.csv', dtype={'station':str})
    wide = image_features(source)
    cols = [c for c in wide if c.startswith('image_') and c != 'image_day']
    if wide.empty or not cols:
        raise SystemExit('No valid image features were available.')
    obs = pd.read_csv(ROOT/'data/hourly.csv',dtype={'station':str})
    obs['time_utc'] = pd.to_datetime(obs.time_utc,utc=True,format='ISO8601')
    result = dict(sensors=sorted(source.sensor.unique()),min_lag_days=2,periods=PERIODS,
                  coverage={k:dict(n=0,image_n=0) for k in PERIODS},metrics=[])
    weather = FEATURES+['is_delhi']
    frames_by_station = {s:frame_for(obs,s) for s in STATIONS}
    for h in HORIZONS:
        groups = {p:[] for p in PERIODS}
        for station,name in STATIONS.items():
            for period,frame in zip(PERIODS,cases(frames_by_station[station],h)):
                ix=frame.index
                keep=(ix.year>=2021)&(ix.month<=2)&((ix+pd.Timedelta(hours=h)).month<=2)
                frame=frame.loc[keep].rename_axis('issue_utc').reset_index()
                frame['station']=station
                frame['is_delhi']=int(name=='Delhi')
                groups[period].append(frame)
        paired={}
        for period,frames in groups.items():
            raw=pd.concat(frames,ignore_index=True)
            paired[period]=available(align(raw,wide),cols)
            result['coverage'][period]['n']+=len(raw)
            result['coverage'][period]['image_n']+=len(paired[period])
        train,test=paired['train'],paired['test']
        if len(train)<100 or test.empty:
            raise SystemExit(f'Insufficient matched data for horizon {h}.')
        a,pa=predict(train,test,weather)
        b,pb=predict(train,test,weather+cols)
        for station in STATIONS:
            mask=test.station.eq(station).to_numpy()
            if not mask.any():
                continue
            y=test.target_m.to_numpy()[mask]
            low=y<200
            result['metrics'].append(dict(station=station,horizon_h=h,n=int(mask.sum()),positive_n=int(low.sum()),
                station_mae=float(mean_absolute_error(y,a[mask])),fusion_mae=float(mean_absolute_error(y,b[mask])),
                station_brier=float(brier_score_loss(low,pa[mask])),fusion_brier=float(brier_score_loss(low,pb[mask]))))
        print(f'+{h} h: {len(train)} matched train, {len(test)} matched test',flush=True)
    out=ROOT/'data/satellite_benchmark.json'
    temp=out.with_suffix('.tmp')
    temp.write_text(json.dumps(result,allow_nan=False,indent=2)+'\n',encoding='utf-8')
    temp.replace(out)
    print(out)

if __name__ == '__main__':
    run()
