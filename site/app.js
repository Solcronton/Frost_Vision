'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const C = window.FrostExperienceCore;
  const groups = C?.prepare(window.FROSTVISION) || [];
  const valid = Number.isFinite;
  const formats = new Map();
  function fmt(n, digits=1) {
    if (!valid(n)) return '—';
    if (!formats.has(digits)) formats.set(digits,new Intl.NumberFormat('en-IN',{maximumFractionDigits:digits}));
    return formats.get(digits).format(n);
  }
  const meters = n => valid(n) ? fmt(n,2)+' m' : '—';
  const percent = p => valid(p) ? fmt(p*100)+'%' : '—';
  const dateFormat = new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
  const clock = new Intl.DateTimeFormat('en-IN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'});
  const date = t => dateFormat.format(new Date(t));
  const time = t => clock.format(new Date(t));
  const names = {tabular:'Tabular',gru:'GRU',baseline:'No change'};
  function node(tag,text) {
    const el=document.createElement(tag);
    el.textContent=text;
    return el;
  }
  function table(id,rows) {
    $(id).replaceChildren(...rows.map(values=>{
      const tr=document.createElement('tr');
      values.forEach((v,i)=>tr.append(node(i?'td':'th',v)));
      return tr;
    }));
  }
  function options(id,pairs) {
    $(id).replaceChildren(...pairs.map(([v,t]) => new Option(t,v)));
  }
  const status=$('status');
  status.classList.remove('loading');
  if (!groups.length) {
    status.textContent='No verified replay is available. Check the dataset and dashboard-data.js, then reload.';
    return;
  }
  const examples=C.examples(groups);
  const params=new URLSearchParams(location.search);
  const requested=['station','issue','h'].some(k=>params.has(k));
  const linked = /^[136]$/.test(params.get('h')) && C.locate(groups,params.get('station'),params.get('issue'),Number(params.get('h')));
  const first=groups[0], initial=first.cases[0];
  let current = linked || examples[0].selection || {group:first,replay:initial,row:initial.rows[0]};
  let revealed=false;
  status.textContent=requested && !linked ? 'This link has no matching forecast. Showing the default replay.' : '';
  $('dashboard').hidden=false;
  $('share').disabled=false;
  paintAirport($('scene').querySelector('canvas'));
  options('station',groups.map(g=>[g.id,g.name+' airport']));
  options('example',[['','Choose a scenario'],...examples.map((e,i)=>[i,e.label+(e.selection?'':' · unavailable')])]);
  examples.forEach((e,i)=>$('example').options[i+1].disabled=!e.selection);
  function select(selection,example='') {
    if (!selection) return;
    const {group,replay,row}=selection;
    const changed=current.replay!==replay;
    if (selection!==current) status.textContent='';
    current=selection;
    revealed=false;
    $('example').value=example;
    $('station').value=group.id;
    if (changed || !$('replay').length) {
      options('replay',group.cases.map(r=>[r.issue,date(r.issue)]));
      options('horizon',replay.rows.map(r=>[r.horizon,'+'+r.horizon+' h · '+time(r.validTime)]));
    }
    $('replay').value=replay.issue;
    $('horizon').value=String(row.horizon);
    $('copy-url').hidden=true;
    render();
    if (changed) document.dispatchEvent(new Event('replaychange'));
  }
  function choose(h) {
    const {group,replay}=current;
    const row=replay.rows.find(r=>r.horizon===h);
    if (row && current.row!==row) select({group,replay,row});
  }
  function pick(group,replay) {
    const row=replay.rows.find(f=>f.horizon===current.row.horizon) || replay.rows[0];
    select({group,replay,row});
  }
  $('station').onchange=()=>{
    const group=groups.find(g=>g.id===$('station').value);
    pick(group,group.cases[0]);
  };
  $('replay').onchange=()=>pick(current.group,current.group.cases.find(r=>r.issue===$('replay').value));
  $('horizon').onchange=()=>choose(Number($('horizon').value));
  $('example').onchange=()=>select(examples[$('example').value]?.selection,$('example').value);
  $('fv-reveal').onclick=()=>{
    revealed=!revealed;
    renderComparison();
    renderChart();
  };
  $('share').onclick=async()=>{
    const {group,replay,row}=current;
    const url=new URL(location.href);
    url.search=new URLSearchParams({station:group.id,issue:replay.issue,h:row.horizon});
    url.hash='';
    const local=location.protocol==='file:';
    const message=local?'Local link works only with this file on your device.':'Replay link copied.';
    try {
      await navigator.clipboard.writeText(url.href);
      status.textContent=local?'Copied. '+message:message;
    } catch {
      $('copy-url').value=url.href;
      $('copy-url').hidden=false;
      $('copy-url').select();
      status.textContent='Copy the selected link. '+(local?message:'');
    }
  };

  function renderComparison() {
    const r=current.row, e=C.evidence(r);
    const visible=revealed && valid(r.actual);
    const probs=[r.tabularProbability,r.gruProbability,Number(r.baseline<200)];
    $('models').closest('table').querySelector('th:last-child').textContent=visible?'Abs. error':'Below 200 m';
    table('models',Object.entries(names).map(([k,label],i)=>[label,meters(r[k]),
      visible?meters(e.ranked.find(x=>x.model===k)?.error):percent(probs[i])]));
    $('gap').textContent=r.gruMismatch?'GRU record failed the comparison checks.':
      valid(e.difference)?'The models differ by '+meters(e.difference)+'.':'Model comparison unavailable.';
    $('observed').textContent=visible?'Recorded '+meters(r.actual)+' · '+(e.event?'Below':'At or above')+' 200 m':
      valid(r.actual)?'What did the station record?':'Observation unavailable';
    const best=e.closest.map(k=>names[k]).join(' and ');
    $('comparison').textContent=visible?(e.ranked.length<2?'Too few estimates to rank.':
      best+(e.closest.length>1?' tied':' was closest')+' with '+meters(e.ranked[0].error)+' error on this case.'):
      'The no-change baseline repeats the last reading of '+meters(r.baseline)+'.';
    if (visible && valid(r.tabularProbability)) {
      const called=r.tabularProbability>=.5;
      const verdict=called===e.event ? 'Correct call' : called ? 'False alarm' : 'Missed event';
      $('comparison').textContent+=' '+verdict+' at the 50% cutoff (tabular estimate '+percent(r.tabularProbability)+').';
    }
    $('fv-reveal').disabled=!valid(r.actual);
    $('fv-reveal').textContent=visible?'Hide recorded outcome':'Reveal recorded outcome';
    $('fv-reveal').setAttribute('aria-pressed',String(visible));
    $('result').classList.toggle('revealed',visible);
  }
  function renderChart() {
    const {replay,row}=current;
    drawForecastChart($('chart'),replay.rows,row,revealed,$('range').checked,meters,time,choose);
    table('windows',replay.rows.map(r=>[date(r.validTime),meters(r.tabular),meters(r.gru),meters(r.baseline),
      revealed?meters(r.actual):'Hidden',percent(r.tabularProbability),r.interval?.map(meters).join(' – ') || '—']));
  }
  $('range').onchange=renderChart;
  function renderEvidence() {
    const {group,replay,row:r}=current;
    const m=group.metrics.find(x=>x.h===r.horizon);
    const e=C.evidence(r);
    $('change').textContent=!valid(e.change)?'Distance estimate unavailable.':e.change===0?'Tabular forecast equals the last reading.':
      'The tabular forecast is '+meters(Math.abs(e.change))+(e.change>0?' above':' below')+' the last reading of '+meters(r.baseline)+'.';
    $('bounds').textContent=r.interval?.map(meters).join(' – ') || 'Unavailable';
    $('coverage').textContent=(e.crosses?'The range spans the 200 m threshold. ':'')+
      (valid(m?.coverage)?'This interval method covered '+percent(m.coverage)+' of '+fmt(m.n)+' test cases at this lead.':'Test coverage unavailable.');
    const fields=[['temp_c','Air temperature','°C'],['dew_c','Dew point','°C'],['temp_dew','Air–dew gap','°C'],['wind_ms','Wind',' m/s'],['slp_hpa','Pressure',' hPa']];
    const missing=[];
    $('signals').replaceChildren();
    for (const [k,name,unit] of fields) {
      const v=replay.signals[k];
      if (!valid(v)) missing.push(name);
      $('signals').append(node('dt',name),node('dd',valid(v)?fmt(v)+unit:'Unavailable'));
    }
    $('completeness').textContent='At issue time · '+(fields.length-missing.length)+' of 5 signals';
    $('missing').textContent=missing.length?'Missing from this report · '+missing.join(', '):'';
    const available=replay.rows.filter(r=>valid(r.tabularProbability));
    const min=Math.min(...available.map(r=>r.tabularProbability));
    const best=available.filter(r=>r.tabularProbability===min).map(r=>'+'+r.horizon+'h');
    $('windowNote').textContent=available.length>1?'Lowest tabular estimate for visibility below 200 m at '+best.join(' and ')+' ('+percent(min)+').':'Too few probability estimates to compare windows.';
    $('source').textContent=group.name+' · NOAA station '+group.id+' · '+replay.issue+' · '+group.cases.length+' selected replays. All displayed local times use IST.';
  }
  function benchmark() {
    const {group,row}=current, k=$('metric').value;
    const m=group.metrics.find(m=>m.h===row.horizon);
    $('bench-note').textContent=group.name+' · +'+row.horizon+'h · '+(m?fmt(m.n)+' test cases. ':'')+
      (k==='mae'?'Average absolute miss in metres.':'Squared probability error for visibility below 200 m.')+' Lower is better.';
    $('bars').replaceChildren();
    if (m) {
      const max=Math.max(.000001,...m[k].filter(valid));
      m[k].forEach((v,i)=>{
        const line=node('div',''), track=node('span',''), fill=node('i','');
        fill.style.width=(valid(v)?100*v/max:0)+'%';
        track.append(fill);
        line.append(node('b',Object.values(names)[i]),track,node('strong',k==='mae'?meters(v):fmt(v,4)));
        $('bars').append(line);
      });
    } else $('bars').textContent='No benchmark for this selection.';
    $('caution').textContent=m?'Below 200 m in '+fmt(m.positives)+' cases. Tabular F1 at the 50% cutoff was '+fmt(m.f1,3)+
      (m.f1===0?'. No true positives at this cutoff.':'.')+' A lower Brier score alone cannot establish calibration.':'';
    table('metrics',group.metrics.map(x=>['+'+x.h+'h',fmt(x.n),fmt(x.positives),...x.mae.map(meters),
      ...x.brier.map(v=>fmt(v,4)),fmt(x.f1,3),fmt(x.ap,3),percent(x.coverage),meters(x.width)]));
    const importance=group.metrics.find(x=>x.h===1)?.importance || [];
    $('importance').textContent=importance.length?'In 2024 validation, shuffling individual inputs raised +1h MAE by '+
      importance.map(x=>meters(x.mae_increase_m)+' ('+x.feature+')').join(', ')+'. This measures overall model dependence. Individual predictions can differ.':'Validation importance unavailable.';
  }
  // Use every eligible station/lead group, never the event-enriched replay subset.
  const metrics=groups.flatMap(g=>g.metrics);
  if (metrics.length===3*groups.length && metrics.every(m=>valid(m.mae[0]) && valid(m.mae[2]))) {
    const total=metrics.reduce((n,m)=>n+m.n,0);
    const weighted=i=>metrics.reduce((n,m)=>n+m.n*m.mae[i],0)/total;
    const base=weighted(2), tabular=weighted(0);
    if (base>0) $('overall').textContent='Across '+fmt(total)+' held-out forecasts, tabular MAE was '+
      meters(tabular)+' versus '+meters(base)+' for no change ('+fmt(Math.abs(1-tabular/base)*100,2)+
      (tabular<=base?'% lower).':'% higher).');
  }
  $('metric').onchange=benchmark;
  function render() {
    const {group,replay,row:r}=current;
    $('place').textContent=group.name+' airport  /  Tabular forecast';
    $('target').textContent='Target · '+date(r.validTime)+' IST';
    $('distance').replaceChildren(node('strong',valid(r.tabular)?fmt(r.tabular):'—'),node('span',valid(r.tabular)?' m':''));
    $('scene').style.setProperty('--mist',valid(r.tabular)?Math.max(.02,.75-Math.log1p(r.tabular)/11):0);
    $('lead').textContent='+'+r.horizon+'h';
    $('verification').textContent=group.name+' · '+date(r.validTime)+' IST';
    const windows=$('fv-windows');
    replay.rows.forEach((f,i)=>{
      const b=windows.children[i] || node('button','');
      b.replaceChildren(node('span','+'+f.horizon+'h · '+time(f.validTime)),node('strong',meters(f.tabular)));
      b.setAttribute('aria-pressed',String(f===r));
      b.onclick=()=>choose(f.horizon);
      if (!b.parentNode) windows.append(b);
    });
    while (windows.childElementCount>replay.rows.length) windows.lastChild.remove();
    renderComparison();
    renderChart();
    renderEvidence();
    benchmark();
  }
  select(current);
  let lastWidth=$('chart').clientWidth;
  new ResizeObserver(([entry])=>{
    if (lastWidth!==entry.contentRect.width) {
      lastWidth=entry.contentRect.width;
      renderChart();
    }
  }).observe($('chart'));
  const loader=new IntersectionObserver(entries=>{
    if (!entries.some(x=>x.isIntersecting)) return;
    loader.disconnect();
    $('sat-status').textContent='Loading satellite archive…';
    for (const file of ['imagery-data.js','imagery.js']) {
      const script=document.createElement('script');
      script.async=false;
      script.src=file;
      script.onerror=()=>{$('sat-status').textContent='Satellite archive unavailable. Reload to retry.';};
      document.head.append(script);
    }
  },{rootMargin:'500px'});
  loader.observe($('archive'));
})();
