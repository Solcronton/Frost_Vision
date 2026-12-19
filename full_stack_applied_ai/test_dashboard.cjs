'use strict';
// DOM fixture for fast offline interactions. Browser tests cover layout and image decoding.
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = name=>readFileSync('site/'+name,'utf8');
class Element {
  constructor(text='',value=''){
    this.children=[];this.textContent=text;this.value=value;this.hidden=true;
    this.classList={remove(){},toggle(){}};
    this.style={setProperty(){}};
    this.clientWidth=365;
  }
  get options(){return this.children;}
  get length(){return this.children.length;}
  get childElementCount(){return this.length;}
  get text(){return [this.textContent,...this.children.map(x=>x.text)].join(' ');}
  append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n);}}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);this.value=nodes[0]?.value || '';}
  setAttribute(k,v){this[k]=v;}
  getAttribute(k){return this[k];}
  closest(){return this;}
  querySelector(){return new Element();}
  getContext(){return null;}
  addEventListener(name,fn){this['on'+name]=fn;}
  dispatchEvent(e){this['on'+e.type]?.();}
}
function mount(payload,search=''){
  const nodes={};
  for (const [,id] of source('index.html').matchAll(/\sid="([^"]+)"/g)){
    assert.ok(!nodes[id],id);
    nodes[id]=new Element();
  }
  const document=Object.assign(new Element(),{
    getElementById:id=>nodes[id],createElement:()=>new Element(),createElementNS:()=>new Element()
  });
  class Observer {observe(){}}
  nodes.metric.value='mae';
  const ctx=vm.createContext({document,Option:Element,ResizeObserver:Observer,IntersectionObserver:Observer,
    Event, URLSearchParams,location:{search},FROSTVISION:payload});
  ctx.window=ctx;
  for(const file of ['experience-core.js','experience.js','app.js']) vm.runInContext(source(file),ctx);
  return {nodes,ctx};
}
assert.match(mount(undefined).nodes.status.text,/No verified/);
const replay={station:'X',last_m:300,issue_utc:'2025-01-01T00:00:00Z',
  forecasts:[{horizon_h:1,valid_utc:'2025-01-01T01:00:00Z',actual_m:140,predicted_m:100,persistence_m:300}]};
const fixture={science:{stations:[{id:'X',name:'Test'}],replays:[replay],threshold_m:200}};
const {nodes:n}=mount(fixture);
assert.match(n.verification.text,/IST/);
assert.match(n.windows.text,/Hidden/);
assert.match(n.gap.text,/unavailable/);
n['fv-reveal'].onclick();
assert.match(n.comparison.text,/Tabular was closest/);
assert.match(n.observed.text,/140 m/);
n['fv-reveal'].onclick();
assert.doesNotMatch(n.windows.text,/140 m/);
console.log('Missing export, single lead, unavailable GRU and reveal passed.');
if(process.argv.includes('--real')){
  const bundle={};
  vm.runInNewContext(source('dashboard-data.js'),{window:bundle});
  const data=bundle.FROSTVISION;
  for(const name of ['science','deep']) assert.deepEqual(JSON.parse(JSON.stringify(data[name])),require('../data/'+name+'.json'));
  const {nodes:d,ctx}=mount(data);
  assert.equal(d.dashboard.hidden,false);
  assert.match(d.overall.text,/8,349.*31.97% lower/);
  assert.equal(d.station.length,2);
  assert.equal(d.replay.length,59);
  assert.match(d.distance.text,/47.4/);
  assert.doesNotMatch(d.legend.text,/Observed/);
  d['fv-reveal'].onclick();
  assert.match(d.legend.text,/Observed/);
  assert.match(d.comparison.text,/52.6 m/);
  d['fv-windows'].children[2].onclick();
  assert.equal(d.horizon.value,'6');
  assert.equal(d['fv-reveal']['aria-pressed'],'false');
  assert.match(d.distance.text,/660.9/);
  assert.doesNotMatch(d.chart.text,/Observed/);
  d.metric.value='brier';d.metric.onchange();
  assert.match(d.bars.text,/0.0527/);
  for(const file of ['imagery-data.js','imagery.js']) vm.runInContext(source(file),ctx);
  assert.match(d['sat-caption'].text,/Delhi · 2025-01-08/);
  d.station.value='42492099999';d.station.onchange();
  assert.match(d['sat-caption'].text,/Patna/);
  assert.equal(d['image-bench-rows'].length,3);
  assert.equal(d.horizon.value,'6');
  d.horizon.value='1';d.horizon.onchange();
  assert.equal(d['fv-windows'].children[0]['aria-pressed'],'true');
  d['fv-reveal'].onclick();
  assert.match(d.comparison.text,/GRU was closest with 264.23 m/);
  d['sat-image'].onerror();
  assert.match(d['tile-status'].text,/unavailable/);
  d.example.value='3';d.example.onchange();
  assert.equal(d.replay.value,'2025-01-01T00:00:00Z');
  assert.match(d.distance.text,/83.8/);
  assert.match(mount(data,'?h=2').nodes.status.text,/no matching/);
  const link=mount(data,'?station=42181099999&issue=2025-01-01T00:00:00Z&h=3').nodes;
  assert.match(link.distance.text,/160.4/);
  console.log('Real bundle, synchronized controls, chart, evidence, Brier, satellite and links passed.');
}
