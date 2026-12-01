(async () => {
  const main = Shell.mount('overview');
  if (!main) return;
  main.innerHTML = UI.loading();
  try {
    const { all, ready } = await loadCities();
    if (!ready.length) { main.innerHTML = UI.error('No city has a boundary yet.'); return; }
    let year = +Sel.get('year', YEARS[0]);
    if (!YEARS.includes(year)) year = YEARS[0];
    let selCity = Sel.get('city', 'all');
    if (selCity !== 'all' && !ready.find(c => c.id === selCity)) selCity = 'all';

    const cityMap = Object.fromEntries(all.map(c => [c.id, c]));

    const draw = async () => {
      const [cmp, series, green, vuln] = await Promise.all([
        api('/dashboard/compare?year=' + year),
        Promise.all(ready.map(c => api(`/timeseries/${c.id}/annual?variables=lst&variables=ndvi`))),
        Promise.all(ready.map(c => api(`/spatial/${c.id}/green-space`))),
        Promise.all(ready.map(c => api(`/vulnerability/${c.id}?year=${year}`))),
      ]);
      const k = cmp.filter(c => c.n_cells);
      const avg = f => k.reduce((s, c) => s + f(c), 0) / k.length;
      const base = k[0].baseline_year;
      const missing = all.filter(c => !c.boundary_available).map(c => c.name);
      const ds = k.some(c => c.data_source === 'synthetic_demo') ? 'synthetic_demo' : 'observed';
      const classes = ['Very low', 'Low', 'Moderate', 'High', 'Very high'];

      // Determine active city data for KPIs
      const isSingle = selCity !== 'all' && k.some(c => c.city === selCity);
      const activeObj = isSingle ? k.find(c => c.city === selCity) : null;

      const kpiGreen = isSingle ? fx(activeObj.green_cover_pct, 1) + '%' : fx(avg(c => c.green_cover_pct), 1) + '%';
      const kpiGreenSub = isSingle
        ? `mean NDVI ${fx(activeObj.mean_ndvi, 3)} (${signed(activeObj.ndvi_change_since_start, 3)} vs ${base})`
        : `mean NDVI ${fx(avg(c => c.mean_ndvi), 3)} (${signed(avg(c => c.ndvi_change_since_start), 3)} vs ${base})`;

      const kpiLst = isSingle ? fx(activeObj.mean_lst_c, 1) + ' °C' : fx(avg(c => c.mean_lst_c), 1) + ' °C';
      const kpiLstSub = isSingle
        ? `${signed(activeObj.lst_change_since_start_c, 1)} °C vs ${base}`
        : `${signed(avg(c => c.lst_change_since_start_c), 1)} °C vs ${base}`;

      const kpiBuilt = isSingle ? fx(activeObj.built_up_pct, 1) + '%' : fx(avg(c => c.built_up_pct), 1) + '%';
      const kpiBuiltSub = isSingle
        ? `mean SUHI ${fx(activeObj.mean_suhi_c, 1)} °C (${activeObj.n_cells} cells)`
        : `mean SUHI ${fx(avg(c => c.mean_suhi_c), 1)} °C`;

      const kpiVuln = isSingle ? fx(activeObj.high_vulnerability_pct, 1) + '%' : fx(avg(c => c.high_vulnerability_pct), 1) + '%';
      const kpiVulnSub = isSingle
        ? `${activeObj.heat_hotspot_cells} Gi* hotspot cells`
        : `${k.reduce((s, c) => s + c.heat_hotspot_cells, 0)} Gi* hotspot cells total`;

      const pageSubtitle = isSingle
        ? `${NAMES[selCity]} Analysis · ${activeObj.n_cells} observed grid cells (30m Landsat 8/9 & Sentinel-2)`
        : `Mean of ${k.length} cities with data (${k.map(c => NAMES[c.city]).join(', ')})${missing.length ? ' · missing boundary: ' + missing.join(', ') : ''}`;

      main.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3">
        ${UI.pageTitle('fa-gauge-high', isSingle ? `${NAMES[selCity]} Overview – PRJ-20` : 'Project Overview – PRJ-20', pageSubtitle)}
        <div class="flex flex-wrap items-end gap-2.5">
          ${UI.select('citySel', 'City Filter', [['all', 'All Cities (Combined)'], ...ready.map(c => [c.id, c.name])], selCity)}
          ${UI.select('yearSel', 'Year', YEARS, year)}
          <a href="https://code.earthengine.google.com/" target="_blank" rel="noopener noreferrer"
             class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white font-bold text-xs shadow-sm transition hover:opacity-95"
             style="background-color:#2563eb;color:#ffffff;">
            <i class="fa-solid fa-earth-americas"></i> Earth Engine Code Editor
            <i class="fa-solid fa-arrow-up-right-from-square text-[10px] opacity-90"></i>
          </a>
        </div>
      </div>
      ${UI.banner(ds)}
      <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        ${UI.kpi('fa-leaf', isSingle ? `${NAMES[selCity]} Green cover (NDVI ≥ 0.3)` : 'Green cover (NDVI ≥ 0.3)', kpiGreen, kpiGreenSub)}
        ${UI.kpi('fa-temperature-high', isSingle ? `${NAMES[selCity]} Mean LST` : 'Mean LST', kpiLst, kpiLstSub, 'red')}
        ${UI.kpi('fa-building', isSingle ? `${NAMES[selCity]} Built-up cells` : 'Built-up cells', kpiBuilt, kpiBuiltSub, 'slate')}
        ${UI.kpi('fa-fire', isSingle ? `${NAMES[selCity]} High vulnerability` : 'High / very-high vulnerability', kpiVuln, kpiVulnSub, 'orange')}
      </section>

      <!-- Google Earth Engine Live Study Area Section -->
      <section class="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <section class="bg-white rounded-xl shadow-sm border border-slate-200 p-4 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-100">
              <div class="flex items-center gap-2">
                <span class="rounded-lg text-white flex items-center justify-center font-bold text-sm shadow-sm shrink-0" style="width:34px;height:34px;background:linear-gradient(135deg,#3b82f6,#1d4ed8);color:#ffffff;">
                  <i class="fa-solid fa-satellite"></i>
                </span>
                <div>
                  <h3 class="text-sm font-bold text-slate-800 leading-tight flex items-center gap-1.5">
                    Google Earth Engine Map
                    <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border" style="background-color:#d1fae5;color:#065f46;border-color:#6ee7b7;">
                      <span class="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping"></span> Live Satellite Data
                    </span>
                  </h3>
                  <p class="text-[10px] text-slate-500 font-medium">Landsat 8/9 &amp; Sentinel-2 (paytm-509107)</p>
                </div>
              </div>
              <div class="flex items-center gap-1 text-xs">
                <button id="zoomAll" class="px-2.5 py-1 rounded-md text-xs font-semibold border transition ${selCity === 'all' ? 'font-bold shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'}" ${selCity === 'all' ? 'style="background-color:#1e293b;color:#ffffff;border-color:#1e293b;"' : ''}>
                  All
                </button>
                <button id="zoomDelhi" class="px-2.5 py-1 rounded-md text-xs font-semibold border transition ${selCity === 'delhi' ? 'font-bold shadow-xs' : 'bg-red-50 text-red-700 hover:bg-red-100 border-red-200'}" ${selCity === 'delhi' ? 'style="background-color:#b91c1c;color:#ffffff;border-color:#b91c1c;"' : ''}>
                  Delhi
                </button>
                <button id="zoomBlr" class="px-2.5 py-1 rounded-md text-xs font-semibold border transition ${selCity === 'bengaluru' ? 'font-bold shadow-xs' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200'}" ${selCity === 'bengaluru' ? 'style="background-color:#047857;color:#ffffff;border-color:#047857;"' : ''}>
                  Bengaluru
                </button>
                <button id="zoomPune" class="px-2.5 py-1 rounded-md text-xs font-semibold border transition ${selCity === 'pune' ? 'font-bold shadow-xs' : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-200'}" ${selCity === 'pune' ? 'style="background-color:#1d4ed8;color:#ffffff;border-color:#1d4ed8;"' : ''}>
                  Pune
                </button>
              </div>
            </div>

            <!-- Full-Height Interactive Map Canvas -->
            <div id="ovMap" class="map" style="height: 480px"></div>
          </div>
        </section>

        <div class="lg:col-span-7 space-y-3.5">
          ${UI.card(`<i class="fa-solid fa-temperature-high text-red-600 mr-2"></i>${isSingle ? `${NAMES[selCity]} Mean LST Trend (°C)` : 'Mean LST by city (°C)'}`, '<div class="chart-box" style="height:210px"><canvas id="cLst"></canvas></div>')}
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            ${UI.card(`<i class="fa-solid fa-leaf text-emerald-600 mr-2"></i>${isSingle ? `${NAMES[selCity]} Green cover (%)` : 'Green cover by city (%)'}`, '<div class="chart-box" style="height:220px"><canvas id="cGreen"></canvas></div>')}
            ${UI.card(`<i class="fa-solid fa-fire text-orange-600 mr-2"></i>${isSingle ? `${NAMES[selCity]} Vulnerability classes (${year})` : `Vulnerability classes (${year})`}`, '<div class="chart-box" style="height:220px"><canvas id="cVuln"></canvas></div>')}
          </div>
        </div>
      </section>

      ${UI.card('<i class="fa-solid fa-city text-emerald-700 mr-2"></i>Cities compared', UI.table(['City', 'Cells', 'Mean LST °C', 'Δ LST', 'Mean NDVI', 'Green %', 'Built-up %', 'SUHI °C', 'High vuln. %'],
        k.map(c => {
          const isRow = c.city === selCity;
          const label = isRow ? `<b class="text-emerald-700">▶ ${NAMES[c.city]} (Active)</b>` : `<b>${NAMES[c.city]}</b>`;
          return [label, c.n_cells, fx(c.mean_lst_c, 1), signed(c.lst_change_since_start_c, 1), fx(c.mean_ndvi, 3), fx(c.green_cover_pct, 1), fx(c.built_up_pct, 1), fx(c.mean_suhi_c, 1), fx(c.high_vulnerability_pct, 1)];
        })))}`;

      // Dropdown handlers
      $('#citySel').onchange = e => {
        selCity = e.target.value;
        Sel.set('city', selCity);
        main.innerHTML = UI.loading();
        draw().catch(err => main.innerHTML = UI.error(err));
      };
      $('#yearSel').onchange = e => {
        year = +e.target.value;
        Sel.set('year', year);
        main.innerHTML = UI.loading();
        draw().catch(err => main.innerHTML = UI.error(err));
      };

      // Button handlers to sync city selection
      if ($('#zoomAll')) $('#zoomAll').onclick = () => { selCity = 'all'; Sel.set('city', 'all'); draw(); };
      if ($('#zoomDelhi')) $('#zoomDelhi').onclick = () => { selCity = 'delhi'; Sel.set('city', 'delhi'); draw(); };
      if ($('#zoomBlr')) $('#zoomBlr').onclick = () => { selCity = 'bengaluru'; Sel.set('city', 'bengaluru'); draw(); };
      if ($('#zoomPune')) $('#zoomPune').onclick = () => { selCity = 'pune'; Sel.set('city', 'pune'); draw(); };

      // line charts: when single city selected, focus clearly on that city's trend
      const years = series[0].series.map(r => r.year);
      const chartDatasets = isSingle
        ? [{
            label: `${NAMES[selCity]} (°C)`,
            data: series[ready.findIndex(c => c.id === selCity)].series.map(r => r.lst),
            borderColor: CITY_COLORS[selCity],
            backgroundColor: CITY_COLORS[selCity] + '22',
            fill: true,
            tension: .2,
            pointRadius: 5,
            pointHoverRadius: 7,
            borderWidth: 3
          }]
        : ready.map((c, i) => ({
            label: NAMES[c.id],
            data: series[i].series.map(r => r.lst),
            borderColor: CITY_COLORS[c.id],
            backgroundColor: CITY_COLORS[c.id],
            tension: .2,
            pointRadius: 3,
            borderWidth: 2.2,
            fill: false
          }));

      chart('cLst', {
        type: 'line', data: { labels: years, datasets: chartDatasets },
        options: { plugins: { legend: { position: 'bottom' } }, scales: { y: { title: { display: true, text: '°C' } } } }
      });

      const gy = green[0].series.map(r => r.year);
      const greenDatasets = isSingle
        ? [{
            label: `${NAMES[selCity]} Green Cover (%)`,
            data: green[ready.findIndex(c => c.id === selCity)].series.map(r => r.green_cover_pct),
            borderColor: CITY_COLORS[selCity],
            backgroundColor: CITY_COLORS[selCity] + '22',
            fill: true,
            tension: .2,
            pointRadius: 5,
            pointHoverRadius: 7,
            borderWidth: 3
          }]
        : ready.map((c, i) => ({
            label: NAMES[c.id],
            data: green[i].series.map(r => r.green_cover_pct),
            borderColor: CITY_COLORS[c.id],
            tension: .2,
            pointRadius: 3,
            borderWidth: 2
          }));

      chart('cGreen', {
        type: 'line', data: { labels: gy, datasets: greenDatasets },
        options: { plugins: { legend: { position: 'bottom', display: true } }, scales: { y: { title: { display: true, text: '%' } } } }
      });

      // Vulnerability chart: filter to active city if selected
      const targetVuln = isSingle ? [vuln[ready.findIndex(c => c.id === selCity)]].filter(Boolean) : vuln;
      chart('cVuln', {
        type: 'doughnut', data: {
          labels: classes,
          datasets: [{
            data: classes.map(cl => targetVuln.reduce((s, v) => s + (v.class_counts[cl] || 0), 0)),
            backgroundColor: classes.map(cl => CLASS_COLORS[cl])
          }]
        },
        options: { plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } } }
      });

      // map initialization (Google Earth Satellite Hybrid + crisp city boundaries, no color fill)
      const map = makeMap('ovMap', 'hybrid');
      const group = L.featureGroup().addTo(map);
      const bounds = await Promise.all(ready.map(c => api(`/cities/${c.id}/boundary`)));

      bounds.forEach((b, i) => {
        const c = k.find(x => x.city === ready[i].id);
        const cid = ready[i].id;
        const isCurrentCity = isSingle && selCity === cid;
        const strokeColor = CITY_COLORS[cid] || '#ef4444';

        const lyr = L.geoJSON(b, {
          style: { color: strokeColor, weight: isCurrentCity ? 3 : 2, fill: false }
        }).bindPopup(`
          <div class="text-xs p-1">
            <h4 class="font-bold text-sm text-slate-800 border-b pb-1 mb-1.5 flex items-center gap-1.5">
              <i class="fa-solid fa-satellite text-blue-600"></i> ${NAMES[cid]}
            </h4>
            <div class="space-y-1 text-slate-600">
              <div><b>Mean LST:</b> <span class="font-bold text-red-600">${fx(c?.mean_lst_c, 1)} °C</span></div>
              <div><b>Green Cover:</b> <span class="font-bold text-emerald-600">${fx(c?.green_cover_pct, 1)}%</span></div>
              <div><b>Built-up:</b> ${fx(c?.built_up_pct, 1)}%</div>
              <div><b>Grid Cells:</b> ${c?.n_cells || '–'}</div>
              <div><b>Area:</b> ${ready[i].area_km2} km²</div>
            </div>
          </div>
        `).addTo(group);
      });

      all.forEach(c => {
        const summary = k.find(x => x.city === c.id);
        const isCurrentCity = isSingle && selCity === c.id;
        const marker = L.circleMarker([c.center.lat, c.center.lon], {
          radius: isCurrentCity ? 9 : 6.5,
          color: isCurrentCity ? '#047857' : CITY_COLORS[c.id],
          weight: isCurrentCity ? 3 : 2,
          fillColor: CITY_COLORS[c.id],
          fillOpacity: 0.95,
        }).addTo(group);
        marker.bindTooltip(c.name, { permanent: true, direction: 'top', offset: [0, -8], className: 'city-label' });
        marker.bindPopup(c.boundary_available
          ? `<b>${c.name}</b><br>Mean LST: ${fx(summary?.mean_lst_c, 1)} °C<br>Green cover: ${fx(summary?.green_cover_pct, 1)}%`
          : `<b>${c.name}</b><br>Boundary not loaded yet`);
      });

      // View handling based on selected city
      if (isSingle && cityMap[selCity]) {
        map.setView([cityMap[selCity].center.lat, cityMap[selCity].center.lon], selCity === 'delhi' ? 10 : 11);
      } else {
        try {
          map.fitBounds(group.getBounds().pad(0.12));
        } catch {
          map.setView([20.5937, 78.9629], 5);
        }
      }
    };
    await draw();
  } catch (e) { main.innerHTML = UI.error(e); }
})();
