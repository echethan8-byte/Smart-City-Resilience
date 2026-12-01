(async () => {
  const main = Shell.mount('earthengine');
  if (!main) return;
  main.innerHTML = UI.loading();

  try {
    const [{ ready, all }, scriptData, sources] = await Promise.all([
      loadCities(),
      api('/satellite/script').catch(() => ({ code: '// Unable to load script' })),
      api('/satellite/sources').catch(() => []),
    ]);

    const GEE_ASSETS = {
      bengaluru: 'projects/paytm-509107/assets/BANGALORE',
      delhi: 'projects/paytm-509107/assets/Delhi_Boundary',
      pune: 'projects/paytm-509107/assets/PUNE',
    };
    const GEE_LAYERS = [
      ['ndvi', 'NDVI – Vegetation', 'fa-leaf'],
      ['lst', 'LST – Temperature', 'fa-temperature-half'],
      ['ndbi', 'NDBI – Built-up', 'fa-building'],
      ['ndwi', 'NDWI – Water', 'fa-droplet'],
      ['suhi', 'SUHI – Heat island', 'fa-fire'],
      ['lulc', 'LULC – Land cover', 'fa-layer-group'],
      ['hot', 'Hotspots (Gi*)', 'fa-crosshairs'],
    ];
    let selCity = Sel.get('city', 'all');
    let year = +Sel.get('year', YEARS[0]);
    if (!YEARS.includes(year)) year = YEARS[0];
    let mapLayer = Sel.get('gee_layer', 'lst');

    const render = async () => {
      const coverages = await Promise.all(
        ready.map(c => api(`/satellite/${c.id}/coverage`).catch(err => ({ data_source: 'unknown', rows: 0 })))
      );

      main.innerHTML = `
      <!-- Interactive Satellite Map (Full Width) -->
      <section>
        ${UI.card('Google Earth Satellite Basemap & Layers', `
          <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">
            <div class="flex flex-wrap items-center gap-1 text-xs" style="display:flex;flex-wrap:wrap;gap:6px;">
              <button data-city="all" class="gee-city px-2.5 py-1 rounded-md text-xs font-semibold border transition ${selCity === 'all' ? 'font-bold shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'}" ${selCity === 'all' ? 'style="background-color:#1e293b;color:#ffffff;border-color:#1e293b;"' : ''}>All</button>
              ${ready.map(c => {
                const act = selCity === c.id;
                const bg = c.id === 'delhi' ? '#b91c1c' : c.id === 'bengaluru' ? '#047857' : '#1d4ed8';
                return `<button data-city="${c.id}" class="gee-city px-2.5 py-1 rounded-md text-xs font-semibold border transition ${act ? 'font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'}" ${act ? `style="background-color:${bg};color:#ffffff;border-color:${bg};"` : ''}>${esc(c.name)}</button>`;
              }).join('')}
            </div>
            <select id="geeYearSel" class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800" style="padding:4px 8px;">
              ${YEARS.map(y => `<option value="${y}" ${y === year ? 'selected' : ''}>${y}</option>`).join('')}
            </select>
          </div>
          <div class="flex flex-wrap gap-1.5 mb-2.5" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
            ${GEE_LAYERS.map(([key, label, icon]) => {
              const act = key === mapLayer;
              return `<button data-layer="${key}" class="gee-tab rounded-lg border px-2 py-1 text-[11px] font-bold flex items-center gap-1.5 transition ${act ? 'shadow-xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'}" style="gap:6px;padding:5px 10px;${act ? 'background-color:#047857;color:#ffffff;border-color:#047857;' : ''}"><i class="fa-solid ${icon}"></i><span>${label}</span></button>`;
            }).join('')}
          </div>
          <div id="geeMap" class="map" style="height:560px;"></div>
        `)}
      </section>
      `;

      // Copy script button
      if ($('#copyScriptBtn')) {
        $('#copyScriptBtn').onclick = () => {
          navigator.clipboard.writeText(scriptData.code || '');
          const btn = $('#copyScriptBtn');
          btn.innerHTML = '<i class="fa-solid fa-check text-emerald-600"></i> Copied!';
          setTimeout(() => { btn.innerHTML = '<i class="fa-solid fa-copy"></i> Copy Script'; }, 2000);
        };
      }

      // File upload handlers
      document.querySelectorAll('.file-input').forEach(input => {
        input.onchange = async e => {
          const file = e.target.files[0];
          if (!file) return;
          const city = input.dataset.city;
          const fd = new FormData();
          fd.append('file', file);
          try {
            await api(`/satellite/${city}/features`, { method: 'POST', body: fd });
            render();
          } catch (err) {
            alert('Upload failed: ' + (err.message || err));
          }
        };
      });

      // Revert handlers
      document.querySelectorAll('.revert-btn').forEach(btn => {
        btn.onclick = async () => {
          if (!confirm(`Revert ${btn.dataset.city} to synthetic demo data?`)) return;
          try {
            await api(`/satellite/${btn.dataset.city}/features`, { method: 'DELETE' });
            render();
          } catch (err) {
            alert('Failed: ' + (err.message || err));
          }
        };
      });

      // City / Year / Layer handlers
      document.querySelectorAll('.gee-city').forEach(btn => {
        btn.onclick = () => { selCity = btn.dataset.city; Sel.set('city', selCity); render(); };
      });
      if ($('#geeYearSel')) {
        $('#geeYearSel').onchange = e => { year = +e.target.value; Sel.set('year', year); render(); };
      }
      document.querySelectorAll('.gee-tab').forEach(btn => {
        btn.onclick = () => { mapLayer = btn.dataset.layer; Sel.set('gee_layer', mapLayer); render(); };
      });

      // Interactive Map with GEE Layer Overlay
      const map = makeMap('geeMap', 'road');
      const group = L.featureGroup().addTo(map);
      const isSingle = selCity !== 'all' && ready.some(c => c.id === selCity);
      const targetCities = isSingle ? ready.filter(c => c.id === selCity) : ready;
      const layerEndpoint = cid => mapLayer === 'hot'
        ? `/spatial/${cid}/hotspots?year=${year}&variable=lst`
        : `/spatial/${cid}/layer?index=${mapLayer === 'lulc' ? 'ndvi' : mapLayer}&year=${year}`;

      const [boundaries, layerData] = await Promise.all([
        Promise.all(ready.map(c => api(`/cities/${c.id}/boundary`))),
        Promise.all(targetCities.map(c => api(layerEndpoint(c.id)).catch(() => null))),
      ]);

      const lstRamp = ['#bae6fd', '#fef08a', '#fdba74', '#fb923c', '#f97316', '#dc2626'];
      const lstColor = t => {
        const x = Math.min(1, Math.max(0, t)) * (lstRamp.length - 1);
        const idx = Math.min(Math.floor(x), lstRamp.length - 2), f = x - idx;
        const a = hex(lstRamp[idx]), b = hex(lstRamp[idx + 1]);
        return '#' + a.map((v, k) => Math.round(v + (b[k] - v) * f).toString(16).padStart(2, '0')).join('');
      };

      let minVal = Infinity, maxVal = -Infinity;
      if (mapLayer !== 'hot' && mapLayer !== 'lulc') {
        layerData.forEach(g => {
          if (!g || !g.features) return;
          g.features.forEach(f => {
            const v = f.properties.value;
            if (v < minVal) minVal = v;
            if (v > maxVal) maxVal = v;
          });
        });
      }

      layerData.forEach(g => {
        if (!g || !g.features) return;
        if (mapLayer === 'hot') {
          L.geoJSON(g, {
            style: f => ({ stroke: false, fillColor: CLASS_COLORS[f.properties.class], fillOpacity: 0.8 }),
            onEachFeature: (f, l) => l.bindTooltip(`z=${f.properties.z} (${f.properties.class.replace('_', ' ')})<br>LST ${fx(f.properties.value, 1)} °C`)
          }).addTo(group);
        } else if (mapLayer === 'lulc') {
          L.geoJSON(g, {
            style: f => ({ stroke: false, fillColor: LULC_COLORS[f.properties.lulc], fillOpacity: 0.85 }),
            onEachFeature: (f, l) => l.bindTooltip(LULC_NAMES[f.properties.lulc])
          }).addTo(group);
        } else {
          const lo = minVal, hi = maxVal;
          L.geoJSON(g, {
            style: f => {
              const t = (f.properties.value - lo) / (hi - lo || 1);
              return { stroke: false, fillColor: mapLayer === 'lst' ? lstColor(t) : rampColor(RAMP_FOR[mapLayer], t), fillOpacity: 0.8 };
            },
            onEachFeature: (f, l) => l.bindTooltip(`${VAR_LABEL[mapLayer] || mapLayer.toUpperCase()}: <b>${fx(f.properties.value, mapLayer === 'lst' || mapLayer === 'suhi' ? 1 : 3)}</b>`)
          }).addTo(group);
        }
      });

      if (mapLayer === 'hot') {
        legendControl(map, catLegend([['hot_99', 'Hot 99%'], ['hot_95', 'Hot 95%'], ['hot_90', 'Hot 90%'], ['not_significant', 'Not significant'], ['cold_90', 'Cold 90%'], ['cold_95', 'Cold 95%'], ['cold_99', 'Cold 99%']].map(([k, t]) => [CLASS_COLORS[k], t])));
      } else if (mapLayer === 'lulc') {
        legendControl(map, catLegend(Object.entries(LULC_NAMES).map(([k, t]) => [LULC_COLORS[k], t])));
      } else if (isFinite(minVal)) {
        const ramp = mapLayer === 'lst' ? lstRamp : RAMPS[RAMP_FOR[mapLayer]];
        legendControl(map, `<div class="font-bold mb-1">${VAR_LABEL[mapLayer] || mapLayer.toUpperCase()} (${year})</div><div class="h-2.5 w-32 rounded" style="background:linear-gradient(to right,${ramp.join(',')})"></div><div class="flex justify-between text-[10px] text-slate-600 mt-0.5"><span>${fx(minVal, mapLayer === 'lst' || mapLayer === 'suhi' ? 1 : 2)}</span><span>${fx(maxVal, mapLayer === 'lst' || mapLayer === 'suhi' ? 1 : 2)}</span></div>`);
      }

      boundaries.forEach((b, i) => {
        const c = ready[i];
        const act = isSingle && selCity === c.id;
        L.geoJSON(b, {
          style: { color: '#ef4444', weight: act ? 2.8 : 2, fill: false }
        }).bindPopup(`<b>${NAMES[c.id]}</b><br>GEE Asset: <code>${GEE_ASSETS[c.id]}</code>`).addTo(group);

        const marker = L.circleMarker([c.center.lat, c.center.lon], {
          radius: act ? 8 : 6.5, color: '#ffffff', weight: 2, fillColor: CITY_COLORS[c.id], fillOpacity: 1
        }).addTo(group);
        marker.bindTooltip(c.name, { permanent: true, direction: 'top', offset: [0, -6] });
      });

      if (isSingle) {
        const cObj = ready.find(c => c.id === selCity);
        map.setView([cObj.center.lat, cObj.center.lon], selCity === 'delhi' ? 10 : 11);
      } else {
        map.fitBounds(group.getBounds().pad(0.15));
      }
    };

    await render();
  } catch (e) {
    main.innerHTML = UI.error(e);
  }
})();
