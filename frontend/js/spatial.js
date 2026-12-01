(async () => {
  const main = Shell.mount('spatial');
  if (!main) return;
  main.innerHTML = UI.loading();
  try {
    const { ready } = await loadCities();
    let city = Sel.get('city', ready[0].id); if (!ready.find(c => c.id === city)) city = ready[0].id;
    let year = +Sel.get('year', YEARS[0]); if (!YEARS.includes(year)) year = YEARS[0];
    let layer = 'ndvi';
    const LAYERS = [['ndvi', 'NDVI – Vegetation', 'fa-leaf'], ['lst', 'LST – Temperature', 'fa-temperature-half'], ['ndbi', 'NDBI – Built-up', 'fa-building'],
      ['ndwi', 'NDWI – Water', 'fa-droplet'], ['suhi', 'SUHI – Heat island', 'fa-fire'], ['lulc', 'LULC – Land cover', 'fa-layer-group'], ['hot', 'Hotspots (Gi*)', 'fa-crosshairs']];

    main.innerHTML = `
      <div class="flex flex-wrap items-end justify-between gap-3">${UI.pageTitle('fa-map-location-dot', 'Spatial Analysis', 'Spatial distribution of NDVI, LST, NDBI, NDWI, SUHI, LULC and statistical heat hotspots')}
        <div class="flex gap-3">${UI.select('citySel', 'City', ready.map(c => [c.id, c.name]), city)}${UI.select('yearSel', 'Year', YEARS, year)}</div></div>
      <div id="banner"></div>
      <div id="tabs" class="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-2">${LAYERS.map(([k, t, i]) => `<button data-k="${k}" class="tab rounded-xl border px-3 py-2 text-xs font-bold flex items-center gap-2"><i class="fa-solid ${i}"></i>${t}</button>`).join('')}</div>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div class="lg:col-span-7">${UI.card('<span id="mapTitle">Map</span>', '<div id="map" class="map"></div>')}</div>
        <div class="lg:col-span-5 space-y-3.5" id="side">${UI.loading()}</div>
      </div>`;
    const style = k => { document.querySelectorAll('.tab').forEach(b => { const on = b.dataset.k === k; b.className = 'tab rounded-xl border px-3 py-2 text-xs font-bold flex items-center gap-2 ' + (on ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'); }); };

    const drawMap = async () => {
      style(layer);
      const map = makeMap('map');
      const [b, g] = await Promise.all([api(`/cities/${city}/boundary`),
        api(layer === 'hot' ? `/spatial/${city}/hotspots?year=${year}&variable=lst` : `/spatial/${city}/layer?index=${layer === 'lulc' ? 'ndvi' : layer}&year=${year}`)]);
      $('#mapTitle').textContent = `${VAR_LABEL[layer] || 'LST hotspots (Gi*)'} – ${NAMES[city]}, ${year}`;
      $('#banner').innerHTML = UI.banner(g.properties.data_source);
      let legend;
      if (layer === 'hot') {
        L.geoJSON(g, { style: f => ({ stroke: false, fillColor: CLASS_COLORS[f.properties.class], fillOpacity: .8 }),
          onEachFeature: (f, l) => l.bindTooltip(`z=${f.properties.z} (${f.properties.class.replace('_', ' ')})<br>LST ${fx(f.properties.value, 1)} °C`) }).addTo(map);
        legend = catLegend([['hot_99', 'Hot 99%'], ['hot_95', 'Hot 95%'], ['hot_90', 'Hot 90%'], ['not_significant', 'Not significant'], ['cold_90', 'Cold 90%'], ['cold_95', 'Cold 95%'], ['cold_99', 'Cold 99%']].map(([k, t]) => [CLASS_COLORS[k], t]));
      } else if (layer === 'lulc') {
        L.geoJSON(g, { style: f => ({ stroke: false, fillColor: LULC_COLORS[f.properties.lulc], fillOpacity: .85 }), onEachFeature: (f, l) => l.bindTooltip(LULC_NAMES[f.properties.lulc]) }).addTo(map);
        legend = catLegend(Object.entries(LULC_NAMES).map(([k, t]) => [LULC_COLORS[k], t]));
      } else {
        const v = g.features.map(f => f.properties.value), lo = Math.min(...v), hi = Math.max(...v), r = RAMP_FOR[layer];
        L.geoJSON(g, { style: f => ({ stroke: false, fillColor: rampColor(r, (f.properties.value - lo) / (hi - lo || 1)), fillOpacity: .85 }),
          onEachFeature: (f, l) => l.bindTooltip(`${VAR_LABEL[layer]}: ${fx(f.properties.value, 3)}`) }).addTo(map);
        legend = rampLegend(r, lo, hi, VAR_LABEL[layer]);
      }
      L.geoJSON(b, { style: boundaryStyle }).addTo(map);
      map.fitBounds(L.geoJSON(b).getBounds());
      legendControl(map, legend);
    };

    const drawSide = async () => {
      $('#side').innerHTML = UI.loading();
      const idx = layer === 'lulc' || layer === 'hot' ? 'lst' : layer;
      const [sum, lulc, gs, st, heat] = await Promise.all([api(`/indices/${city}?year=${year}`), api(`/spatial/${city}/lulc?year=${year}`),
        api(`/spatial/${city}/green-space`), api(`/spatial/${city}/statistics?year=${year}`), api(`/spatial/${city}/urban-heat?year=${year}`)]);
      const s = sum.indices[idx], m = st.morans_i.lst;
      const allIdxRows = ['ndvi', 'lst', 'ndbi', 'ndwi', 'suhi'].filter(k => sum.indices[k]).map(k => {
        const d = sum.indices[k];
        const on = k === idx;
        const lbl = on ? `<b class="text-emerald-700">${VAR_LABEL[k]} ●</b>` : `<b>${VAR_LABEL[k]}</b>`;
        return [lbl, fx(d.mean, 3), fx(d.median, 3), fx(d.std, 3), fx(d.min, 2), fx(d.max, 2)];
      });
      const hc = st.hotspot_counts || {};
      const hotTotal = Object.entries(hc).filter(([k]) => k.startsWith('hot')).reduce((a, [, n]) => a + n, 0);
      const coldTotal = Object.entries(hc).filter(([k]) => k.startsWith('cold')).reduce((a, [, n]) => a + n, 0);
      $('#side').innerHTML =
        UI.card(`All Indices Summary (${year}) – Active: ${VAR_LABEL[idx]}`,
          UI.table(['Index', 'Mean', 'Median', 'Std', 'Min', 'Max'], allIdxRows) +
          `<p class="text-[11px] text-slate-500 mt-2">${VAR_LABEL[idx]} P10: <b>${fx(s.p10, 3)}</b> &bull; P90: <b>${fx(s.p90, 3)}</b> &bull; ${sum.n_cells} analysis cells (~1.6 km)</p>`) +
        UI.card('Land cover (rule-based from indices)', `<div class="grid grid-cols-2 gap-2 items-center"><div class="chart-box" style="height:165px"><canvas id="cLulc"></canvas></div>${UI.table(['Class', '%'], lulc.distribution.map(d => {
          const col = LULC_COLORS[d.code] || '#64748b';
          const pct = fx(d.share_pct, 1);
          return [
            `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${col};flex-shrink:0;"></span><span>${esc(d.class)}</span></span>`,
            `<div style="display:flex;align-items:center;gap:6px;"><div style="width:46px;height:6px;background:#e2e8f0;border-radius:999px;overflow:hidden;"><div style="width:${Math.min(100, d.share_pct)}%;height:100%;background:${col};"></div></div><b>${pct}%</b></div>`
          ];
        }))}</div>`) +
        UI.card('Green cover over time', '<div class="chart-box" style="height:170px"><canvas id="cGreenTs"></canvas></div><p class="text-[11px] text-slate-500 mt-1">Share of cells with NDVI ≥ 0.3</p>') +
        UI.card('Spatial statistics & Gi* hotspots', UI.table(['Measure', 'Value'], [
          ["Moran's I (LST)", `${fx(m.morans_i, 3)} (p=${fx(m.p_value, 3)}) – ${m.interpretation}`],
          ["Moran's I (NDVI)", fx(st.morans_i.ndvi.morans_i, 3)],
          ['Hot-spot cells (Gi*)', `${hotTotal} (99%: ${hc.hot_99 || 0}, 95%: ${hc.hot_95 || 0}, 90%: ${hc.hot_90 || 0})`],
          ['Cold-spot cells (Gi*)', `${coldTotal} (99%: ${hc.cold_99 || 0}, 95%: ${hc.cold_95 || 0}, 90%: ${hc.cold_90 || 0})`],
          ['corr(LST, NDVI)', fx(heat.correlations.lst_vs_ndvi, 2)], ['corr(LST, NDBI)', fx(heat.correlations.lst_vs_ndbi, 2)]]));
      chart('cLulc', { type: 'doughnut', data: { labels: lulc.distribution.map(d => d.class), datasets: [{ data: lulc.distribution.map(d => d.share_pct), backgroundColor: lulc.distribution.map(d => LULC_COLORS[d.code]) }] }, options: { plugins: { legend: { display: false } } } });
      chart('cGreenTs', { type: 'line', data: { labels: gs.series.map(r => r.year), datasets: [{ label: 'Green cover %', data: gs.series.map(r => r.green_cover_pct), borderColor: '#047857', backgroundColor: 'rgba(4,120,87,.15)', fill: true, tension: .2 }] }, options: { plugins: { legend: { display: false } } } });
    };

    const run = () => Promise.all([drawMap(), drawSide()]).catch(e => { $('#side').innerHTML = UI.error(e); });
    $('#citySel').onchange = e => { city = e.target.value; Sel.set('city', city); run(); };
    $('#yearSel').onchange = e => { year = +e.target.value; Sel.set('year', year); run(); };
    $('#tabs').onclick = e => { const b = e.target.closest('.tab'); if (b) { layer = b.dataset.k; drawMap().catch(err => $('#banner').innerHTML = UI.error(err)); drawSide().catch(err => $('#side').innerHTML = UI.error(err)); } };
    run();
  } catch (e) { main.innerHTML = UI.error(e); }
})();
