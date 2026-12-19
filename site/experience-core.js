'use strict';
// The two exports use different horizon field names. Normalize once at load.
(function (root) {
  const valid = Number.isFinite;
  const distance = x => valid(x) && x >= 0 ? x : null;
  const probability = x => distance(x) !== null && x <= 1 ? x : null;
  const horizons = [1, 3, 6];
  const list = x => Array.isArray(x) ? x : [];
  const key = (...parts) => JSON.stringify(parts);
  function utc(s) {
    return typeof s === 'string' && /^\d{4}-\d\d-\d\dT\d\d:00:00Z$/.test(s) &&
      valid(Date.parse(s)) && new Date(s).toISOString().replace('.000', '') === s;
  }
  // A duplicate key is ambiguous even when both rows look valid.
  function unique(rows, identity) {
    const map = new Map();
    for (const row of list(rows)) {
      if (!row || typeof row !== 'object') continue;
      const id = identity(row);
      map.set(id, map.has(id) ? null : row);
    }
    return map;
  }
  function normalize(replay, f, index) {
    const h = f?.horizon_h;
    if (!horizons.includes(h) || !utc(f.valid_utc) ||
        Date.parse(f.valid_utc) !== Date.parse(replay.issue_utc) + h * 3600000 ||
        distance(f.persistence_m) === null || replay.last_m !== f.persistence_m) return null;
    const actual = distance(f.actual_m);
    const g = index.get(key(replay.station, replay.issue_utc, h));
    const match = g && actual !== null && g.actual_m === actual && g.persistence_m === replay.last_m &&
      (g.valid_utc === undefined || g.valid_utc === f.valid_utc) &&
      (g.threshold_m === undefined || g.threshold_m === 200);
    const interval = distance(f.lower_m) !== null && distance(f.upper_m) !== null && f.lower_m <= f.upper_m;
    return {
      horizon: h, validTime: f.valid_utc, actual, baseline: replay.last_m,
      tabular: distance(f.predicted_m), tabularProbability: probability(f.probability),
      interval: interval ? [f.lower_m, f.upper_m] : null,
      gru: match ? distance(g.predicted_m) : null,
      gruProbability: match ? probability(g.prob_below_200) : null,
      gruMismatch: g !== undefined && !match
    };
  }
  function prepare(payload) {
    const {science, deep} = payload || {};
    if (science?.threshold_m !== 200) return [];
    // prob_below_200 is the GRU export's explicit event definition.
    const compatible = deep && (deep.threshold_m === undefined || deep.threshold_m === 200);
    const index = unique(compatible && deep.forecasts, g => key(g.station, g.issue_utc, g.horizon));
    const tab = unique(science.metrics, m => key(m.station, m.horizon_h));
    const seq = unique(compatible && deep.metrics, m => key(m.station, m.horizon));
    const stations = unique(science.stations, s => s.id);
    const groups = [];
    for (const s of stations.values()) {
      if (!s || typeof s.id !== 'string' || !s.id || typeof s.name !== 'string' || !s.name) continue;
      const metrics = horizons.map(h => {
        const m = tab.get(key(s.id, h)), g = seq.get(key(s.id, h));
        if (!Number.isInteger(m?.n) || m.n < 1) return null;
        const aligned = g?.n === m.n && distance(g.persistence_mae) !== null &&
          distance(m.persistence_mae) !== null && Math.abs(g.persistence_mae - m.persistence_mae) < 1e-5 &&
          probability(g.persistence_brier) !== null && probability(m.persistence_brier) !== null &&
          Math.abs(g.persistence_brier - m.persistence_brier) < 1e-5;
        return {h, n:m.n, positives:Number.isInteger(m.positive_n) && m.positive_n >= 0 && m.positive_n <= m.n ? m.positive_n : null,
          mae:[distance(m.model_mae), aligned ? distance(g.mae) : null, distance(m.persistence_mae)],
          brier:[probability(m.brier), aligned ? probability(g.brier) : null, probability(m.persistence_brier)],
          coverage:probability(m.coverage), width:distance(m.mean_interval_width),
          f1:probability(m.f1), ap:probability(m.pr_auc),
          importance:list(m.validation_importance).filter(x => typeof x?.feature === 'string' && distance(x.mae_increase_m) !== null)};
      }).filter(Boolean);
      const cases = [];
      const replays = unique(list(science.replays).filter(r => r?.station === s.id), r => r.issue_utc);
      for (const r of replays.values()) {
        if (!utc(r?.issue_utc) || distance(r.last_m) === null) continue;
        const forecasts = unique(r.forecasts, f => f.horizon_h);
        const rows = horizons.map(h => normalize(r, forecasts.get(h), index)).filter(Boolean);
        if (rows.length) cases.push({issue:r.issue_utc, signals:r.signals || {}, rows});
      }
      if (cases.length) groups.push({id:s.id, name:s.name, cases, metrics});
    }
    return groups;
  }
  function outcomes(row) {
    if (!valid(row.actual)) return [];
    return ['tabular','gru','baseline'].filter(k => valid(row[k])).map(k => ({
      model:k, error:Number(Math.abs(row[k] - row.actual).toFixed(6))
    })).sort((a,b) => a.error - b.error);
  }
  function evidence(row) {
    const ranked = outcomes(row);
    return {
      ranked, closest:ranked.filter(x => x.error === ranked[0].error).map(x => x.model),
      difference:valid(row.tabular) && valid(row.gru) ? Math.abs(row.tabular - row.gru) : null,
      change:valid(row.tabular) ? row.tabular - row.baseline : null,
      crosses:row.interval && row.interval[0] < 200 && row.interval[1] >= 200,
      event:valid(row.actual) ? row.actual < 200 : null
    };
  }
  function locate(groups, station, issue, horizon) {
    const group = groups.find(g => g.id === station);
    const replay = group?.cases.find(r => r.issue === issue);
    const row = replay?.rows.find(f => f.horizon === horizon);
    return row ? {group,replay,row} : null;
  }
  function examples(groups) {
    const featured = locate(groups,'42181099999','2025-01-08T00:00:00Z',1);
    const all = groups.flatMap(group => group.cases.flatMap(replay =>
      replay.rows.filter(r => valid(r.actual) && valid(r.tabular)).map(row => ({group,replay,row}))));
    const tests = [
      ['Delhi · 8 Jan', x => x.row === featured?.row],
      ['Tabular closest', ({row:r}) => outcomes(r)[0].model === 'tabular'],
      ['Baseline closest', ({row:r}) => outcomes(r)[0].model === 'baseline'],
      ['False alarm', ({row:r}) => r.tabularProbability >= .5 && r.actual >= 200],
      ['Missed event', ({row:r}) => valid(r.tabularProbability) && r.tabularProbability < .5 && r.actual < 200],
      ['Missing input', ({replay:r}) => !valid(r.signals.slp_hpa)]
    ];
    return tests.map(([label,test]) => ({label, selection:all.find(test) || null}));
  }
  const api = {valid,prepare,locate,outcomes,evidence,examples};
  if (typeof module === 'object') module.exports = api;
  else root.FrostExperienceCore = api;
})(globalThis);
