"""Train and evaluate FrostVision from NOAA Global Hourly CSVs."""
from pathlib import Path
from urllib.request import urlretrieve
import json
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor, HistGradientBoostingClassifier
from sklearn.metrics import average_precision_score, brier_score_loss, f1_score, r2_score
from sklearn.linear_model import LogisticRegression

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
STATIONS = {'42492099999':'Patna', '42181099999':'Delhi'}
HORIZONS = [1,3,6]
THRESHOLD = 200
FEATURES = ['vis_m','temp_c','dew_c','wind_ms','slp_hpa','temp_dew','hr_sin','hr_cos','month_sin','month_cos','vis_lag1','vis_lag2','vis_lag3','vis_lag6','vis_mean3','vis_change1']

def decode(s, value, qc, maximum, scale):
    parts = s.str.split(',', expand=True)
    if parts.shape[1] <= max(value, qc): return pd.Series(np.nan, index=s.index)
    vals = pd.to_numeric(parts[value], errors='coerce') / scale
    return vals.where(parts[qc].isin(['0','1','4','5','9']) & (vals.abs() < maximum))

def ingest():
    (DATA/'raw').mkdir(parents=True,exist_ok=True)
    all_rows = []
    for station in STATIONS:
        sources = []
        for year in range(2020,2026):
            raw = DATA/'raw'/f'{year}-{station}.csv'
            if not raw.exists():
                tmp = raw.with_suffix('.part')
                urlretrieve(f'https://noaa-global-hourly-pds.s3.amazonaws.com/{year}/{station}.csv', tmp)
                tmp.replace(raw)
            df = pd.read_csv(raw,usecols=['DATE','VIS','TMP','DEW','WND','SLP'],dtype=str)
            t = pd.to_datetime(df.DATE,format='ISO8601',utc=True,errors='coerce')
            row = pd.DataFrame(dict(obs_utc=t,time_utc=t.dt.ceil('h'),station=station,
                vis_m=decode(df.VIS,0,1,999999,1),temp_c=decode(df.TMP,0,1,999.9,10),
                dew_c=decode(df.DEW,0,1,999.9,10),wind_ms=decode(df.WND,3,4,999.9,10),
                slp_hpa=decode(df.SLP,0,1,9999.9,10))).dropna(subset=['time_utc','vis_m'])
            sources.append(row)
        rows = pd.concat(sources).sort_values(['obs_utc','vis_m'])
        # At equal timestamp take lowest valid visibility; otherwise latest valid report.
        rows = rows.drop_duplicates(['time_utc','obs_utc'],keep='first').drop_duplicates('time_utc',keep='last')
        all_rows.append(rows.drop(columns='obs_utc'))
    out = pd.concat(all_rows).sort_values(['station','time_utc'])
    out.to_csv(DATA/'hourly.csv.tmp',index=False)
    (DATA/'hourly.csv.tmp').replace(DATA/'hourly.csv')
    return out

def frame_for(hourly, station):
    f = hourly[hourly.station.eq(station)].set_index('time_utc').sort_index().asfreq('h').copy()
    f['temp_dew'] = f.temp_c-f.dew_c
    hour = f.index.hour + f.index.minute/60 + 5.5
    for field,val in [('hr',2*np.pi*hour/24),('month',2*np.pi*(f.index.month-1)/12)]:
        f[field+'_sin'], f[field+'_cos'] = np.sin(val), np.cos(val)
    for h in [1,2,3,6]: f[f'vis_lag{h}']=f.vis_m.shift(h)
    f['vis_mean3'] = f.vis_m.rolling(3,min_periods=1).mean()
    f['vis_change1'] = f.vis_m-f.vis_lag1
    return f

def cutoffs(h):
    return pd.Timedelta(hours=h)

def cases(f,h):
    g=f.copy()
    g['target_m']=g.vis_m.shift(-h)
    g=g.dropna(subset=['vis_m','target_m'])
    t=g.index
    valid=t+cutoffs(h)
    return tuple(g.loc[(t>=a)&(valid<b)] for a,b in [('2020-01-01','2024-01-01'),('2024-01-01','2025-01-01'),('2025-01-01','2025-03-01')])

def compact(x):
    return round(float(x),6)
def iso(t): return t.isoformat().replace('+00:00','Z')

def fit(h, f, station):
    train,val,test=cases(f,h)
    x=train[FEATURES]
    reg=HistGradientBoostingRegressor(loss='absolute_error',random_state=42,max_iter=150).fit(x,np.log1p(train.target_m))
    cls=HistGradientBoostingClassifier(random_state=42,max_iter=150).fit(x,train.target_m.lt(THRESHOLD))
    def pm(g): return np.maximum(0,np.expm1(reg.predict(g[FEATURES])))
    def raw_p(g): return cls.predict_proba(g[FEATURES])[:,1]
    lg=LogisticRegression(random_state=42).fit(raw_p(val).reshape(-1,1),val.target_m.lt(THRESHOLD))
    p=lg.predict_proba(raw_p(test).reshape(-1,1))[:,1]
    pred=pm(test)
    residual=np.abs(val.target_m.values-pm(val))
    radius=np.sort(residual)[min(len(residual)-1,int(np.ceil((len(residual)+1)*.9))-1)]
    low,high=np.maximum(0,pred-radius),pred+radius
    actual,base=test.target_m.values,test.vis_m.values
    y=actual<THRESHOLD
    err=abs(pred-actual)
    out=dict(station=station,horizon_h=h,n=len(test),positive_n=int(y.sum()),
        persistence_mae=compact(abs(base-actual).mean()),model_mae=compact(err.mean()),
        rmse=compact(np.sqrt((err**2).mean())),r2=compact(r2_score(actual,pred)),
        brier=compact(brier_score_loss(y,p)),persistence_brier=compact(brier_score_loss(y,base<THRESHOLD)),
        f1=compact(f1_score(y,p>=.5,zero_division=0)),pr_auc=compact(average_precision_score(y,p)),
        coverage=compact(((low<=actual)&(actual<=high)).mean()),mean_interval_width=compact((high-low).mean()))
    if h == 1:
        # Diagnostic only: measure how much validation error rises with one input scrambled.
        rng=np.random.default_rng(42)
        sample=val.sample(n=min(len(val),2500),random_state=42)
        xv=sample[FEATURES]
        yv=sample.target_m.values
        base_error=np.mean(abs(np.expm1(reg.predict(xv))-yv))
        impacts=[]
        for feature in FEATURES:
            shuffled=xv.copy()
            shuffled[feature]=rng.permutation(shuffled[feature].values)
            impact=np.mean(abs(np.expm1(reg.predict(shuffled))-yv))-base_error
            if impact>0:
                impacts.append(dict(feature=feature,mae_increase_m=compact(impact)))
        out['validation_importance']=sorted(impacts,key=lambda z:z['mae_increase_m'],reverse=True)[:5]
    replay={}
    for t,a,m,b,q,l,u in zip(test.index,actual,pred,base,p,low,high):
        replay[t]=dict(horizon_h=h,valid_utc=iso(t+cutoffs(h)),actual_m=int(a),predicted_m=round(float(m),1),
            persistence_m=int(b),probability=compact(q),lower_m=round(float(l),1),upper_m=round(float(u),1))
    return out,replay

def main():
    import argparse
    p=argparse.ArgumentParser()
    p.add_argument('--refresh',action='store_true',help='Reprocess bucketed data from NOAA files; downloads missing raw files.')
    args=p.parse_args()
    if args.refresh or not (DATA/'hourly.csv').exists():
        hourly=ingest()
    else:
        hourly=pd.read_csv(DATA/'hourly.csv',dtype={'station':str})
        hourly['time_utc']=pd.to_datetime(hourly.time_utc,utc=True,format='ISO8601')
    metrics,replays=[],[]
    for station,name in STATIONS.items():
        f=frame_for(hourly,station)
        maps=[]
        for h in HORIZONS:
            m,r=fit(h,f,station)
            metrics.append(m);maps.append(r)
            print(name,h,m,flush=True)
        joint=sorted(set.intersection(*(set(x) for x in maps)))
        # Fixed rule per station-day: earliest complete horizon case with any observed low visibility
        # (including issue); if no such case, earliest complete horizon case. Illustrative, not metrics.
        for d in sorted(set(t.date() for t in joint)):
            same=[t for t in joint if t.date()==d]
            t=next((t for t in same if f.loc[t,'vis_m']<THRESHOLD or any(x[t]['actual_m']<THRESHOLD for x in maps)),same[0])
            replays.append(dict(station=station,issue_utc=iso(t),last_m=int(f.loc[t,'vis_m']),signals={name:(None if pd.isna(f.loc[t,name]) else compact(f.loc[t,name])) for name in ['temp_c','dew_c','temp_dew','wind_ms','slp_hpa']},forecasts=[x[t] for x in maps]))
    dest=DATA/'science.json'
    dest.write_text(json.dumps(dict(threshold_m=THRESHOLD,stations=[dict(id=i,name=n) for i,n in STATIONS.items()],
        metrics=metrics,replays=replays),indent=2,allow_nan=False)+'\n',encoding='utf-8')
if __name__=='__main__': main()
