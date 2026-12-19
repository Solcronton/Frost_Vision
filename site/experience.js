'use strict';
(() => {
  const core = window.FrostExperienceCore;
  const science = window.FROSTVISION?.science;
  const deep = window.FROSTVISION?.deep;
  const id = name => document.getElementById(name);
  const root = id('experience');
  if (!root || !core || !science || !Array.isArray(science.replays)) return;

  const stations = id('station'), cases = id('replay');
  const index = core.indexGru(deep);
  const meter = value => core.valid(value) ? new Intl.NumberFormat('en-IN',{maximumFractionDigits:0}).format(value) + ' m' : 'Unavailable';
  const percentage = value => core.valid(value) ? (value * 100).toFixed(1) + '%' : 'Unavailable';
  const time = input => {
    const date = new Date(input);
    return Number.isNaN(date.getTime()) ? 'Unknown' :
      new Intl.DateTimeFormat('en-IN',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata',hour12:true}).format(date);
  };
  const clean = value => String(value ?? 'Unavailable');
  let reveal = false;
  let choice = 1;

  const stationName = () => stations.options?.[stations.selectedIndex]?.text || stations.value;
  function activeReplay() {
    const matching = science.replays.filter(r => String(r.station) === stations.value && Array.isArray(r.forecasts) && r.forecasts.length);
    return matching[Number(cases.value)] || null;
  }
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function paintScene(visibility) {
    const canvas = id('fv-scene');
    if (!canvas) return;
    // Visual density is illustrative; it is not a physical distance-to-opacity simulation.
    const opacity = core.fogOpacity(visibility);
    canvas.style.setProperty('--fv-fog', opacity.toFixed(3));
    id('fv-scene-distance').textContent = meter(visibility);
  }
  function paintWindows(rows) {
    const container = id('fv-windows');
    container.replaceChildren();
    const maximum = Math.max(200, ...rows.map(r => core.valid(r.tabular) ? r.tabular : 0));
    rows.forEach(row => {
      const selected = choice === row.horizon;
      const button = element('button', 'fv-window' + (selected ? ' is-active' : ''));
      button.type = 'button';
      button.setAttribute('aria-pressed', String(selected));
      const title = element('span','fv-window-title', '+' + row.horizon + 'h · ' + time(row.validTime));
      const bar = element('span','fv-window-track');
      const fill = element('span','fv-window-fill');
      fill.style.width = (core.valid(row.tabular) ? Math.max(2, Math.min(100,100*row.tabular/maximum)) : 0) + '%';
      bar.append(fill);
      const detail = element('span','fv-window-value', meter(row.tabular));
      button.append(title,bar,detail);
      button.addEventListener('click', () => { choice = row.horizon; reveal = false; draw(); });
      container.append(button);
    });
  }
  function paintComparison(row) {
    const body = id('fv-comparison-body');
    body.replaceChildren();
    const entries = [['Tabular model',row.tabular],['GRU neural network',row.gru],['No-change baseline',row.baseline]];
    entries.forEach(([label,value]) => {
      const line = element('div','fv-model-line');
      line.append(element('span','',label),element('strong','',meter(value)));
      if (reveal && core.valid(row.actual) && core.valid(value)) {
        line.append(element('small','', 'Missed by ' + meter(Math.abs(row.actual - value))));
      } else if (label === 'GRU neural network' && !core.valid(value)) {
        line.append(element('small','',row.gruMismatch ? 'Unmatched observation; comparison withheld' : 'Forecast not available'));
      }
      body.append(line);
    });
    id('fv-observed').textContent = reveal ? meter(row.actual) : 'Hidden until reveal';
    const ranked = core.outcomes(row);
    id('fv-outcome').textContent = reveal
      ? (ranked.length ? 'Closest on this recorded case: ' + ranked[0].name + ' (absolute miss ' + meter(ranked[0].error) + '). One case does not establish model superiority.' : 'Recorded outcome unavailable for this case.')
      : 'Inspect the predictions, then reveal what the station actually recorded.';
    id('fv-reveal').textContent = reveal ? 'Hide recorded outcome' : 'Reveal recorded outcome';
    id('fv-reveal').setAttribute('aria-pressed', String(reveal));
    id('fv-tab-prob').textContent = percentage(row.tabularProbability);
    id('fv-gru-prob').textContent = percentage(row.gruProbability);
  }
  function draw() {
    const replay = activeReplay();
    if (!replay) {
      id('fv-content').hidden = true;
      id('fv-empty').hidden = false;
      return;
    }
    const rows = core.matchRows(science,index,replay.station,replay.issue_utc);
    if (!rows.length) {
      id('fv-content').hidden = true;
      id('fv-empty').hidden = false;
      return;
    }
    if (!rows.some(row => row.horizon === choice)) choice = rows[0].horizon;
    const row = rows.find(item => item.horizon === choice);
    id('fv-content').hidden = false;
    id('fv-empty').hidden = true;
    id('fv-context').textContent = clean(stationName()) + ' · Forecast issued ' +
      new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(replay.issue_utc)) +
      ' IST · Historical replay, not live weather';
    id('fv-last').textContent = meter(replay.last_m);
    id('fv-selected-time').textContent = time(row.validTime) + ' IST';
    id('fv-risk').textContent = percentage(row.tabularProbability);
    paintScene(row.tabular);
    paintWindows(rows);
    paintComparison(row);
  }
  id('fv-reveal').addEventListener('click', () => { reveal = !reveal; draw(); });
  id('fv-featured').addEventListener('click', () => {
    const target = core.chooseScenario(science,'42181099999','2025-01-08T00:00:00Z');
    if (!target) return;
    stations.value = '42181099999';
    stations.dispatchEvent(new Event('change',{bubbles:true}));
    const list = science.replays.filter(r => String(r.station) === stations.value && r.forecasts?.length);
    const selected = list.findIndex(r => r.issue_utc === target.issue_utc);
    if (selected < 0) return;
    cases.value = String(selected);
    cases.dispatchEvent(new Event('change',{bubbles:true}));
    choice = 1;
    reveal = false;
    draw();
    root.scrollIntoView({behavior:'smooth',block:'start'});
  });
  stations.addEventListener('change', () => {choice=1;reveal=false;draw();});
  cases.addEventListener('change', () => {choice=1;reveal=false;draw();});
  draw();
})();