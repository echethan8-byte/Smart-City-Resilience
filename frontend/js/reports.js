(async () => {
  const main = Shell.mount('reports');
  if (!main) return;
  main.innerHTML = UI.loading();
  try {
    const { ready } = await loadCities();
    let city = Sel.get('city', ready[0].id); if (!ready.find(c => c.id === city)) city = ready[0].id;
    const yearOpts = [[0, 'All Years (2015–2026)'], ...YEARS.map(y => [y, String(y)])];
    let filterCity = 'all';
    let filterYear = 'all';
    let filterFmt = 'all';
    main.innerHTML = `${UI.pageTitle('fa-file-lines', 'Reports & Downloads', 'Generate city reports (HTML / JSON) or the full cell-level table (CSV) for a single year or all years')}
      ${UI.card('Generate a report', `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:16px;align-items:end;">
          ${UI.select('rc', 'City', ready.map(c => [c.id, c.name]), city)}
          ${UI.select('ry', 'Year', yearOpts, 0)}
          ${UI.select('rf', 'Format', [['csv', 'CSV – all cells + vulnerability'], ['html', 'HTML report'], ['json', 'JSON summary']], 'csv')}
          <div>
            <button id="gen" class="w-full inline-flex items-center justify-center rounded-lg text-white text-xs font-bold shadow-sm transition hover:opacity-95" style="background-color:#047857;color:#ffffff;padding:9px 16px;gap:8px;white-space:nowrap;">
              <i class="fa-solid fa-file-circle-plus shrink-0"></i><span>Generate</span>
            </button>
          </div>
        </div>
        <div id="msg" class="mt-2 text-xs"></div>`)}
      <div id="list">${UI.loading()}</div>`;
    const load = async () => {
      try {
        const rs = await api('/reports');
        const rows = rs.filter(r =>
          (filterCity === 'all' || r.city === filterCity) &&
          (filterYear === 'all' || String(r.year) === String(filterYear)) &&
          (filterFmt === 'all' || r.format === filterFmt)
        );
        const filterCtrl = `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
          <select id="rfCity" class="rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700" style="padding:4px 8px;">
            <option value="all" ${filterCity === 'all' ? 'selected' : ''}>All Cities (${rs.length})</option>
            ${ready.map(c => `<option value="${esc(c.id)}" ${filterCity === c.id ? 'selected' : ''}>${esc(c.name)} (${rs.filter(r => r.city === c.id).length})</option>`).join('')}
          </select>
          <select id="rfYear" class="rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700" style="padding:4px 8px;">
            <option value="all" ${filterYear === 'all' ? 'selected' : ''}>All Years Filter</option>
            <option value="0" ${filterYear === '0' ? 'selected' : ''}>All Years (2015–2026)</option>
            ${YEARS.map(y => `<option value="${y}" ${String(filterYear) === String(y) ? 'selected' : ''}>${y}</option>`).join('')}
          </select>
          <select id="rfFmt" class="rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700" style="padding:4px 8px;">
            <option value="all" ${filterFmt === 'all' ? 'selected' : ''}>All Formats</option>
            <option value="csv" ${filterFmt === 'csv' ? 'selected' : ''}>CSV</option>
            <option value="html" ${filterFmt === 'html' ? 'selected' : ''}>HTML</option>
            <option value="json" ${filterFmt === 'json' ? 'selected' : ''}>JSON</option>
          </select>
        </div>`;
        $('#list').innerHTML = UI.card('Your reports', rows.length ? UI.table(['Created', 'City', 'Year', 'Format', ''], rows.map(r => {
          const yrText = r.year === 0 ? 'All Years (2015–2026)' : r.year;
          const fnTag = r.year === 0 ? 'all_years' : r.year;
          return [new Date(r.created_at).toLocaleString(), NAMES[r.city] || esc(r.city), yrText, r.format.toUpperCase(),
            `<button data-id="${esc(r.id)}" data-n="${esc(r.city)}_${fnTag}.${esc(r.format)}" class="dl inline-flex items-center text-emerald-700 font-bold hover:underline" style="gap:6px;white-space:nowrap;padding:4px 8px;border-radius:6px;background-color:#ecfdf5;"><i class="fa-solid fa-download shrink-0"></i><span>Download</span></button>`];
        })) : '<p class="text-sm text-slate-500">No reports match this filter yet — click Generate above.</p>', '', filterCtrl);
        if ($('#rfCity')) $('#rfCity').onchange = e => { filterCity = e.target.value; load(); };
        if ($('#rfYear')) $('#rfYear').onchange = e => { filterYear = e.target.value; load(); };
        if ($('#rfFmt')) $('#rfFmt').onchange = e => { filterFmt = e.target.value; load(); };
      } catch (e) { $('#list').innerHTML = UI.error(e); }
    };
    $('#rc').onchange = e => { city = e.target.value; Sel.set('city', city); filterCity = city; load(); };
    $('#ry').onchange = e => { const v = e.target.value; if (+v !== 0) Sel.set('year', v); filterYear = v; load(); };
    $('#rf').onchange = e => { filterFmt = e.target.value; load(); };
    $('#gen').onclick = async () => {
      $('#msg').textContent = 'Generating…';
      try { await api('/reports', { method: 'POST', body: { city: $('#rc').value, year: +$('#ry').value, format: $('#rf').value } }); $('#msg').innerHTML = '<span class="text-emerald-700 font-semibold">Report created — click Download below.</span>'; load(); }
      catch (e) { $('#msg').innerHTML = `<span class="text-red-700">${esc(e.message)}</span>`; }
    };
    main.onclick = async e => {
      const b = e.target.closest('.dl'); if (!b) return;
      try { const blob = await api(`/reports/${b.dataset.id}/download`, { blob: true });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = b.dataset.n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
      catch (err) { $('#msg').innerHTML = `<span class="text-red-700">${esc(err.message)}</span>`; }
    };
    load();
  } catch (e) { main.innerHTML = UI.error(e); }
})();
