'use strict';
// Offline illustration. Only the haze layer responds to a forecast.
function paintAirport(canvas) {
  const c = canvas.getContext('2d');
  if (!c) return;
  let seed = 721;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function polygon(color, ...points) {
    c.fillStyle = color;
    c.beginPath();
    for (const [x,y] of points) c.lineTo(x,y);
    c.closePath();
    c.fill();
  }
  function rect(color,x,y,w,h) {
    c.fillStyle = color;
    c.fillRect(x,y,w,h);
  }
  function glow(x,y,r,color) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,'transparent');
    rect(g,x-r,y-r,2*r,2*r);
  }
  const sky = c.createLinearGradient(0,0,0,860);
  ['#214565','#608ba2','#b0cad4','#fac89d','#687b88','#314b60','#182532'].forEach((s,i) =>
    sky.addColorStop([0,.3,.46,.545,.56,.66,1][i],s));
  rect(sky,0,0,1400,860);
  glow(932,390,305,'#ffd39e');
  c.fillStyle='#fff5d0';
  c.beginPath(); c.arc(932,390,46,0,Math.PI*2); c.fill();
  for (let i=0;i<450;i++) {
    const x = random()*1550, y = random()*450;
    c.fillStyle = 'rgba(235,243,246,' + random()*.07 + ')';
    c.beginPath(); c.ellipse(x,y,random()*240,random()*6,-.035,0,Math.PI*2); c.fill();
  }
  for (let i=0;i<250;i++) {
    const x=random()*1400, h=random()*22;
    rect('#384d5c88',x,476-h,random()*50,h);
  }
  // Control tower, terminal windows and antenna lights.
  rect('#284155',1123,332,42,146);
  rect('#536472',1124,335,11,141);
  polygon('#182f45',[1074,300],[1214,300],[1196,342],[1092,342]);
  for(let i=0;i<8;i++) rect(i%3?'#708894':'#ffce99',1090+i*14,306,10,17);
  rect('#23384c',1069,294,150,10);
  rect('#213a50',1097,281,94,15);
  for(const x of [1110,1150,1175]) {
    rect('#24374a',x,238+x%35,3,50);
    glow(x,238+x%35,8,'#ff8455');
  }
  rect('#354658',1000,438,400,37);
  for(let x=1007;x<1400;x+=16) rect(random()>.4?'#e8b687':'#4b697e',x,445,10,4);
  const vx=760;
  polygon('#243849',[vx-22,475],[vx+22,475],[1480,860],[40,860]);
  for(let side of [-1,1]){
    polygon('#aec3cb',[vx+side*19,475],[vx+side*20,475],[vx+side*670,860],[vx+side*650,860]);
    for(let i=0;i<25;i++){
      const t=Math.pow(i/24,3);
      const x=vx+side*(26+t*760),y=476+t*384,r=1.6+t*9;
      glow(x,y,r*6,'#ffa44b'); rect('#fff5ba',x-r,y-r/2,r*2,r);
      glow(x+side*48,y,r*3,'#72e0ff');
      if (i%2) polygon('#eff1ddad',[vx-1-t*10,y],[vx+1+t*10,y],[vx+2+t*13,y+2+t*44],[vx-2-t*13,y+2+t*44]);
    }
  }
  for(let i=0;i<47000;i++) rect(random()>.5?'#ffffff10':'#0815290d',random()*1400,random()*860,1+random()*3,1);
}

function drawForecastChart(container, rows, selected, revealed, intervals, meters, time, choose) {
  const series = [['tabular','Tabular','var(--lime)'],['gru','GRU','var(--cyan)'],['baseline','Baseline','var(--lav)']];
  if (revealed) series.push(['actual','Observed','var(--amber)']);
  const legend = document.getElementById('legend');
  legend.replaceChildren();
  for (const [,label,color] of series) {
    const item = document.createElement('span');
    item.textContent = label;
    item.style.setProperty('--dot',color);
    legend.append(item);
  }
  const width = Math.max(240,container.clientWidth);
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 '+width+' 222');
  svg.setAttribute('aria-hidden','true');
  const add = (tag,attrs,label) => {
    const node = document.createElementNS(svg.namespaceURI,tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    if (label) node.textContent=label;
    svg.append(node);
  };
  const maximum = Math.max(1,...rows.flatMap(r => [
    ...series.map(([key]) => r[key]), intervals && r.interval?.[1]
  ]).filter(Number.isFinite));
  const step = 10**Math.floor(Math.log10(maximum/4));
  const max = Math.ceil(maximum/4/step)*4*step;
  const y = v => 182-158*v/max;
  const x = r => 65+(width-92)*(r.horizon-1)/5;
  for(let i=0;i<=4;i++){
    const v=max*i/4;
    add('line',{x1:57,x2:width-12,y1:y(v),y2:y(v),stroke:'var(--line)'});
    add('text',{x:0,y:y(v)+4},meters(v));
  }
  add('line',{x1:x(selected),x2:x(selected),y1:9,y2:188,stroke:'var(--lime)','stroke-dasharray':'3 5'});
  if (intervals) for (const r of rows) {
    if (r.interval) add('line',{x1:x(r),x2:x(r),y1:y(r.interval[0]),y2:y(r.interval[1]),stroke:'var(--cyan)',opacity:.22,'stroke-width':17});
  }
  for (const [key,,color] of series) {
    rows.forEach((r,i) => {
      if (!Number.isFinite(r[key])) return;
      const last = rows[i-1];
      if (Number.isFinite(last?.[key])) add('line',{x1:x(last),y1:y(last[key]),x2:x(r),y2:y(r[key]),stroke:color,'stroke-width':2.5,'stroke-dasharray':key==='baseline'?'6 5':'none'});
      add('circle',{cx:x(r),cy:y(r[key]),r:r===selected?5:4,fill:color,stroke:'var(--ink)','stroke-width':1.5});
    });
  }
  container.replaceChildren(svg);
  for (const r of rows) {
    add('text',{x:x(r),y:208,'text-anchor':'middle'},'+'+r.horizon+'h');
    const hit = document.createElement('button');
    hit.className='hit';
    hit.style.left=x(r)+'px';
    const label = ['+'+r.horizon+'h · '+time(r.validTime)+' IST', ...series.map(([k,name])=>name+' '+meters(r[k]))];
    if (intervals && r.interval) label.push('Interval '+r.interval.map(meters).join(' – '));
    hit.setAttribute('aria-label',label.join(', '));
    hit.setAttribute('aria-pressed',String(r===selected));
    const tip = document.createElement('span');
    tip.textContent = label.join('\n');
    tip.style.left=Math.min(width-168,Math.max(0,x(r)-78))-x(r)+23+'px';
    hit.append(tip);
    hit.onclick=()=>{choose(r.horizon); container.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});};
    container.append(hit);
  }
}
