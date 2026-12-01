(async () => {
  const main = Shell.mount('ml');
  if (!main) return;
  main.innerHTML = UI.loading();
  try {
    const [{ ready }, models] = await Promise.all([loadCities(), api('/ml/models')]);
    let city = Sel.get('city', ready[0].id); if (!ready.find(c => c.id === city)) city = ready[0].id;
    let model = 'random_forest', year = +Sel.get('year', YEARS[0]), k = 4;
    if (!YEARS.includes(year)) year = YEARS[0];
    const trainable = models.filter(m => m.task === 'LST regression');
    main.innerHTML = `
      <div class="flex flex-wrap items-end justify-between gap-3">${UI.pageTitle('fa-brain', 'AI / ML Models', 'Land-surface-temperature regression from NDVI/NDBI/NDWI, explainability, scenarios and thermal clustering')}
        <div class="flex gap-3">${UI.select('citySel', 'City', ready.map(c => [c.id, c.name]), city)}${UI.select('modelSel', 'Model', trainable.map(m => [m.id, m.id.replace('_', ' ')]), model)}${UI.select('yearSel', 'Year', YEARS, year)}</div></div>
      <div id="banner"></div>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div class="lg:col-span-7" id="perf">${UI.loading('Training / loading model…')}</div>
        <div class="lg:col-span-5">${UI.card('Available models', UI.table(['Model', 'Task', 'Status'], models.map(m => [`<b>${m.id}</b>`, m.task, m.available ? `<span class="text-emerald-700 font-bold">available</span>${m.backend ? `<br><span class="text-[10px] text-slate-500">${esc(m.backend)}</span>` : ''}` : `<span class="text-slate-500">not implemented</span>`])))}</div>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        ${UI.card('Predict LST for an index combination', `<div class="grid grid-cols-3 gap-3">
          ${[['pNdvi', 'NDVI', 0.3], ['pNdbi', 'NDBI', 0.0], ['pNdwi', 'NDWI', -0.3]].map(([id, l, v]) => `<label class="text-[11px] font-semibold text-slate-500">${l}<input id="${id}" type="number" step="0.05" min="-1" max="1" value="${v}" class="mt-1 w-full rounded-lg border-slate-300 text-sm"></label>`).join('')}</div>
          <button id="predBtn" class="mt-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-4 py-2">Predict</button><div id="predOut" class="mt-3 text-sm"></div>`)}
        ${UI.card('What-if scenario (apply to every cell)', `<div class="grid grid-cols-3 gap-3">
          ${[['sNdvi', 'ΔNDVI', 0.05], ['sNdbi', 'ΔNDBI', 0], ['sNdwi', 'ΔNDWI', 0]].map(([id, l, v]) => `<label class="text-[11px] font-semibold text-slate-500">${l}<input id="${id}" type="number" step="0.01" min="-0.5" max="0.5" value="${v}" class="mt-1 w-full rounded-lg border-slate-300 text-sm"></label>`).join('')}</div>
          <button id="scBtn" class="mt-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-4 py-2">Run scenario</button><div id="scOut" class="mt-3 text-sm"></div>`)}
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        ${UI.card('Thermal landscape clusters (K-means on NDVI, NDBI, NDWI, LST)', '<div id="cmap" class="map" style="height:380px"></div>', 'lg:col-span-7', UI.select('kSel', 'Clusters', [2, 3, 4, 5, 6, 8], k))}
        <div class="lg:col-span-5" id="cprof">${UI.loading()}</div>
      </div>
      <div id="fcBox">${UI.loading('Running sequence forecast…')}</div>`;

    const loadPerf = async (retrain) => {
      $('#perf').innerHTML = UI.loading(retrain ? 'Retraining…' : 'Training / loading model…');
      try {
        const m = retrain ? await api('/ml/train', { method: 'POST', body: { city, model } }) : await api(`/ml/${city}/performance?model=${model}`);
        $('#banner').innerHTML = UI.banner(m.data_source);
        const imp = m.permutation_importance || {};
        const impRows = Object.entries(imp).map(([k, v]) => [`<b>${VAR_LABEL[k] || k}</b>`, fx(v, 4)]);
        $('#perf').innerHTML = UI.card(`Performance – ${NAMES[city]} / ${model.replace('_', ' ')}`, `
          <div class="mb-3 text-center" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;">${[['R²', fx(m.metrics.r2, 3)], ['RMSE °C', fx(m.metrics.rmse, 2)], ['MAE °C', fx(m.metrics.mae, 2)], ['MAPE %', fx(m.metrics.mape, 2) + '%']].map(([l, v]) => `<div class="rounded-lg bg-slate-50 border border-slate-200 p-2"><p class="text-[10px] text-slate-500 font-semibold">${l}</p><p class="text-xl font-black">${v}</p></div>`).join('')}</div>
          <p class="text-[11px] text-slate-500 mb-2">Temporal hold-out: trained on years before <b>${m.metrics.test_year}</b>, tested on <b>${m.metrics.test_year}</b> (${m.metrics.n_train} train / ${m.metrics.n_test} test cells) &bull; Target: <b>LST (°C)</b>.</p>
          <div style="display:grid;grid-template-columns:minmax(0,1.4fr) minmax(180px,1fr);gap:12px;align-items:center;">
            <div class="chart-box" style="height:165px;min-width:0;"><canvas id="cImp"></canvas></div>
            <div style="min-width:0;">${UI.table(['Feature', 'Importance (ΔR²)'], impRows)}</div>
          </div>
          <p class="text-[11px] text-slate-500 mt-1.5">Permutation importance on test year ${m.metrics.test_year} (drop in R² when a feature is shuffled).</p>`,
          '', `<button id="retrain" class="text-xs font-bold text-emerald-700 hover:underline"><i class="fa-solid fa-rotate mr-1"></i>Retrain</button>`);
        chart('cImp', { type: 'bar', data: { labels: Object.keys(imp).map(x => VAR_LABEL[x] || x), datasets: [{ data: Object.values(imp), backgroundColor: ['#059669', '#0284c7', '#64748b'] }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } } } });
        $('#retrain').onclick = () => loadPerf(true);
      } catch (e) { $('#perf').innerHTML = UI.error(e); }
    };
    const loadClusters = async () => {
      $('#cprof').innerHTML = UI.loading();
      try {
        const [b, c] = await Promise.all([api(`/cities/${city}/boundary`), api(`/ml/${city}/clusters?year=${year}&k=${k}`)]);
        const names = c.profile.map(p => p.cluster), pal = ['#2563eb', '#16a34a', '#facc15', '#f97316', '#dc2626', '#7f1d1d', '#a855f7', '#111827'];
        const col = Object.fromEntries(names.map((n, i) => [n, pal[Math.round(i * (pal.length - 1) / Math.max(names.length - 1, 1))]]));
        const map = makeMap('cmap'); const step = 0.015 / 2;
        c.cells.forEach(p => L.rectangle([[p.lat - step, p.lon - step], [p.lat + step, p.lon + step]], { stroke: false, fillColor: col[p.cluster], fillOpacity: .8 }).bindTooltip(p.cluster).addTo(map));
        L.geoJSON(b, { style: boundaryStyle }).addTo(map); map.fitBounds(L.geoJSON(b).getBounds());
        legendControl(map, catLegend(names.map(n => [col[n], n])));
        $('#cprof').innerHTML = UI.card(`Cluster profiles (${year})`, UI.table(['Cluster', '% cells', 'LST °C', 'NDVI', 'NDBI', 'NDWI'], c.profile.map(p => [`<span style="color:${col[p.cluster]}">●</span> ${esc(p.cluster)}`, fx(p.share_pct, 1), fx(p.mean_lst, 1), fx(p.mean_ndvi, 2), fx(p.mean_ndbi, 2), fx(p.mean_ndwi, 2)])));
      } catch (e) { $('#cprof').innerHTML = UI.error(e); }
    };
    const loadForecast = async () => {
      try {
        const fc = await api(`/ml/${city}/forecast?years_ahead=3`);
        const obs = fc.series.filter(r => r.kind === 'observed');
        const fut = fc.series.filter(r => r.kind === 'forecast');
        const fcSpan = fut.length ? `${fut[0].year}–${fut[fut.length - 1].year}` : 'Forecast';
        $('#fcBox').innerHTML = UI.card(`LST Sequence Forecast (${fcSpan}) – ${NAMES[city]}`, `
          <div style="display:grid;grid-template-columns:minmax(0,2fr) minmax(240px,1fr);gap:16px;align-items:center;">
            <div class="chart-box" style="height:240px;min-width:0;"><canvas id="cFc"></canvas></div>
            <div style="min-width:0;">${UI.table(['Year', 'Forecast LST', 'SUHI'], fut.map(r => [`<b>${r.year}</b>`, `${fx(r.mean_lst_c, 2)} °C`, `${signed(r.mean_suhi_c, 2)} °C`]))}
              <p class="text-[11px] text-slate-500 mt-2">Neural sequence forecaster (MLPRegressor, fit R² = ${fx(fc.r2_fit, 3)}).</p>
            </div>
          </div>`);
        chart('cFc', {
          type: 'line',
          data: {
            labels: fc.series.map(r => r.year),
            datasets: [
              { label: 'Observed LST (°C)', data: fc.series.map(r => r.kind === 'observed' ? r.mean_lst_c : null), borderColor: '#047857', tension: .2 },
              { label: 'Forecast LST (°C)', data: fc.series.map((r, i) => (r.kind === 'forecast' || i === obs.length - 1) ? r.mean_lst_c : null), borderColor: '#dc2626', borderDash: [5, 4], tension: .2 }
            ]
          },
          options: { scales: { y: { title: { display: true, text: '°C' } } } }
        });
      } catch (e) { $('#fcBox').innerHTML = UI.error(e); }
    };
    const num = id => parseFloat($('#' + id).value);
    $('#predBtn').onclick = async () => {
      try {
        const r = await api('/ml/predict', { method: 'POST', body: { city, model, ndvi: num('pNdvi'), ndbi: num('pNdbi'), ndwi: num('pNdwi') } });
        const riskCls = r.hotspot_risk === 'High' ? 'text-red-700' : (r.hotspot_risk === 'Low' ? 'text-emerald-700' : 'text-amber-700');
        $('#predOut').innerHTML = `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center mt-2">
          <div class="rounded-lg bg-slate-50 border border-slate-200 p-2"><p class="text-[10px] text-slate-500 font-semibold">Predicted LST</p><p class="text-base font-black text-red-700">${fx(r.predicted_lst_c, 1)} °C</p></div>
          <div class="rounded-lg bg-slate-50 border border-slate-200 p-2"><p class="text-[10px] text-slate-500 font-semibold">Predicted SUHI</p><p class="text-base font-black text-orange-700">${signed(r.predicted_suhi_c, 1)} °C</p></div>
          <div class="rounded-lg bg-slate-50 border border-slate-200 p-2"><p class="text-[10px] text-slate-500 font-semibold">LULC Class</p><p class="text-xs font-bold text-slate-800 mt-1">${esc(r.predicted_lulc)}</p></div>
          <div class="rounded-lg bg-slate-50 border border-slate-200 p-2"><p class="text-[10px] text-slate-500 font-semibold">Hotspot Risk</p><p class="text-base font-black ${riskCls}">${esc(r.hotspot_risk)}</p></div>
        </div>`;
      } catch (e) { $('#predOut').innerHTML = UI.error(e); }
    };
    $('#scBtn').onclick = async () => {
      try { const r = await api('/ml/scenario', { method: 'POST', body: { city, model, year, ndvi_delta: num('sNdvi'), ndbi_delta: num('sNdbi'), ndwi_delta: num('sNdwi') } });
        $('#scOut').innerHTML = `Mean LST ${fx(r.baseline_mean_lst, 2)} → <b>${fx(r.scenario_mean_lst, 2)} °C</b> (<b>${signed(r.mean_change_c, 2)} °C</b>); ${fx(r.cells_cooling_gt_1C_pct, 1)}% of cells cool by > 1 °C.<p class="text-[11px] text-slate-500 mt-1">${esc(r.caveat)}</p>`; } catch (e) { $('#scOut').innerHTML = UI.error(e); }
    };
    $('#citySel').onchange = e => { city = e.target.value; Sel.set('city', city); $('#predOut').innerHTML = $('#scOut').innerHTML = ''; loadPerf(); loadClusters(); loadForecast(); };
    $('#modelSel').onchange = e => { model = e.target.value; loadPerf(); };
    $('#yearSel').onchange = e => { year = +e.target.value; Sel.set('year', year); loadClusters(); };
    $('#kSel').onchange = e => { k = +e.target.value; loadClusters(); };
    loadPerf(); loadClusters(); loadForecast();
  } catch (e) { main.innerHTML = UI.error(e); }
})();
