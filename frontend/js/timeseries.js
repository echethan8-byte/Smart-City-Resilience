(async () => {
  const main = Shell.mount('timeseries');
  if (!main) return;
  main.innerHTML = UI.loading();
  try {
    const { ready } = await loadCities();
    let city = Sel.get('city', ready[0].id); if (!ready.find(c => c.id === city)) city = ready[0].id;
    let fvar = 'lst', y0 = 2015, y1 = 2026, horizon = 5;
    const VARS = ['ndvi', 'ndbi', 'ndwi', 'lst', 'suhi'];
    main.innerHTML = `
      <div class="flex flex-wrap items-end justify-between gap-3">${UI.pageTitle('fa-chart-line', 'Time-Series Analysis', 'Annual trends, significance tests, change detection and baseline forecasts')}
        ${UI.select('citySel', 'City', ready.map(c => [c.id, c.name]), city)}</div>
      <div id="body">${UI.loading()}</div>`;

    const draw = async () => {
      const [ann, trends, cov] = await Promise.all([api(`/timeseries/${city}/annual`), Promise.all(VARS.map(v => api(`/timeseries/${city}/trend?variable=${v}`))),
        api(`/satellite/${city}/coverage`)]);
      $('#body').innerHTML = `${UI.banner(cov.data_source)}<div class="space-y-3.5 mt-3.5">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          ${UI.card('Temporal trends of environmental indices', '<div class="chart-box" style="height:300px"><canvas id="cTrend"></canvas></div>', 'lg:col-span-7')}
          ${UI.card('Trend statistics (2015–2026)', UI.table(['Variable', 'Slope / yr', 'Total Δ', 'R²', 'Mann-Kendall p', 'Sig.'],
            trends.map(t => [`<b>${VAR_LABEL[t.variable]}</b>`, signed(t.slope_per_year, 4), signed(t.total_change, 3), fx(t.r2, 2), fx(t.mann_kendall_p, 4),
              t.significant_5pct ? '<span class="text-emerald-700 font-bold">yes</span>' : 'no'])) +
            '<p class="text-[11px] text-slate-500 mt-2">OLS slope on city-mean annual values; Mann-Kendall (Kendall τ) p-value. Sig. = OLS p &lt; 0.05. Ten annual points only – interpret with care.</p>', 'lg:col-span-5')}
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          ${UI.card('Change detection', `<div class="flex gap-3 mb-3">${UI.select('y0', 'From', YEARS.slice().reverse(), y0)}${UI.select('y1', 'To', YEARS, y1)}</div><div id="chg">${UI.loading()}</div>`, 'lg:col-span-6')}
          ${UI.card('Forecast (linear-trend baseline)', `<div class="flex gap-3 mb-3">${UI.select('fvar', 'Variable', VARS.map(v => [v, VAR_LABEL[v]]), fvar)}${UI.select('hor', 'Years ahead', [3, 5, 8, 10], horizon)}</div>
            <div class="chart-box" style="height:230px"><canvas id="cFc"></canvas></div><p id="fcNote" class="text-[11px] text-slate-500 mt-1"></p>`, 'lg:col-span-6')}
        </div></div>`;
      const yrs = ann.series.map(r => r.year);
      const ds = (v, axis, color, dash) => ({ label: VAR_LABEL[v], data: ann.series.map(r => r[v]), borderColor: color, backgroundColor: color, yAxisID: axis, tension: .2, pointRadius: 3, borderDash: dash || [] });
      chart('cTrend', { type: 'line', data: { labels: yrs, datasets: [ds('lst', 'y1', '#a9081a'), ds('suhi', 'y1', '#f97316', [5, 4]), ds('ndvi', 'y', '#004532'), ds('ndbi', 'y', '#7c3aed'), ds('ndwi', 'y', '#0284c7')] },
        options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' } },
          scales: { y: { position: 'left', title: { display: true, text: 'Index' } }, y1: { position: 'right', title: { display: true, text: '°C' }, grid: { drawOnChartArea: false } } } } });
      const chg = async () => {
        $('#chg').innerHTML = UI.loading();
        try {
          const c = await api(`/timeseries/${city}/change?year_from=${y0}&year_to=${y1}`);
          $('#chg').innerHTML = `<div class="grid grid-cols-3 gap-2 mb-3 text-center">
            ${[['ΔNDVI', signed(c.mean_change.ndvi, 3)], ['ΔLST °C', signed(c.mean_change.lst, 2)], ['ΔSUHI °C', signed(c.mean_change.suhi, 2)],
               ['Veg. loss', fx(c.vegetation_loss_pct, 1) + '%'], ['Veg. gain', fx(c.vegetation_gain_pct, 1) + '%'], ['Warmed > 1 °C', fx(c.warming_gt_1C_pct, 1) + '%']]
              .map(([l, v]) => `<div class="rounded-lg bg-slate-50 border border-slate-200 p-2"><p class="text-[10px] text-slate-500 font-semibold">${l}</p><p class="text-base font-black">${v}</p></div>`).join('')}</div>
            ${c.lulc_transitions.length ? UI.table(['From', 'To', 'Cells', '% of area'], c.lulc_transitions.slice(0, 8).map(t => [t.from, t.to, t.cells, fx(t.share_pct, 1)])) : '<p class="text-xs text-slate-500">No land-cover class transitions.</p>'}
            <p class="text-[11px] text-slate-500 mt-2">${c.cells_compared} cells compared. Vegetation loss/gain = ΔNDVI beyond ±0.1.</p>`;
        } catch (e) { $('#chg').innerHTML = UI.error(e); }
      };
      const fc = async () => {
        const f = await api(`/timeseries/${city}/forecast?variable=${fvar}&horizon=${horizon}`);
        const labels = [...f.history.map(h => h.year), ...f.forecast.map(h => h.year)], n = f.history.length;
        const pad = a => [...Array(n).fill(null), ...a];
        chart('cFc', { type: 'line', data: { labels, datasets: [
          { label: 'Observed', data: [...f.history.map(h => h.value), ...Array(f.forecast.length).fill(null)], borderColor: '#065f46', pointRadius: 3 },
          { label: 'Forecast', data: pad(f.forecast.map(h => h.forecast)), borderColor: '#dc2626', borderDash: [6, 4], pointRadius: 3 },
          { label: '95% upper', data: pad(f.forecast.map(h => h.upper)), borderColor: 'rgba(220,38,38,.3)', pointRadius: 0, fill: '+1', backgroundColor: 'rgba(220,38,38,.1)' },
          { label: '95% lower', data: pad(f.forecast.map(h => h.lower)), borderColor: 'rgba(220,38,38,.3)', pointRadius: 0 }] },
          options: { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } } } });
        $('#fcNote').textContent = f.note;
      };
      $('#y0').onchange = e => { y0 = +e.target.value; if (y0 >= y1) { $('#chg').innerHTML = UI.error('"From" must be earlier than "To"'); } else chg(); };
      $('#y1').onchange = e => { y1 = +e.target.value; if (y0 >= y1) { $('#chg').innerHTML = UI.error('"From" must be earlier than "To"'); } else chg(); };
      $('#fvar').onchange = e => { fvar = e.target.value; fc(); };
      $('#hor').onchange = e => { horizon = +e.target.value; fc(); };
      await Promise.all([chg(), fc()]);
    };
    $('#citySel').onchange = e => { city = e.target.value; Sel.set('city', city); $('#body').innerHTML = UI.loading(); draw().catch(err => $('#body').innerHTML = UI.error(err)); };
    await draw();
  } catch (e) { main.innerHTML = UI.error(e); }
})();
