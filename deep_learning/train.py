"""Small CPU-only GRU with NumPy backpropagation through time."""
import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd

HORIZONS = (1, 3, 6)
LOOKBACK = 6
FIELDS = ["vis_m", "temp_c", "dew_c", "wind_ms", "slp_hpa"]


def sigmoid(x):
    return 1 / (1 + np.exp(-np.clip(x, -40, 40)))


class GRU:
    def __init__(self, inputs, units=16, seed=41):
        rng = np.random.default_rng(seed)
        self.p = {
            **{k: rng.normal(0, (inputs + units)**-.5, (inputs + units, units))
               for k in ("z", "r", "c")},
            **{k: np.zeros(units) for k in ("bz", "br", "bc")},
            "o": rng.normal(0, units**-.5, (units, 2)), "bo": np.zeros(2),
        }
        self.i = inputs

    def forward(self, x):
        p = self.p
        h = np.zeros((len(x), len(p["bz"])))
        history = []
        for t in range(x.shape[1]):
            v = np.c_[x[:, t], h]
            z = sigmoid(v @ p["z"] + p["bz"])
            r = sigmoid(v @ p["r"] + p["br"])
            u = np.c_[x[:, t], r * h]
            c = np.tanh(u @ p["c"] + p["bc"])
            history.append((h, v, u, z, r, c))
            h = (1-z)*h + z*c
        return h @ p["o"] + p["bo"], h, history

    def loss_grad(self, x, target):
        raw, last, history = self.forward(x)
        delta = raw[:, 0] - target[:, 0]
        loss = np.mean(.5 * delta**2 + np.logaddexp(0, raw[:, 1]) - raw[:, 1]*target[:, 1])
        dy = np.c_[delta, sigmoid(raw[:, 1])-target[:, 1]] / len(x)
        p = self.p
        g = {k: np.zeros_like(v) for k, v in p.items()}
        g["o"] = last.T @ dy
        g["bo"] = dy.sum(0)
        dh = dy @ p["o"].T
        for h, v, u, z, r, c in reversed(history):
            dc = dh * z * (1-c*c)
            dz = dh * (c-h) * z * (1-z)
            dmasked = (dc @ p["c"].T)[:, self.i:]
            dr = dmasked * h * r * (1-r)
            for key, values, err in (("c", u, dc), ("z", v, dz), ("r", v, dr)):
                g[key] += values.T @ err
                g["b"+key] += err.sum(0)
            dh = dh*(1-z) + dmasked*r + ((dz @ p["z"].T) + (dr @ p["r"].T))[:, self.i:]
        return loss, g


def prepare(path, h):
    frame = pd.read_csv(path, dtype={"station": str}, parse_dates=["time_utc"])
    xs, ys, rows, splits = [], [], [], []
    for station, group in frame.groupby("station"):
        g = group.sort_values("time_utc").set_index("time_utc").asfreq("h")
        values = g[FIELDS].to_numpy().copy()
        vis = values[:, 0].copy()
        values[:, 0] = np.log1p(values[:, 0])
        issue = g.index
        hour = (issue.hour + 5.5) * (2*np.pi/24)
        features = np.c_[values, np.sin(hour), np.cos(hour), np.full(len(g), float(station == "42492099999"))]
        windows = np.lib.stride_tricks.sliding_window_view(features, LOOKBACK, axis=0).transpose(0, 2, 1)
        for i in range(LOOKBACK-1, len(g)-h):
            if not (np.isfinite(vis[i]) and np.isfinite(vis[i+h])):
                continue
            a, b = issue[i], issue[i+h]
            if b.year <= 2023:
                split = "train"
            elif a.year == b.year == 2024:
                split = "validation"
            elif a.year == b.year == 2025 and b.month <= 2:
                split = "test"
            else:
                continue
            xs.append(windows[i-LOOKBACK+1])
            ys.append(vis[i+h])
            splits.append(split)
            rows.append((station, a.isoformat().replace("+00:00", "Z"), vis[i]))
    return np.stack(xs), np.array(ys), rows, np.array(splits)


def train(x, y, split):
    train_mask, val_mask = split == "train", split == "validation"
    if not (train_mask.any() and val_mask.any() and (split == "test").any()):
        raise ValueError("Need nonempty train, validation and test splits")
    tr = x[train_mask]
    mu = np.nanmean(tr, axis=(0, 1))
    std = np.nanstd(tr, axis=(0, 1))
    n = (x - np.nan_to_num(mu)) / np.where(std > 1e-5, std, 1)
    x = np.concatenate([np.nan_to_num(n), ~np.isfinite(x)], axis=2)
    targets = np.c_[np.log1p(y)/10, y < 200]
    rng = np.random.default_rng(41)
    model = GRU(x.shape[2])
    m = {k: np.zeros_like(v) for k, v in model.p.items()}
    v = {k: np.zeros_like(w) for k, w in model.p.items()}
    best, step, stale = float("inf"), 0, 0
    checkpoint = None
    for _ in range(14):
        order = rng.permutation(np.flatnonzero(train_mask))
        for start in range(0, len(order), 512):
            ids = order[start:start+512]
            _, grad = model.loss_grad(x[ids], targets[ids])
            step += 1
            for k in model.p:
                d = np.clip(grad[k], -2, 2)
                m[k] = .9*m[k] + .1*d
                v[k] = .999*v[k] + .001*d*d
                model.p[k] -= .004*(m[k]/(1-.9**step))/(np.sqrt(v[k]/(1-.999**step))+1e-8)
        yp = model.forward(x[val_mask])[0]
        yt = targets[val_mask]
        score = np.mean(.5*(yp[:, 0]-yt[:, 0])**2 + np.logaddexp(0, yp[:, 1])-yp[:, 1]*yt[:, 1])
        if score < best - 1e-5:
            best, checkpoint, stale = score, {k: z.copy() for k, z in model.p.items()}, 0
        else:
            stale += 1
            if stale == 3:
                break
    model.p = checkpoint
    return model.forward(x[split == "test"])[0]


def metric(y, point, prob):
    d = point-y
    return {"mae": float(np.mean(abs(d))), "rmse": float(np.sqrt(np.mean(d*d))),
            "brier": float(np.mean((np.asarray(prob, dtype=float)-(y < 200))**2))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", type=Path, default=Path("data/hourly.csv"))
    ap.add_argument("--output", type=Path, default=Path("data/deep.json"))
    args = ap.parse_args()
    result = {"model": "GRU", "lookback_hours": LOOKBACK, "metrics": [], "forecasts": []}
    for h in HORIZONS:
        x, y, rows, split = prepare(args.input, h)
        prediction = train(x, y, split)
        point = np.maximum(0, np.expm1(np.clip(prediction[:, 0]*10, 0, 12)))
        prob = sigmoid(prediction[:, 1])
        mask = split == "test"
        case_indices = np.flatnonzero(mask)
        observed = y[mask]
        stations = np.array([rows[i][0] for i in case_indices])
        baseline = np.array([rows[i][2] for i in case_indices])
        for station in sorted(set(stations)):
            k = stations == station
            mv = metric(observed[k], point[k], prob[k])
            mp = metric(observed[k], baseline[k], baseline[k] < 200)
            result["metrics"].append(dict(station=station,horizon=h,n=int(k.sum()),**mv,
                **{"persistence_"+key: val for key,val in mp.items()}))
        for j, i in enumerate(case_indices):
            station, issue, latest = rows[i]
            result["forecasts"].append(dict(station=station,issue_utc=issue,horizon=h,
                actual_m=float(y[i]),predicted_m=round(float(point[j]),2),
                prob_below_200=round(float(prob[j]),6),persistence_m=float(latest)))
        print(f"GRU +{h}h: {len(case_indices)} held-out cases", flush=True)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    temporary = args.output.with_suffix(".tmp")
    temporary.write_text(json.dumps(result, allow_nan=False), encoding="utf-8")
    temporary.replace(args.output)


if __name__ == "__main__":
    main()
