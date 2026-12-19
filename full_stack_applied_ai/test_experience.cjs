'use strict';
const assert = require('node:assert/strict');
const C = require('../site/experience-core.js');

const science = { replays: [
  {station:'Delhi',issue_utc:'2025-01-08T00:00:00Z',last_m:0,forecasts:[
    {horizon_h:1,valid_utc:'2025-01-08T01:00:00Z',actual_m:100,predicted_m:60,persistence_m:0,probability:.8},
    {horizon_h:3,valid_utc:'2025-01-08T03:00:00Z',actual_m:500,predicted_m:220,persistence_m:0,probability:.4}
  ]}
]};
const deep = {forecasts:[
  {station:'Delhi',issue_utc:'2025-01-08T00:00:00Z',horizon:1,actual_m:100,predicted_m:120,prob_below_200:.9},
  {station:'Delhi',issue_utc:'2025-01-08T00:00:00Z',horizon:3,actual_m:999,predicted_m:100,prob_below_200:.9}
]};
const indexed = C.indexGru(deep);
assert.equal(indexed.size, 2);
const rows = C.matchRows(science,indexed,'Delhi','2025-01-08T00:00:00Z');
assert.equal(rows.length,2);
assert.equal(rows[0].gru,120);
assert.equal(rows[1].gru,null,'do not compare predictions against a mismatched observation');
assert.equal(rows[1].gruMismatch,true);
assert.deepEqual(C.outcomes(rows[0]).map(x=>x.name),['GRU','Tabular','No-change']);
assert.equal(C.chooseScenario(science,'Delhi','2025-01-08T00:00:00Z').last_m,0);
assert.equal(C.chooseScenario(science,'Unknown','2025-01-08T00:00:00Z'),null);
assert.ok(C.fogOpacity(20)>C.fogOpacity(4000));
assert.equal(C.fogOpacity(NaN),0.5);
assert.deepEqual(C.matchRows(null,new Map(),'Delhi',''),[]);
console.log('Forecast experience data-matching, guardrails, and visualization logic passed.');

if (process.argv.includes('--real')) {
  const fs = require('node:fs');
  const science = JSON.parse(fs.readFileSync('data/science.json', 'utf8'));
  const deep = JSON.parse(fs.readFileSync('data/deep.json', 'utf8'));
  const index = C.indexGru(deep);
  assert.ok(index.size > 1000, 'expected substantial historical GRU forecast coverage');
  let matched = 0, unmatched = 0, reviewed = 0;
  science.replays.forEach(replay => {
    const rows = C.matchRows(science, index, replay.station, replay.issue_utc);
    assert.equal(rows.length, replay.forecasts.length);
    for (const row of rows) {
      reviewed++;
      assert.ok(row.actual >= 0);
      assert.ok(row.tabular >= 0);
      assert.ok(row.tabularProbability >= 0 && row.tabularProbability <= 1);
      if (row.gru !== null) matched++;
      if (row.gruMismatch) unmatched++;
    }
  });
  const delhi = C.chooseScenario(science, '42181099999', '2025-01-08T00:00:00Z');
  assert.ok(delhi, 'featured historical case must exist');
  const drows = C.matchRows(science,index,delhi.station,delhi.issue_utc);
  assert.deepEqual(drows.map(row=>row.horizon),[1,3,6]);
  console.log('Real exports: checked ' + reviewed + ' replay horizons, ' + matched +
    ' matched GRU cases, ' + unmatched + ' mismatched observation(s).');
}
