'use strict';
const $ = id => document.getElementById(id);
const numeric = x => typeof x === 'number' && Number.isFinite(x);
const fmt = (x,d=0) => numeric(x) ? new Intl.NumberFormat('en-IN',{maximumFractionDigits:d}).format(x) : '—';
const meters = x => numeric(x) ? fmt(x)+' m' : '—';
const percent = x => numeric(x) ? fmt(100*x,1)+'%' : '—';
const date = x => { const t=new Date(x); return Number.isNaN(+t) ? '—' : new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(t); };
const science = window.FROSTVISION?.science, deep = window.FROSTVISION?.deep;
const select = (el,options) => {el.replaceChildren(...options.map(([v,t])=>new Option(t,v)));el.disabled=!options.length;};
function table(id, rows) {
  const out = rows.map(r=>{const tr=document.createElement('tr');for(const v of r){const td=document.createElement('td');td.textContent=v;tr.append(td);}return tr;});
  $(id).replaceChildren(...out);
}
function cards(items) {
  $('cards').replaceChildren(...items.map(([label,value])=>{
    const card=document.createElement('div'), name=document.createElement('span'), val=document.createElement('strong');
    name.textContent=label; val.textContent=value; card.className='card';card.append(name,val);return card;
  }));
}
const cases = () => science.replays.filter(r=>String(r.station)===$('station').value && Array.isArray(r.forecasts) && r.forecasts.length);
const active = () => cases()[Number($('replay').value)];
const horizons = () => [...(active()?.forecasts || [])].sort((a,b)=>a.horizon_h-b.horizon_h);
function chart(all){
  const keys=[['predicted_m','Model','#dbfb70'],['actual_m','Actual','#ffd184'],['persistence_m','No-change','#c9adff']];
  const valid=all.flatMap(f=>[f.predicted_m,f.actual_m,f.persistence_m,f.upper_m]).filter(numeric);
  if(!valid.length){$('chart').replaceChildren();return;}
  const max=Math.max(1,...valid), x=i=>100 + (all[i].horizon_h-all[0].horizon_h)*480/Math.max(1,all.at(-1).horizon_h-all[0].horizon_h), y=v=>155-115*Math.max(0,v)/max;
  const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
  function add(tag,a,t){const e=document.createElementNS(ns,tag);Object.entries(a).forEach(([k,v])=>{if(v!==undefined)e.setAttribute(k,v);}); if(t!==undefined)e.textContent=t; svg.append(e);return e;}
  svg.setAttribute('viewBox','0 0 670 225');svg.setAttribute('aria-hidden','true');
  for(const v of [0,max/2,max]){add('line',{x1:100,y1:y(v),x2:580,y2:y(v),stroke:'#415173'});add('text',{x:6,y:y(v)+5,fill:'#bac7e2','font-size':14},meters(v));}
  all.forEach((f,i)=>{if(numeric(f.lower_m)&&numeric(f.upper_m))add('line',{x1:x(i),x2:x(i),y1:y(f.lower_m),y2:y(f.upper_m),stroke:'#65b0c9','stroke-width':12,opacity:.38});add('text',{x:x(i),y:179,fill:'#bac7e2','text-anchor':'middle','font-size':14},'+'+f.horizon_h+'h');});
  keys.forEach(([key,label,color],index)=>{for(let i=0;i<all.length;i++){const a=all[i-1]?.[key],b=all[i]?.[key];if(numeric(a)&&numeric(b))add('line',{x1:x(i-1),y1:y(a),x2:x(i),y2:y(b),stroke:color,'stroke-width':2,'stroke-dasharray':index===2?'7 5':'none'});if(numeric(b))add('circle',{cx:x(i),cy:y(b),r:index===2?3:4,fill:color});} add('text',{x:100+index*155,y:207,fill:color,'font-size':15},label);});
  $('chart').replaceChildren(svg);
}
function draw(){
  const replay = active(), all=horizons(), f=all.find(x=>String(x.horizon_h)===$('horizon').value) || all[0];
  if(!replay || !f)return;
  $('verification').textContent='Issued '+date(replay.issue_utc)+' IST · Target '+date(f.valid_utc)+' IST';
  cards([['Last known visibility',meters(replay.last_m)],['Model forecast',meters(f.predicted_m)],['No-change baseline',meters(f.persistence_m)],['Actual observation',meters(f.actual_m)]]);
  const delta = v=>numeric(v)&&numeric(f.actual_m)?Math.abs(v-f.actual_m):null;const m=delta(f.predicted_m), p=delta(f.persistence_m);
  $('comparison').textContent=m===null||p===null?'Not enough observations for a comparison.':'Model miss: '+meters(m)+'. Baseline miss: '+meters(p)+'. '+(m===p?'They tied.':m<p?'The model was closer.':'The no-change baseline was closer.');
  $('chartSummary').textContent='Predicted, no-change, and measured visibility at each forecast horizon. Values and estimated intervals are also listed below.';
  chart(all);
  table('windows',all.map(x=>['+'+x.horizon_h+' h',date(x.valid_utc),meters(x.predicted_m),meters(x.persistence_m),meters(x.actual_m),percent(x.probability),numeric(x.lower_m)&&numeric(x.upper_m)?meters(x.lower_m)+' to '+meters(x.upper_m):'—']));
  const ordinal=all.filter(x=>numeric(x.probability)).sort((a,b)=>a.probability-b.probability);
  const best=ordinal[0]; const tied=best?ordinal.filter(x=>x.probability===best.probability):[];
  $('windowNote').textContent=tied.length?'Lowest modelled chance of low visibility in this replay: '+tied.map(x=>'+'+x.horizon_h+' h').join(', ')+' ('+percent(best.probability)+'). This comparison is not a departure recommendation.':'No probability was available to compare these windows.';
  const rows=science.metrics.filter(x=>String(x.station)===$('station').value).sort((a,b)=>a.horizon_h-b.horizon_h);
  table('metrics',rows.map(x=>['+'+x.horizon_h+' h',fmt(x.n),meters(x.model_mae),meters(x.persistence_mae),fmt(x.brier,3),percent(x.coverage)]));
  const explanation = $('explain');
  if(explanation){
    const signals=replay.signals || {};
    const names={vis_m:'latest visibility',temp_dew:'air–dew point gap',temp_c:'temperature',dew_c:'dew point',wind_ms:'wind',slp_hpa:'pressure',hr_sin:'time of day',hr_cos:'time of day',month_sin:'season',month_cos:'season',vis_lag1:'visibility 1 h ago',vis_lag2:'visibility 2 h ago',vis_lag3:'visibility 3 h ago',vis_lag6:'visibility 6 h ago',vis_mean3:'recent average visibility',vis_change1:'recent visibility change'};
    const inputs=[['temp_c','air temperature','°C'],['dew_c','dew point','°C'],['temp_dew','air–dew point gap','°C'],['wind_ms','wind','m/s'],['slp_hpa','pressure','hPa']]
      .filter(([k])=>numeric(signals[k])).map(([k,label,unit])=>label+' '+fmt(signals[k],1)+' '+unit);
    const importance=(rows.find(x=>x.horizon_h===1)?.validation_importance||[]).filter(x=>x.mae_increase_m>0);
    explanation.hidden=!(inputs.length||importance.length);
    $('signals').textContent=inputs.length?'At the selected issue time: '+inputs.join(' · ')+'.':'';
    $('importance').textContent=importance.length?'In 2024 validation, shuffling these inputs increased +1 h forecast error: '+importance.map(x=>(names[x.feature]||x.feature)+' (+'+meters(x.mae_increase_m)+')').join(', ')+'. This measures overall model reliance, not what caused this forecast or the weather.':'';
  }
  const seq=(deep?.metrics||[]).filter(x=>String(x.station)===$('station').value);
  $('sequence').hidden=!seq.length;
  table('seqRows',seq.map(x=>['+'+x.horizon+' h',fmt(x.n),meters(x.mae),meters(x.persistence_mae),fmt(x.brier,3)]));
}
function setHorizons(){const previous=$('horizon').value;const all=horizons();select($('horizon'),all.map(f=>[String(f.horizon_h),'+'+f.horizon_h+' hours']));if(all.some(f=>String(f.horizon_h)===previous))$('horizon').value=previous;draw();}
function setCases(){select($('replay'),cases().map((r,i)=>[String(i),date(r.issue_utc)+' IST']));setHorizons();}
if(!science || !Array.isArray(science.stations) || !Array.isArray(science.replays) || !Array.isArray(science.metrics)){
  $('status').textContent='No verified data export was found. Keep dashboard-data.js beside index.html, or regenerate the project export before opening this page.';
} else {
  const stations=science.stations.filter(s=>science.replays.some(r=>String(r.station)===String(s.id)&&r.forecasts?.length));
  if(stations.length){select($('station'),stations.map(s=>[String(s.id),s.name]));$('threshold').textContent=meters(science.threshold_m);$('dashboard').hidden=false;setCases();$('station').addEventListener('change',setCases);$('replay').addEventListener('change',setHorizons);$('horizon').addEventListener('change',draw);}
  else $('status').textContent='No complete historical replays were found in the data export.';
}