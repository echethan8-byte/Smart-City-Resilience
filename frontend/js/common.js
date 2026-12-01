/* Shared helpers: API client, auth, formatting, charts, maps. */
const API = '/api/v1';
const Auth = {
  token: () => {
    try {
      const t = localStorage.getItem('prj20_token');
      return (t && t !== 'undefined' && t !== 'null' && t.trim() !== '') ? t : null;
    } catch (e) {
      return null;
    }
  },
  user: () => {
    try {
      return JSON.parse(localStorage.getItem('prj20_user'));
    } catch (e) {
      return null;
    }
  },
  save(j) {
    try {
      if (j && j.access_token) localStorage.setItem('prj20_token', j.access_token);
      if (j && j.user) localStorage.setItem('prj20_user', JSON.stringify(j.user));
    } catch (e) {}
  },
  logout() {
    try {
      localStorage.removeItem('prj20_token');
      localStorage.removeItem('prj20_user');
    } catch (e) {}
    location.replace('/app/login.html');
    return false;
  },
  require() {
    if (!Auth.token()) {
      location.replace('/app/login.html');
      return false;
    }
    return true;
  },
};

async function api(path, opts = {}) {
  const r = await fetch(API + path, {
    ...opts,
    headers: { ...(opts.body && !(opts.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
               Authorization: 'Bearer ' + Auth.token(), ...(opts.headers || {}) },
    body: opts.body && typeof opts.body !== 'string' && !(opts.body instanceof FormData) ? JSON.stringify(opts.body) : opts.body,
  });
  if (r.status === 401) { Auth.logout(); throw new Error('Session expired'); }
  if (opts.blob && r.ok) return r.blob();
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const d = j.detail;
    throw new Error(typeof d === 'string' ? d : Array.isArray(d) ? d.map(x => x.msg).join('; ') : `Request failed (${r.status})`);
  }
  return j;
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fx = (n, d = 2) => (n === null || n === undefined || Number.isNaN(+n)) ? '–' : (+n).toFixed(d);
const signed = (n, d = 2) => (n > 0 ? '+' : '') + fx(n, d);
const $ = (s, r = document) => r.querySelector(s);
const NAMES = { delhi: 'Delhi', bengaluru: 'Bengaluru', pune: 'Pune' };
const CITY_COLORS = { delhi: '#b91c1c', bengaluru: '#047857', pune: '#1d4ed8' };
const VAR_LABEL = { ndvi: 'NDVI', ndbi: 'NDBI', ndwi: 'NDWI', lst: 'LST (°C)', suhi: 'SUHI (°C)', lulc: 'LULC' };

/* ---------- UI snippets (design-system classes) ---------- */
const UI = {
  card: (title, body, cls = '', right = '') => `<section class="bg-white rounded-xl shadow-sm border border-slate-200 p-4 ${cls}">
    ${title ? `<div class="flex items-center justify-between mb-3"><h3 class="text-sm font-bold text-slate-800">${title}</h3>${right}</div>` : ''}${body}</section>`,
  kpi: (icon, label, value, sub = '', tone = 'emerald') => {
    const T = {
      emerald: { border: '#059669', grad: 'linear-gradient(135deg,#10b981,#047857)', bg: 'linear-gradient(180deg,#f0fdf4 0%,#ffffff 60%)', val: '#065f46', pill: '#dcfce7', pillTxt: '#166534' },
      red: { border: '#dc2626', grad: 'linear-gradient(135deg,#ef4444,#b91c1c)', bg: 'linear-gradient(180deg,#fef2f2 0%,#ffffff 60%)', val: '#991b1b', pill: '#fee2e2', pillTxt: '#991b1b' },
      slate: { border: '#475569', grad: 'linear-gradient(135deg,#64748b,#334155)', bg: 'linear-gradient(180deg,#f8fafc 0%,#ffffff 60%)', val: '#1e293b', pill: '#e2e8f0', pillTxt: '#334155' },
      orange: { border: '#ea580c', grad: 'linear-gradient(135deg,#f97316,#c2410c)', bg: 'linear-gradient(180deg,#fff7ed 0%,#ffffff 60%)', val: '#9a3412', pill: '#ffedd5', pillTxt: '#9a3412' },
    }[tone] || { border: '#059669', grad: 'linear-gradient(135deg,#10b981,#047857)', bg: '#ffffff', val: '#0f172a', pill: '#f1f5f9', pillTxt: '#334155' };
    return `<div class="rounded-xl border border-slate-200 shadow-sm p-4 flex items-center justify-between transition hover:shadow-md" style="background:${T.bg};border-top:4px solid ${T.border};">
      <div class="rounded-full text-white flex items-center justify-center shrink-0 shadow-md" style="width:48px;height:48px;border-radius:9999px;background:${T.grad};font-size:18px;"><i class="fa-solid ${icon}"></i></div>
      <div class="text-right" style="min-width:0;">
        <p class="text-xs font-bold text-slate-600">${label}</p>
        <p class="text-2xl font-black tracking-tight my-0.5" style="color:${T.val};">${value}</p>
        ${sub ? `<span class="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full" style="background:${T.pill};color:${T.pillTxt};">${sub}</span>` : ''}
      </div>
    </div>`;
  },
  table: (heads, rows, cls = '') => `<div class="overflow-x-auto"><table class="w-full text-xs ${cls}"><thead><tr class="text-left text-slate-500 border-b border-slate-200">${heads.map(h => `<th class="py-1.5 pr-3 font-semibold">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr class="border-b border-slate-100">${r.map(c => `<td class="py-1.5 pr-3">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
  select: (id, label, options, value) => `<label class="flex flex-col text-xs font-semibold text-slate-500" style="display:flex;flex-direction:column;gap:4px;"><span>${label}</span>
    <select id="${id}" class="rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 focus:ring-2 focus:ring-emerald-500" style="padding:6px 10px;min-width:120px;">
    ${options.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`,
  loading: (msg = 'Loading…') => `<div class="flex items-center gap-2 text-sm text-slate-500 p-6"><i class="fa-solid fa-circle-notch fa-spin"></i>${msg}</div>`,
  error: e => `<div class="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"><i class="fa-solid fa-triangle-exclamation mr-2"></i>${esc(e.message || e)}</div>`,
  banner: ds => ds === 'observed'
    ? `<div class="rounded-xl bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 border border-emerald-300 text-emerald-950 text-xs font-semibold px-4 py-2.5 flex items-center justify-between shadow-xs mb-1">
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <span><b>Google Earth Engine Live Observations Connected</b> (Landsat 5/7/8/9 Surface Temperature &amp; Reflectance)</span>
        </div>
        <span class="px-2 py-0.5 rounded bg-emerald-200 text-emerald-900 text-[10px] font-bold">Live Data Connected</span>
      </div>`
    : `<div class="rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold px-3 py-2"><i class="fa-solid fa-flask mr-2"></i>Demo data: these figures are synthetic (generated inside the real city boundary). Add <code>data/features/&lt;city&gt;_features.csv</code> to use real data.</div>`,
  pageTitle: (icon, title, sub) => `<div class="flex items-center gap-3"><div class="w-1.5 h-8 bg-emerald-600 rounded-full"></div><div><h2 class="text-xl font-bold text-slate-800 leading-tight"><i class="fa-solid ${icon} text-emerald-700 mr-2"></i>${title}</h2><p class="text-xs text-slate-500">${sub}</p></div></div>`,
};

/* ---------- selection state (city / year) shared across pages ---------- */
const Sel = {
  get(k, d) { return localStorage.getItem('prj20_' + k) || d; },
  set(k, v) { localStorage.setItem('prj20_' + k, v); },
};
async function loadCities() {
  const all = await api('/cities');
  return { all, ready: all.filter(c => c.boundary_available) };
}
const YEARS = Array.from({ length: 12 }, (_, i) => 2026 - i);   // 2015-2026, matches config.yaml

/* ---------- charts ---------- */
const _charts = {};
function chart(id, cfg) {
  if (_charts[id]) _charts[id].destroy();
  const el = document.getElementById(id);
  if (!el) return;
  cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false }, cfg.options || {});
  _charts[id] = new Chart(el.getContext('2d'), cfg);
  return _charts[id];
}

/* ---------- maps ---------- */
const RAMPS = {
  green: ['#f7fcb9', '#addd8e', '#41ab5d', '#006837', '#003d1f'],
  heat: ['#ffffb2', '#fecc5c', '#fd8d3c', '#e31a1c', '#800026'],
  built: ['#f1eef6', '#d7b5d8', '#df65b0', '#dd1c77', '#980043'],
  water: ['#f7fbff', '#c6dbef', '#6baed6', '#2171b5', '#08306b'],
};
const RAMP_FOR = { ndvi: 'green', lst: 'heat', suhi: 'heat', ndbi: 'built', ndwi: 'water' };
const LULC_COLORS = { 1: '#6b7280', 2: '#065f46', 3: '#2563eb', 4: '#d6b36a', 5: '#86efac' };
const LULC_NAMES = { 1: 'Built-up', 2: 'Dense vegetation', 3: 'Water', 4: 'Barren / sparse', 5: 'Cropland / grass' };
const CLASS_COLORS = {
  'hot_99': '#7f1d1d', 'hot_95': '#dc2626', 'hot_90': '#fb923c', 'not_significant': '#e5e7eb',
  'cold_90': '#93c5fd', 'cold_95': '#3b82f6', 'cold_99': '#1e3a8a',
  'Very low': '#bbf7d0', 'Low': '#86efac', 'Moderate': '#fde047', 'High': '#fb923c', 'Very high': '#b91c1c',
};
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function rampColor(name, t) {
  const r = RAMPS[name], x = Math.min(1, Math.max(0, t)) * (r.length - 1), i = Math.min(Math.floor(x), r.length - 2), f = x - i;
  const a = hex(r[i]), b = hex(r[i + 1]);
  return '#' + a.map((v, k) => Math.round(v + (b[k] - v) * f).toString(16).padStart(2, '0')).join('');
}
function makeMap(elId, defaultLayer = 'hybrid') {
  const el = document.getElementById(elId);
  if (!el) return null;
  if (el._map) {
    try { el._map.remove(); } catch (e) { }
    el._map = null;
  }
  el._leaflet_id = null;
  const map = L.map(el, { zoomControl: true, attributionControl: true });
  el._map = map;

  const googleRoad = L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    attribution: '© Google Earth Engine / Maps'
  });
  const googleTerrain = L.tileLayer('https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    attribution: '© Google Earth Engine / Terrain'
  });
  const googleHybrid = L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    attribution: '© Google Earth / Satellite'
  });
  const googleSat = L.tileLayer('https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    attribution: '© Google Earth Satellite Pure'
  });
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>'
  });

  // Default basemap
  (defaultLayer === 'road' ? googleRoad : googleHybrid).addTo(map);

  L.control.layers({
    'Google Earth (Satellite)': googleHybrid,
    'Google Earth (Map)': googleRoad,
    'Google Earth (Terrain)': googleTerrain,
    'Google Earth (Pure Sat)': googleSat,
    'OpenStreetMap': osm
  }, null, { position: 'topright' }).addTo(map);

  return map;
}
function legendControl(map, html) {
  const c = L.control({ position: 'bottomright' });
  c.onAdd = () => { const d = L.DomUtil.create('div'); d.className = 'bg-white/95 rounded-lg shadow p-2 text-[11px] leading-snug'; d.innerHTML = html; return d; };
  c.addTo(map); return c;
}
function rampLegend(name, lo, hi, title) {
  return `<b>${title}</b><div style="background:linear-gradient(90deg,${RAMPS[name].join(',')});height:8px;width:150px;border-radius:4px;margin:4px 0"></div>
  <div class="flex justify-between"><span>${fx(lo, 2)}</span><span>${fx(hi, 2)}</span></div>`;
}
function catLegend(items) {
  return items.map(([c, t]) => `<div><span style="display:inline-block;width:10px;height:10px;background:${c};border-radius:2px;margin-right:5px"></span>${esc(t)}</div>`).join('');
}
const boundaryStyle = { color: '#064e3b', weight: 2, fill: false };
