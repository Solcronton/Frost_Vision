(() => {
 const root=document.getElementById('recent-cards'), status=document.getElementById('recent-status');
 if(!root||!status)return;
 const airports={VIDP:'Delhi (VIDP)',VEPT:'Patna (VEPT)'};
 const fmt=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
 const meters=new Intl.NumberFormat('en-IN',{maximumFractionDigits:0});
 let latest={},busy=false;
 const hour=3600000;
 function label(r){ return (r.mi>=6.21?'≥ ':'≈ ')+meters.format(r.mi*1609.344)+' m'; }
 function render(now){root.replaceChildren(...Object.entries(airports).map(([id,name])=>{
  const card=document.createElement('article'); card.className='recent-card';
  const h=document.createElement('h3');h.textContent=name;card.append(h);
  const a=latest[id]||[];
  if(!a.length){card.append('No recent visibility report available.');return card;}
  const p=document.createElement('strong');p.textContent=label(a[0]);card.append(p);
  const t=document.createElement('p');t.textContent='Reported '+fmt.format(a[0].time)+(now-a[0].time>2*hour?' · older than 2 hours':'');card.append(t);
  const l=document.createElement('ul');let seen=new Set();
  for(const r of a){const k=Math.floor(r.time/hour);if(seen.has(k))continue;seen.add(k);const li=document.createElement('li');li.textContent=fmt.format(r.time)+' · '+label(r);l.append(li);if(seen.size===6)break;}
  card.append(l);return card;
 }));}
 function day(p,prefix,n){const d=new Date(n);p.set('year'+prefix,d.getUTCFullYear());p.set('month'+prefix,d.getUTCMonth()+1);p.set('day'+prefix,d.getUTCDate());}
 async function refresh(){
  if(busy)return;busy=true;
  const now=Date.now(),p=new URLSearchParams({data:'vsby',tz:'Etc/UTC',format:'onlycomma',latlon:'no',elev:'no',missing:'M',trace:'T',direct:'no'});
  ['VIDP','VEPT'].forEach(v=>p.append('station',v));['3','4'].forEach(v=>p.append('report_type',v));
  day(p,'1',now-24*hour);day(p,'2',now+24*hour);
  const ctl=new AbortController(), timeout=setTimeout(()=>ctl.abort(),12000);
  try{
   const res=await fetch('https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?'+p,{credentials:'omit',signal:ctl.signal});
   if(!res.ok)throw Error('feed');const lines=(await res.text()).trim().split(/\r?\n/);
   if(lines.shift()!=='station,valid,vsby')throw Error('format');
   const incoming={VIDP:[],VEPT:[]}, seen=new Set();
   for(const l of lines){const [id,at,val]=l.split(',');if(!Object.hasOwn(airports,id)||!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(at||'')||!/^\d+(\.\d+)?$/.test(val||''))continue;
    const time=Date.parse(at.replace(' ','T')+':00Z'),mi=Number(val),key=id+' '+at;
    if(!Number.isFinite(time)||time>now+5*60000||time<now-25*hour||mi>100||seen.has(key))continue;
    seen.add(key);incoming[id].push({time,mi});
   }
   let count=0;for(const id of Object.keys(airports)){const a=incoming[id].sort((x,y)=>y.time-x.time);if(a.length){latest[id]=a;count++;}}
   render(now);status.textContent=count===2?'Checked '+fmt.format(now)+' · checks hourly while this page is open.':count===1?'One airport did not return a recent report. Showing the latest available observations.':'The feed returned no recent readings. Showing the last available reports, if any.';
  }catch{render(now);status.textContent='Could not refresh right now. Showing the last available reports, if any.';}
  finally{clearTimeout(timeout);busy=false;}
 }
 render(Date.now());refresh();setInterval(refresh,hour);
})();
