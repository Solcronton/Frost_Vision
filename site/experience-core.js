'use strict';
/* Pure forecast comparison utilities. This file never generates or changes model values. */
(function (root) {
  const valid = value => typeof value === 'number' && Number.isFinite(value);
  const key = (station, issue, horizon) => [String(station), String(issue), String(horizon)].join('|');
  function indexGru(deep) {
    const out = new Map();
    if (!deep || !Array.isArray(deep.forecasts)) return out;
    deep.forecasts.forEach(row => {
      if (!row || !row.issue_utc || !valid(row.horizon)) return;
      out.set(key(row.station, row.issue_utc, row.horizon), row);
    });
    return out;
  }
  function matchRows(science, index, station, issue) {
    if (!science || !Array.isArray(science.replays)) return [];
    const replay = science.replays.find(r => String(r.station) === String(station) && r.issue_utc === issue);
    if (!replay || !Array.isArray(replay.forecasts)) return [];
    return replay.forecasts.slice().sort((a, b) => a.horizon_h - b.horizon_h).map(f => {
      const gru = index.get(key(station, issue, f.horizon_h));
      // Only compare individual model outputs against the SAME observed target.
      const matches = gru && valid(gru.actual_m) && valid(f.actual_m) &&
        Math.abs(gru.actual_m - f.actual_m) <= 1;
      return {
        horizon: f.horizon_h, validTime: f.valid_utc,
        actual: valid(f.actual_m) ? f.actual_m : null,
        tabular: valid(f.predicted_m) ? f.predicted_m : null,
        baseline: valid(f.persistence_m) ? f.persistence_m : null,
        tabularProbability: valid(f.probability) ? f.probability : null,
        gru: matches && valid(gru.predicted_m) ? gru.predicted_m : null,
        gruProbability: matches && valid(gru.prob_below_200) ? gru.prob_below_200 : null,
        gruMismatch: Boolean(gru && !matches)
      };
    });
  }
  function outcomes(row) {
    if (!valid(row.actual)) return [];
    return [
      ['Tabular', row.tabular],
      ['GRU', row.gru],
      ['No-change', row.baseline]
    ].filter(entry => valid(entry[1])).map(entry => ({
      name: entry[0], error: Math.abs(entry[1] - row.actual)
    })).sort((a, b) => a.error - b.error);
  }
  // Non-physical illustration only: meters determine illustrative visual density.
  function fogOpacity(meters) {
    if (!valid(meters)) return 0.5;
    return Math.max(0.07, Math.min(0.88, 0.88 - Math.log1p(Math.max(0, meters)) / 10));
  }
  function chooseScenario(science, station, targetIssue) {
    if (!science || !Array.isArray(science.replays)) return null;
    const rows = science.replays.filter(r => String(r.station) === String(station) &&
      Array.isArray(r.forecasts) && r.forecasts.length);
    return rows.find(r => r.issue_utc === targetIssue) ||
      rows.find(r => valid(r.last_m) && r.last_m < 200) || rows[0] || null;
  }
  const api = Object.freeze({valid, key, indexGru, matchRows, outcomes, fogOpacity, chooseScenario});
  root.FrostExperienceCore = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
