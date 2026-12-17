const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const assert = require('node:assert/strict');
const src = readFileSync('site/app.js','utf8');
class Element {
 constructor(text='',value=''){this.children=[];this.events={};this.textContent=text;this.value=value;this.hidden=true;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;this.value=nodes[0]?.value||'';}
 setAttribute() {}
 addEventListener(type, handler){this.events[type]=handler;}
}
function mount(payload){
 const nodes={};
 const document={getElementById:id=>nodes[id] ||= new Element(),createElement:()=>new Element(),createElementNS:()=>new Element()};
 runInNewContext(src,{document,window:{FROSTVISION:payload},Option:Element});
 return nodes;
}
assert.match(mount(undefined).status.textContent,/No verified data export/);
function replay(station, actual_m){
 return {station,issue_utc:'2025-01-01T01:00:00Z',last_m:300,forecasts:[1,3,6].map(horizon_h=>({horizon_h,valid_utc:'2025-01-01T02:00:00Z',actual_m,predicted_m:100,persistence_m:300,probability:.2,lower_m:80,upper_m:220}))};
}
const n=mount({science:{threshold_m:200,stations:[{id:'a',name:'Delhi'},{id:'b',name:'Patna'}],metrics:[],replays:[replay('a',100),replay('b',300)]},deep:{metrics:[{station:'b',horizon:1,mae:160}]}});
assert.match(n.comparison.textContent,/model was closer/);
assert.match(n.verification.textContent,/IST/);
assert.equal(n.windows.children.length,3);
assert.equal(n.sequence.hidden,true);
n.station.value='b';n.station.events.change();
assert.match(n.comparison.textContent,/baseline was closer/);
assert.equal(n.sequence.hidden,false);
n.horizon.value='6';n.horizon.events.change();
assert.equal(n.cards.children.length,4);
console.log('Dashboard rendering and controls passed (synthetic fixtures only).');
if (process.argv.includes('--real')) {
 const data = JSON.parse(readFileSync('data/science.json', 'utf8'));
 const r=mount({science:data});
 assert.equal(r.dashboard.hidden,false);
 assert.equal(r.station.children.length, data.stations.length);
 assert.equal(r.windows.children.length, data.replays[0].forecasts.length);
 assert.match(r.comparison.textContent,/Model miss:/);
 console.log('Real NOAA export rendered without conversion errors.');
}
