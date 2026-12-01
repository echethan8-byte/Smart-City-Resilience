(async () => {
  const main = Shell.mount('insights');
  if (!main) return;
  main.innerHTML = UI.loading();
  try {
    const { ready } = await loadCities();
    let city = Sel.get('city', ready[0].id); if (!ready.find(c => c.id === city)) city = ready[0].id;
    let year = +Sel.get('year', YEARS[0]);
    if (!YEARS.includes(year)) year = YEARS[0];
    main.innerHTML = `<div class="flex flex-wrap items-end justify-between gap-3">${UI.pageTitle('fa-lightbulb', 'Key Insights & Recommendations', 'Rule-based findings from the data, plus the most heat-vulnerable locations')}
      <div class="flex gap-3">${UI.select('citySel', 'City', ready.map(c => [c.id, c.name]), city)}${UI.select('yearSel', 'Year', YEARS, year)}</div></div><div id="body">${UI.loading()}</div>`;
    const SEV = {
      high: { accent: '#dc2626', bg: '#fef2f2', badge: '#fee2e2', text: '#991b1b', label: 'HIGH PRIORITY', icon: 'fa-triangle-exclamation' },
      medium: { accent: '#ea580c', bg: '#fff7ed', badge: '#ffedd5', text: '#9a3412', label: 'HEAT ALERT', icon: 'fa-fire' },
      info: { accent: '#059669', bg: '#ecfdf5', badge: '#d1fae5', text: '#065f46', label: 'LAND COVER', icon: 'fa-leaf' },
      warning: { accent: '#d97706', bg: '#fffbeb', badge: '#fef3c7', text: '#92400e', label: 'NOTICE', icon: 'fa-flask' },
    };
    const draw = async () => {
      $('#body').innerHTML = UI.loading();
      try {
        const [ins, v, top, geo, ov] = await Promise.all([api(`/dashboard/${city}/insights?year=${year}`), api(`/vulnerability/${city}?year=${year}`), api(`/vulnerability/${city}/top?year=${year}&n=10`),
        api(`/vulnerability/${city}/map?year=${year}`), api(`/dashboard/${city}/overview?year=${year}`)]);
        const cl = ['Very low', 'Low', 'Moderate', 'High', 'Very high'];
        const k = ov || {};
        const hottest = top[0];
        $('#body').innerHTML = `<div class="space-y-4">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;">
            ${UI.kpi('fa-temperature-high', `${NAMES[city]} Mean LST`, `${fx(k.mean_lst_c, 1)} °C`, `${signed(k.lst_change_since_start_c, 2)} °C vs ${k.baseline_year}`, 'red')}
            ${UI.kpi('fa-leaf', 'Green Cover (NDVI ≥ 0.3)', `${fx(k.green_cover_pct, 1)}%`, `mean NDVI ${fx(k.mean_ndvi, 3)}`, 'emerald')}
            ${UI.kpi('fa-fire', 'Heat Island (SUHI)', `${signed(k.mean_suhi_c, 2)} °C`, `${k.heat_hotspot_cells} Gi* hotspot cells`, 'orange')}
            ${UI.kpi('fa-building', 'Built-up & High Vuln.', `${fx(k.high_vulnerability_pct, 1)}%`, `${fx(k.built_up_pct, 1)}% built-up area`, 'slate')}
          </div>

          <div>
            <h3 class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Key Findings (${NAMES[city]}, ${year})</h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;">
              ${ins.insights.map(i => {
          const s = SEV[i.severity] || SEV.info;
          return `<div class="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 flex items-start gap-3" style="border-left:4px solid ${s.accent};">
                  <div class="shrink-0 rounded-full flex items-center justify-center" style="width:34px;height:34px;background:${s.bg};color:${s.accent};">
                    <i class="fa-solid ${s.icon}"></i>
                  </div>
                  <div style="min-width:0;">
                    <span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mb-1" style="background:${s.badge};color:${s.text};">${s.label}</span>
                    <p class="text-xs font-semibold text-slate-800 leading-relaxed">${esc(i.message)}</p>
                  </div>
                </div>`;
        }).join('')}
            </div>
          </div>

          <div>
            <h3 class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Actionable Recommendations</h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;">
              <div class="bg-white rounded-xl border border-emerald-200 p-3.5 shadow-sm" style="background:linear-gradient(180deg,#f0fdf4 0%,#ffffff 100%);">
                <div class="flex items-center gap-2 font-bold text-xs text-emerald-900 mb-1"><i class="fa-solid fa-tree text-emerald-600"></i> Urban Canopy &amp; Pocket Parks</div>
                <p class="text-xs text-slate-600 leading-relaxed">Prioritize tree planting in the top 10 vulnerable cells${hottest ? ` (starting near <b>${esc(hottest.cell_id)}</b> at <b>${fx(hottest.lst, 1)} °C</b>, NDVI ${fx(hottest.ndvi, 2)})` : ''}.</p>
              </div>
              <div class="bg-white rounded-xl border border-orange-200 p-3.5 shadow-sm" style="background:linear-gradient(180deg,#fff7ed 0%,#ffffff 100%);">
                <div class="flex items-center gap-2 font-bold text-xs text-orange-900 mb-1"><i class="fa-solid fa-house-chimney-window text-orange-600"></i> Cool-Roof &amp; Albedo Retrofits</div>
                <p class="text-xs text-slate-600 leading-relaxed">Deploy high-albedo cool roofs across the <b>${fx(k.built_up_pct, 1)}%</b> built-up core to offset the <b>+${fx(k.mean_suhi_c, 2)} °C</b> urban heat island.</p>
              </div>
              <div class="bg-white rounded-xl border border-blue-200 p-3.5 shadow-sm" style="background:linear-gradient(180deg,#eff6ff 0%,#ffffff 100%);">
                <div class="flex items-center gap-2 font-bold text-xs text-blue-900 mb-1"><i class="fa-solid fa-crosshairs text-blue-600"></i> Hotspot Cooling Action</div>
                <p class="text-xs text-slate-600 leading-relaxed">Focus heat-action shelters &amp; permeable buffers on the <b>${k.heat_hotspot_cells}</b> statistically significant Gi* hotspot cells.</p>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            ${UI.card('Heat vulnerability map', '<div id="vmap" class="map" style="height:400px"></div>', 'lg:col-span-7')}
            <div class="lg:col-span-5 space-y-3.5">
              ${UI.card('Vulnerability classes', '<div class="chart-box" style="height:190px"><canvas id="cV"></canvas></div>' +
          `<p class="text-[11px] text-slate-500 mt-2">Classes are quintiles within ${NAMES[city]} (relative, not absolute thresholds). Weights: exposure ${v.weights.exposure}, sensitivity ${v.weights.sensitivity}, adaptive capacity ${v.weights.adaptive_capacity}. ${esc(v.note)}</p>`)}
              ${UI.card('Priority areas for greening / cooling', UI.table(['Cell', 'Lat, Lon', 'LST °C', 'NDVI', 'VI'], top.map(t => [t.cell_id, `${t.lat}, ${t.lon}`, fx(t.lst, 1), fx(t.ndvi, 2), fx(t.vi, 2)])))}
            </div></div></div>`;
        chart('cV', { type: 'bar', data: { labels: cl, datasets: [{ data: cl.map(c => v.class_counts[c] || 0), backgroundColor: cl.map(c => CLASS_COLORS[c]) }] }, options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: 'cells' } } } } });
        const map = makeMap('vmap'); const b = await api(`/cities/${city}/boundary`);
        L.geoJSON(geo, {
          style: f => ({ stroke: false, fillColor: CLASS_COLORS[f.properties.class], fillOpacity: .85 }),
          onEachFeature: (f, l) => l.bindTooltip(`${f.properties.class} (VI ${f.properties.vi})<br>exposure ${f.properties.exposure} · sensitivity ${f.properties.sensitivity} · adaptive ${f.properties.adaptive_capacity}`)
        }).addTo(map);
        L.geoJSON(b, { style: boundaryStyle }).addTo(map); map.fitBounds(L.geoJSON(b).getBounds());
        legendControl(map, catLegend(cl.map(c => [CLASS_COLORS[c], c])));
      } catch (e) { $('#body').innerHTML = UI.error(e); }
    };
    $('#citySel').onchange = e => { city = e.target.value; Sel.set('city', city); draw(); };
    $('#yearSel').onchange = e => { year = +e.target.value; Sel.set('year', year); draw(); };
    draw();
  } catch (e) { main.innerHTML = UI.error(e); }
})();
