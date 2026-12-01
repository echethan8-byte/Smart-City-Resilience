(async () => {
  const main = Shell.mount('policy');
  if (!main) return;
  main.innerHTML = UI.loading();
  try {
    const [{ ready }, ivs] = await Promise.all([loadCities(), api('/policy/interventions')]);
    let selCity = Sel.get('city', 'all');
    const fmtType = t => String(t || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

    const evaluateId = async (iid) => {
      const out = $('#result');
      if (!out || !iid) return;
      out.innerHTML = UI.loading('Matching controls and estimating effects…');
      try {
        const r = await api(`/policy/interventions/${encodeURIComponent(iid)}/evaluate`);
        const iv = r.intervention, ef = r.effects;
        const rows = Object.entries(ef).map(([v, x]) => [
          `<b>${VAR_LABEL[v] || v}</b>`, signed(x.treated_change, 3), signed(x.control_change, 3),
          `<b>${signed(x.att, 3)}</b>`, `[${fx(x.ci95[0], 3)}, ${fx(x.ci95[1], 3)}]`,
          fx(x.p_value, 4), x.significant_5pct ? '<span class="text-emerald-700 font-bold">yes</span>' : 'no'
        ]);
        const pt = r.parallel_trends_pre_period;
        const kpis = [
          ['Treated cells', r.n_treated_cells],
          ['Matched controls', r.n_control_cells],
          ['LST effect (ATT)', signed(ef.lst.att, 2) + ' °C'],
          ['NDVI effect (ATT)', signed(ef.ndvi.att, 4)]
        ];
        out.innerHTML = `<div class="space-y-3.5 mt-3.5">${UI.banner(r.data_source)}
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            ${UI.card(`${esc(iv.name)} – ${NAMES[iv.city] || esc(iv.city)}`,
              `<div id="pmap" class="map" style="height:300px"></div>
               <div class="mt-2.5 flex flex-wrap gap-3 text-[11px] text-slate-600">
                 <span><i class="fa-solid fa-circle text-emerald-600 mr-1"></i>Treated (${iv.radius_km} km)</span>
                 <span><i class="fa-regular fa-circle text-amber-500 mr-1"></i>Spillover buffer (${iv.radius_km * 2} km)</span>
                 <span><i class="fa-solid fa-location-dot text-blue-600 mr-1"></i>Matched controls</span>
               </div>
               <p class="text-[11px] text-slate-500 mt-1.5"><b>Source:</b> ${esc(iv.source || '—')} &bull; <b>Status:</b> ${esc(fmtType(iv.status || 'completed'))}</p>`, 'lg:col-span-5')}
            <div class="lg:col-span-7 space-y-3.5">
              ${UI.card('Estimated effect (difference-in-differences)', `<div class="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-3 text-center">
                ${kpis.map(([l, v]) => `<div class="rounded-lg bg-slate-50 border border-slate-200 p-2"><p class="text-[10px] text-slate-500 font-semibold">${l}</p><p class="text-lg font-black">${v}</p></div>`).join('')}</div>
                ${UI.table(['Outcome', 'Δ treated', 'Δ control', 'ATT', '95% CI', 'p', 'Sig.'], rows)}
                <p class="text-[11px] text-slate-500 mt-2">Pre: ${r.pre_years[0]}–${r.pre_years.at(-1)} &bull; Implementation: ${iv.start_year} (excluded) &bull; Post: ${r.post_years[0]}–${r.post_years.at(-1)}. ${esc(r.interpretation)}</p>`)}
              ${UI.card('Treated vs matched control change', '<div class="chart-box" style="height:200px"><canvas id="cAtt"></canvas></div>')}
            </div></div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            ${UI.card('Covariate balance (pre-period)', UI.table(['Variable', 'Treated', 'Matched control', 'All candidates'], Object.entries(r.covariate_balance).map(([v, x]) => [VAR_LABEL[v] || v, fx(x.treated_pre_mean, 3), fx(x.matched_control_pre_mean, 3), fx(x.all_pool_pre_mean, 3)])))}
            ${UI.card('Parallel-trends check & caveats', `${pt ? `<p class="text-xs mb-2">Pre-period LST slope: treated <b>${signed(pt.treated_pre_slope, 3)}</b> vs control <b>${signed(pt.control_pre_slope, 3)}</b> °C/yr (gap ${signed(pt.slope_gap, 3)}). A large gap means the DiD estimate is unreliable.</p>` : '<p class="text-xs mb-2">Too few pre-period years for a trend check.</p>'}<p class="text-[11px] text-slate-500">${esc(r.caveat)}</p>`)}
          </div></div>`;
        chart('cAtt', { type: 'bar', data: { labels: Object.keys(ef).map(v => VAR_LABEL[v] || v), datasets: [{ label: 'Treated', data: Object.values(ef).map(x => x.treated_change), backgroundColor: '#059669' }, { label: 'Matched control', data: Object.values(ef).map(x => x.control_change), backgroundColor: '#94a3b8' }] }, options: { plugins: { legend: { position: 'bottom' } } } });
        const map = makeMap('pmap'); const bnd = await api(`/cities/${iv.city}/boundary`);
        map.fitBounds(L.geoJSON(bnd).getBounds());
        L.geoJSON(bnd, { style: boundaryStyle }).addTo(map);
        L.circle([iv.lat, iv.lon], { radius: iv.radius_km * 2000, color: '#f59e0b', weight: 1.5, dashArray: '5,5', fill: false }).bindTooltip('Spillover buffer (2× radius)').addTo(map);
        L.circle([iv.lat, iv.lon], { radius: iv.radius_km * 1000, color: '#059669', fillOpacity: .22 }).bindTooltip(iv.name).addTo(map);
        (r.treated_points || []).forEach(p => L.circleMarker([p.lat, p.lon], { radius: 5, color: '#065f46', fillColor: '#10b981', fillOpacity: 0.9, weight: 1.5 }).bindTooltip(`Treated: ${p.cell_id}`).addTo(map));
        (r.control_points || []).forEach(p => L.circleMarker([p.lat, p.lon], { radius: 5, color: '#1e40af', fillColor: '#3b82f6', fillOpacity: 0.9, weight: 1.5 }).bindTooltip(`Matched control: ${p.cell_id}`).addTo(map));
      } catch (err) { out.innerHTML = UI.error(err); }
    };

    const render = () => {
      const filtered = selCity === 'all' ? ivs : ivs.filter(v => v.city === selCity);
      main.innerHTML = `
        <div class="flex flex-wrap items-end justify-between gap-3">
          ${UI.pageTitle('fa-clipboard-check', 'Policy Impact Evaluation', 'Matched-control difference-in-differences around each intervention')}
          <div class="flex gap-3">
            ${UI.select('citySel', 'City Filter', [['all', 'All Cities'], ...ready.map(c => [c.id, c.name])], selCity)}
          </div>
        </div>
        <div class="rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold px-3 py-2">
          <i class="fa-solid fa-circle-check text-emerald-600 mr-2"></i>Verified urban resilience programmes loaded from <code>policy_analysis/intervention_database.csv</code> (${filtered.length} shown).
        </div>
        ${UI.card(selCity === 'all' ? `All Interventions (${filtered.length})` : `${NAMES[selCity]} Interventions (${filtered.length})`,
          UI.table(['ID', 'City', 'Name', 'Type', 'Start', 'Radius', 'Status', 'Source', ''], filtered.map(v => [
            `<b>${esc(v.intervention_id)}</b>`,
            NAMES[v.city] || esc(v.city),
            esc(v.name),
            esc(fmtType(v.type)),
            v.start_year,
            `${v.radius_km} km`,
            `<span class="inline-block rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5">${esc(fmtType(v.status || 'completed'))}</span>`,
            `<span class="text-[11px] text-slate-600">${esc(v.source || '—')}</span>`,
            `<button data-id="${esc(v.intervention_id)}" class="ev rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold px-3 py-1">Evaluate</button>`
          ])))}
        <div id="result"></div>`;

      $('#citySel').onchange = e => {
        selCity = e.target.value;
        Sel.set('city', selCity);
        render();
      };
      if (filtered.length) evaluateId(filtered[0].intervention_id);
    };

    render();
    main.onclick = async e => {
      const b = e.target.closest('.ev'); if (!b) return;
      const out = $('#result');
      out.scrollIntoView({ behavior: 'smooth' });
      await evaluateId(b.dataset.id);
    };
  } catch (e) { main.innerHTML = UI.error(e); }
})();
