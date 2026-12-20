'use strict';
const assert = require('node:assert/strict');
const C = require('../site/experience-core.js');
const issue='2025-01-08T00:00:00Z';
const forecast={horizon_h:1,valid_utc:'2025-01-08T01:00:00Z',actual_m:199,predicted_m:190,
  persistence_m:0,probability:.8,lower_m:0,upper_m:200};
const gru={station:'D',issue_utc:issue,horizon:1,actual_m:199,predicted_m:208,prob_below_200:.6,persistence_m:0};
function fixture(f={},g={}) {
  return {science:{threshold_m:200,stations:[{id:'D',name:'Delhi'}],
    replays:[{station:'D',issue_utc:issue,last_m:0,forecasts:[{...forecast,...f}]}]},
    deep:{forecasts:[{...gru,...g}]}};
}
const lookup = p => C.locate(C.prepare(p),'D',issue,1)?.row;
const r=lookup(fixture());
assert.equal(r.baseline,0);
assert.deepEqual(C.evidence(r).closest,['tabular','gru']);
assert.equal(C.evidence(r).event,true);
assert.equal(C.evidence({...r,actual:200}).event,false);
assert.equal(C.evidence(r).crosses,true);
assert.equal(C.evidence(r).difference,18);
for(const g of [{station:'B'},{issue_utc:'X'},{horizon:3},{actual_m:200},{persistence_m:1},{threshold_m:1000},{valid_utc:'X'}]){
  const row=lookup(fixture({},g));
  assert.equal(row.gru,null);
  assert.equal(row.gruProbability,null);
}
for (const v of [null,undefined,NaN,Infinity,-1,1.1,'0']) {
  const row=lookup(fixture({probability:v},{prob_below_200:v}));
  assert.equal(row.tabularProbability,null);
  assert.equal(row.gruProbability,null);
}
for(const f of [{valid_utc:issue},{valid_utc:'2025-02-30T01:00:00Z'},{horizon_h:2},{persistence_m:5}])
  assert.equal(lookup(fixture(f)),undefined);
assert.equal(lookup(fixture({lower_m:201})).interval,null);
assert.equal(lookup(fixture({predicted_m:null})).tabular,null);
assert.deepEqual(C.outcomes(lookup(fixture({actual_m:null}))),[]);
const p=fixture();
p.deep.forecasts.push(gru);
assert.equal(lookup(p).gruMismatch,true);
delete p.deep;
assert.equal(lookup(p).gru,null);
assert.equal(C.examples(C.prepare(p))[0].selection,null);
p.science.replays[0].forecasts.push(forecast);
assert.equal(lookup(p),undefined);
assert.deepEqual(C.prepare(null),[]);
assert.deepEqual(C.prepare({science:{threshold_m:1000}}),[]);
console.log('Identity, duplicates, ties, event boundaries, unavailable values and intervals passed.');
if (process.argv.includes('--real')) {
  const science=require('../data/science.json'), deep=require('../data/deep.json');
  const groups=C.prepare({science,deep});
  assert.equal(groups.length,2);
  assert.equal(deep.forecasts.length,8349);
  assert.equal(groups.flatMap(g=>g.cases).length,118);
  let count=0;
  for(const g of groups){
    assert.equal(g.metrics.length,3);
    for(const m of g.metrics) assert.ok([...m.mae,...m.brier].every(Number.isFinite));
    for (const c of g.cases){
      assert.deepEqual(c.rows.map(r=>r.horizon),[1,3,6]);
      for(const row of c.rows) {
        assert.ok([row.tabular,row.gru,row.baseline,row.actual,...row.interval].every(x=>Number.isFinite(x)&&x>=0));
        assert.ok([row.tabularProbability,row.gruProbability].every(x=>Number.isFinite(x)&&x>=0&&x<=1));
        assert.equal(row.gruMismatch,false);
        count++;
      }
    }
  }
  assert.equal(count,354);
  const examples=C.examples(groups);
  assert.ok(examples.every(e=>e.selection));
  assert.equal(examples[0].selection.replay.issue,issue);
  assert.equal(examples[0].selection.row.actual,100);
  console.log('All 354 targets matched, six benchmark groups and six scenario shortcuts passed.');
}
