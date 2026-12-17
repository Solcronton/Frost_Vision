'use strict';
(() => {
  const items = window.FROST_IMAGES || [];
  const benchmark = window.FROST_IMAGE_BENCHMARK;
  if (!items.length) return;
  const label = {terra:'Terra / MODIS',aqua:'Aqua / MODIS',noaa20:'NOAA-20 / VIIRS',snpp:'Suomi NPP / VIIRS',noaa21:'NOAA-21 / VIIRS'};
  const el = id => document.getElementById(id);
  const station = el('station'), replay = el('replay'), filter = el('sat-date'), sensor = el('sat-sensor');
  const year=el('sat-year');
  let stationImages = [], replayDay = '';
  const options=(e, pairs)=>e.replaceChildren(...pairs.map(([value,text])=>new Option(text,value)));
  function render() {
    const img = stationImages.find(entry => entry.date_utc === filter.value && entry.sensor === sensor.value);
    el('satellite').hidden = !img;
    if (!img) return;
    const instrument = label[img.sensor] || img.sensor;
    el('sat-image').src = img.path;
    el('sat-image').alt = `NASA Worldview ${instrument} true-color satellite tile of the area around ${img.name} airport on ${img.date_utc} UTC.`;
    el('sat-marker').style.left = img.marker_x + '%';
    el('sat-marker').style.top = img.marker_y + '%';
    el('sat-caption').textContent = `${img.name} · ${img.date_utc} UTC · NASA Worldview / ${instrument}. The ring marks the airport weather station.`;
    el('sat-source').href = img.worldview_url;
    el('sat-context').textContent = img.date_utc === replayDay
      ? 'Matches the forecast issue date in UTC, not necessarily the hour.'
      : `Different date: this image is from ${img.date_utc} UTC; the forecast was issued on ${replayDay} UTC.`;
  }
  function setSensor() {
    const before=sensor.value;
    const sources=stationImages.filter(x=>x.date_utc===filter.value);
    options(sensor,sources.map(x=>[x.sensor,label[x.sensor]||x.sensor]));
    if (sources.some(x=>x.sensor===before)) sensor.value=before;
    else if (sources.some(x=>x.sensor==='terra')) sensor.value='terra';
    render();
  }
  function renderBenchmark() {
    if (!benchmark) return;
    const rows=benchmark.metrics.filter(r=>r.station===station.value);
    el('image-benchmark').hidden = !rows.length;
    const n = new Intl.NumberFormat('en-IN');
    const test = benchmark.coverage.test;
    const maeWins=rows.filter(r=>r.fusion_mae<r.station_mae).length;
    const brierWins=rows.filter(r=>r.fusion_brier<r.station_brier).length;
    el('image-bench-summary').textContent =
      `For this station, older images reduced average visibility error at ${maeWins} of ${rows.length} horizons and probability error at ${brierWins} of ${rows.length}. The archive supplied ${n.format(benchmark.image_count)} usable images. Across both stations, ${n.format(test.image_n)} of ${n.format(test.n)} held-out forecast rows had an image dated ${benchmark.min_lag_days} days before issue.`;
    el('image-bench-rows').replaceChildren(...rows.map(r=>{
      const tr=document.createElement('tr');
      for(const txt of [`+${r.horizon_h} h`,n.format(r.n),`${n.format(Math.round(r.station_mae))} m`,`${n.format(Math.round(r.fusion_mae))} m`,r.station_brier.toFixed(4),r.fusion_brier.toFixed(4)]){
        const td=document.createElement('td');td.textContent=txt;tr.append(td);
      }
      return tr;
    }));
  }
  function setDays() {
    const days=[...new Set(stationImages.filter(r=>r.date_utc.startsWith(year.value+'-')).map(r=>r.date_utc))].sort();
    options(filter,days.map(day=>[day,day]));
    if (days.includes(replayDay)) filter.value=replayDay;
    setSensor();
  }
  function sync() {
    const id = station.value;
    const issue = window.FROSTVISION.science.replays.filter(r => r.station === id && r.forecasts?.length)[Number(replay.value)];
    replayDay = issue?.issue_utc.slice(0, 10) || '';
    stationImages = items.filter(entry => entry.station === id);
    const years=[...new Set(stationImages.map(r=>r.date_utc.slice(0,4)))].sort().reverse();
    options(year,years.map(y=>[y,y]));
    if (years.includes(replayDay.slice(0,4))) year.value=replayDay.slice(0,4);
    setDays(); renderBenchmark();
  }
  station.addEventListener('change', sync);
  replay.addEventListener('change', sync);
  year.addEventListener('change', setDays);
  filter.addEventListener('change', setSensor);
  sensor.addEventListener('change', render);
  sync();
})();
