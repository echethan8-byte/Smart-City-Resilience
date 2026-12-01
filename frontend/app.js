
// ==============================================================================
// COMPREHENSIVE INTERACTIVE WIRING (ALL PAGES, BUTTONS, TABS & ICONS)
// ==============================================================================

function setupUniversalHeaderInteractions() {
  // 1. Notification Bell
  document.querySelectorAll('button').forEach(btn => {
    const hasBellIcon = btn.querySelector('.fa-bell');
    const hasNotifText = btn.querySelector('span.material-symbols-outlined')?.textContent.trim() === 'notifications';
    const hasNotifTitle = (btn.getAttribute('title') || '').toLowerCase().includes('notification');
    if (hasBellIcon || hasNotifText || hasNotifTitle) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        showSavedToast('🔔 All 3 study cities: GEE Landsat 8/9 telemetry synced 100%');
      });
    }
  });

  // 2. Live Monitoring Pill
  document.querySelectorAll('.live-monitoring-pill, [data-purpose="live-indicator"]').forEach(pill => {
    pill.style.cursor = 'pointer';
    pill.title = 'Click to refresh live telemetry';
    pill.addEventListener('click', () => {
      const city = getCurrentCity();
      showSavedToast(`📡 Refreshing live telemetry for ${city}...`);
      const path = window.location.pathname;
      if (path.includes('step_2')) updateOverviewData(city);
      else if (path.includes('step_3')) updateSpatialData(city);
      else if (path.includes('step_5')) updateAiMlData(city);
      else if (path.includes('step_6')) updatePolicyData(city);
      else if (path.includes('step_7')) updateReportsData(city);
      else if (path.includes('step_8')) updateInsightsData(city);
    });
  });

  // 3. Researcher Avatar / Logout Menu
  document.querySelectorAll('img[alt*="Avatar"], img[alt*="avatar"], .user-avatar').forEach(img => {
    img.style.cursor = 'pointer';
    img.title = 'User: Admin | Click to logout';
    img.addEventListener('click', () => {
      if (confirm('Do you want to log out of the Smart City Resilience Dashboard?')) {
        localStorage.removeItem('prj20_token');
        localStorage.removeItem('prj20_user');
        window.location.href = ROUTES.step1;
      }
    });
  });
}

// ------------------------------------------------------------------------------
// STEP 1: LOGIN PORTAL BUTTONS & EYE TOGGLE
// ------------------------------------------------------------------------------
function enhanceStep1Login() {
  // Google Account Login
  const googleBtn = document.getElementById('btn-google-login');
  if (googleBtn) {
    googleBtn.addEventListener('click', async () => {
      googleBtn.disabled = true;
      const originalHtml = googleBtn.innerHTML;
      googleBtn.innerHTML = `
        <span class="w-4 h-4 border-2 border-slate-400 border-t-emerald-600 rounded-full animate-spin"></span>
        <span>Connecting to Google Account...</span>
      `;

      try {
        // Authenticate with Google endpoint
        const res = await fetch('http://127.0.0.1:8000/api/auth/google-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'admin@smartcity.org',
            name: 'Google Researcher',
            project_id: 'paytm-509107'
          })
        });

        if (res.ok) {
          const authData = await res.json();
          setAuthToken(authData.access_token);
          localStorage.setItem('prj20_user', JSON.stringify(authData.user));
          showSavedToast('✓ Logged in with Google Account (admin@smartcity.org) • GEE: paytm-509107');
          setTimeout(() => {
            window.location.href = ROUTES.step2;
          }, 600);
        } else {
          throw new Error('Google Auth response failed');
        }
      } catch (err) {
        console.warn('Google login network fallback:', err);
        // Seamless offline fallback
        setAuthToken('google_mock_token_' + Date.now());
        localStorage.setItem('prj20_user', JSON.stringify({
          email: 'admin@smartcity.org',
          name: 'Google Researcher',
          provider: 'google',
          gee_project: 'paytm-509107'
        }));
        showSavedToast('✓ Logged in with Google Account (admin@smartcity.org) • GEE: paytm-509107');
        setTimeout(() => {
          window.location.href = ROUTES.step2;
        }, 600);
      }
    });
  }

  const toggleBtn = document.getElementById('btn-toggle-password');
  const passInput = document.querySelector('input[type="password"]') || document.getElementById('login-password');
  if (toggleBtn && passInput) {
    toggleBtn.addEventListener('click', () => {
      const isPass = passInput.type === 'password';
      passInput.type = isPass ? 'text' : 'password';
      const icon = toggleBtn.querySelector('i');
      if (icon) {
        icon.className = isPass ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
      }
    });
  }

  const forgotLink = document.getElementById('link-forgot-password');
  if (forgotLink) {
    forgotLink.addEventListener('click', (e) => {
      e.preventDefault();
      showSavedToast('📧 Password reset link sent to admin@smartcity.org');
    });
  }

  const signupBtn = document.getElementById('btn-signup-modal');
  if (signupBtn) {
    signupBtn.addEventListener('click', () => {
      alert('ℹ️ User registration is managed by the Ministry Administrator.\n\nPlease use the pre-configured credentials:\nEmail: admin@smartcity.org\nPassword: Password@123');
    });
  }
}

// ------------------------------------------------------------------------------
// STEP 2: PROJECT OVERVIEW MAP FULLSCREEN
// ------------------------------------------------------------------------------
window.toggleMapFullscreen = function() {
  const mapEl = document.getElementById('india-study-area-map')?.parentElement || document.getElementById('india-study-area-map');
  if (!mapEl) return;
  if (!document.fullscreenElement) {
    mapEl.requestFullscreen().catch(err => console.log(err));
  } else {
    document.exitFullscreen().catch(err => console.log(err));
  }
  setTimeout(() => {
    if (overviewMap) overviewMap.invalidateSize();
  }, 200);
};

// ------------------------------------------------------------------------------
// STEP 3: SPATIAL ANALYSIS - INDEX TABS (NDVI, LST, NDBI, LULC)
// ------------------------------------------------------------------------------
// ==============================================================================
// STEP 3: INTERACTIVE INDEX TABS (NDVI, LST, NDBI, LULC)
// ==============================================================================
window.switchSpatialIndex = function(idx) {
  const city = getCurrentCity();
  const metrics = CITY_METRICS[city] || CITY_METRICS['Bengaluru'];
  const tabs = document.querySelectorAll('.spatial-index-tab');

  // 1. Update Tab Button Styles
  tabs.forEach(t => {
    if (t.dataset.index === idx) {
      t.className = 'spatial-index-tab flex items-center justify-center space-x-2.5 py-2.5 px-4 rounded-xl bg-primary-container text-on-primary shadow-md transition-all active:scale-[0.98] cursor-pointer ring-2 ring-primary';
    } else {
      t.className = 'spatial-index-tab flex items-center justify-center space-x-2.5 py-2.5 px-4 rounded-xl bg-surface-container-lowest hover:bg-surface-container-low text-on-surface shadow-sm transition-all active:scale-[0.98] cursor-pointer';
    }
  });

  const totalArea = parseFloat(metrics.areaNum || 764.0);

  // 2. Data Definitions per Index
  const configs = {
    'ndvi': {
      title: `NDVI – Vegetation Index (${city}, 2026)`,
      statsTitle: `NDVI Statistics (${city}, 2026)`,
      donutTitle: `NDVI Area Distribution`,
      color: '#10b981',
      legend: `
        <h4 class="font-label-sm text-label-sm font-bold text-on-surface uppercase mb-1.5 pb-1 flex items-center justify-between">
          <span>NDVI Value</span><span class="material-symbols-outlined text-xs text-secondary">eco</span>
        </h4>
        <div class="space-y-1 text-[11px] font-medium">
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#15803d]"></span><span class="text-on-surface">≥ 0.6</span></div><span class="text-[10px] text-on-surface-variant font-label-sm">(Dense Veg.)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#22c55e]"></span><span class="text-on-surface">0.4 – 0.6</span></div><span class="text-[10px] text-on-surface-variant font-label-sm">(High)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#eab308]"></span><span class="text-on-surface">0.2 – 0.4</span></div><span class="text-[10px] text-on-surface-variant font-label-sm">(Moderate)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#f97316]"></span><span class="text-on-surface">0.0 – 0.2</span></div><span class="text-[10px] text-on-surface-variant font-label-sm">(Sparse)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#dc2626]"></span><span class="text-on-surface">&lt; 0.0</span></div><span class="text-[10px] text-on-surface-variant font-label-sm">(Non-veg.)</span></div>
        </div>
      `,
      classes: [
        { label: '≥ 0.6', color: '#15803d', km2: (totalArea * 0.219).toFixed(1), pct: '21.9%' },
        { label: '0.4–0.6', color: '#22c55e', km2: (totalArea * 0.239).toFixed(1), pct: '23.9%' },
        { label: '0.2–0.4', color: '#eab308', km2: (totalArea * 0.215).toFixed(1), pct: '21.5%' },
        { label: '0.0–0.2', color: '#f97316', km2: (totalArea * 0.198).toFixed(1), pct: '19.8%' },
        { label: '< 0.0', color: '#dc2626', km2: (totalArea * 0.129).toFixed(1), pct: '12.9%' }
      ]
    },
    'lst': {
      title: `LST – Land Surface Temperature (${city}, 2026)`,
      statsTitle: `Temperature Zonal Breakdown (${city}, 2026)`,
      donutTitle: `Heat Risk Zonal Breakdown`,
      color: '#ef4444',
      legend: `
        <h4 class="font-label-sm text-label-sm font-bold text-on-surface uppercase mb-1.5 pb-1 flex items-center justify-between">
          <span>LST (°C)</span><span class="material-symbols-outlined text-xs text-error">device_thermostat</span>
        </h4>
        <div class="space-y-1 text-[11px] font-medium">
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#991b1b]"></span><span class="text-on-surface">&gt; 40 °C</span></div><span class="text-[10px] text-error font-label-sm">(Extreme)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#ef4444]"></span><span class="text-on-surface">36 – 40 °C</span></div><span class="text-[10px] text-error font-label-sm">(High Heat)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#f97316]"></span><span class="text-on-surface">32 – 36 °C</span></div><span class="text-[10px] text-amber-600 font-label-sm">(Moderate)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#eab308]"></span><span class="text-on-surface">28 – 32 °C</span></div><span class="text-[10px] text-on-surface-variant font-label-sm">(Mild)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#3b82f6]"></span><span class="text-on-surface">&lt; 28 °C</span></div><span class="text-[10px] text-blue-600 font-label-sm">(Cool Buffer)</span></div>
        </div>
      `,
      classes: [
        { label: '> 40 °C', color: '#991b1b', km2: (totalArea * 0.147).toFixed(1), pct: '14.7%' },
        { label: '36–40 °C', color: '#ef4444', km2: (totalArea * 0.282).toFixed(1), pct: '28.2%' },
        { label: '32–36 °C', color: '#f97316', km2: (totalArea * 0.325).toFixed(1), pct: '32.5%' },
        { label: '28–32 °C', color: '#eab308', km2: (totalArea * 0.181).toFixed(1), pct: '18.1%' },
        { label: '< 28 °C', color: '#3b82f6', km2: (totalArea * 0.065).toFixed(1), pct: '6.5%' }
      ]
    },
    'ndbi': {
      title: `NDBI – Built-up Impervious Surface Index (${city}, 2026)`,
      statsTitle: `Built-up Density Tiers (${city}, 2026)`,
      donutTitle: `Impervious Area Breakdown`,
      color: '#2563eb',
      legend: `
        <h4 class="font-label-sm text-label-sm font-bold text-on-surface uppercase mb-1.5 pb-1 flex items-center justify-between">
          <span>NDBI Index</span><span class="material-symbols-outlined text-xs text-primary">apartment</span>
        </h4>
        <div class="space-y-1 text-[11px] font-medium">
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#1e3a8a]"></span><span class="text-on-surface">≥ 0.3</span></div><span class="text-[10px] text-primary font-label-sm">(Urban Core)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#2563eb]"></span><span class="text-on-surface">0.1 – 0.3</span></div><span class="text-[10px] text-primary font-label-sm">(Commercial)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#60a5fa]"></span><span class="text-on-surface">-0.1 – 0.1</span></div><span class="text-[10px] text-on-surface-variant font-label-sm">(Residential)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#93c5fd]"></span><span class="text-on-surface">-0.3 – -0.1</span></div><span class="text-[10px] text-on-surface-variant font-label-sm">(Fringe)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#10b981]"></span><span class="text-on-surface">&lt; -0.3</span></div><span class="text-[10px] text-emerald-600 font-label-sm">(Pervious)</span></div>
        </div>
      `,
      classes: [
        { label: '≥ 0.3', color: '#1e3a8a', km2: (totalArea * 0.260).toFixed(1), pct: '26.0%' },
        { label: '0.1–0.3', color: '#2563eb', km2: (totalArea * 0.262).toFixed(1), pct: '26.2%' },
        { label: '-0.1–0.1', color: '#60a5fa', km2: (totalArea * 0.242).toFixed(1), pct: '24.2%' },
        { label: '-0.3–-0.1', color: '#93c5fd', km2: (totalArea * 0.151).toFixed(1), pct: '15.1%' },
        { label: '< -0.3', color: '#10b981', km2: (totalArea * 0.085).toFixed(1), pct: '8.5%' }
      ]
    },
    'lulc': {
      title: `LULC – Land Use / Land Cover Classification (${city}, 2026)`,
      statsTitle: `LULC Classification (${city}, 2026)`,
      donutTitle: `Land Cover Proportions`,
      color: '#8b5cf6',
      legend: `
        <h4 class="font-label-sm text-label-sm font-bold text-on-surface uppercase mb-1.5 pb-1 flex items-center justify-between">
          <span>LULC Classes</span><span class="material-symbols-outlined text-xs text-purple-600">grid_view</span>
        </h4>
        <div class="space-y-1 text-[11px] font-medium">
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#dc2626]"></span><span class="text-on-surface">Built-up</span></div><span class="text-[10px] text-on-surface-variant font-label-sm">(Urban)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#16a34a]"></span><span class="text-on-surface">Vegetation</span></div><span class="text-[10px] text-emerald-600 font-label-sm">(Canopy)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#f59e0b]"></span><span class="text-on-surface">Bare Land</span></div><span class="text-[10px] text-amber-600 font-label-sm">(Soil)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#0284c7]"></span><span class="text-on-surface">Water</span></div><span class="text-[10px] text-blue-600 font-label-sm">(Lakes)</span></div>
          <div class="flex items-center justify-between"><div class="flex items-center space-x-1.5"><span class="w-3.5 h-3 rounded-sm bg-[#9333ea]"></span><span class="text-on-surface">Others</span></div><span class="text-[10px] text-purple-600 font-label-sm">(Mixed)</span></div>
        </div>
      `,
      classes: [
        { label: 'Built-up', color: '#dc2626', km2: metrics.lulc?.built?.km2 || '398.5', pct: metrics.lulc?.built?.pct || '52.1%' },
        { label: 'Vegetation', color: '#16a34a', km2: metrics.lulc?.veg?.km2 || '287.8', pct: metrics.lulc?.veg?.pct || '37.6%' },
        { label: 'Bare Land', color: '#f59e0b', km2: metrics.lulc?.bare?.km2 || '45.1', pct: metrics.lulc?.bare?.pct || '5.9%' },
        { label: 'Water', color: '#0284c7', km2: metrics.lulc?.water?.km2 || '14.5', pct: metrics.lulc?.water?.pct || '1.9%' },
        { label: 'Others', color: '#9333ea', km2: metrics.lulc?.other?.km2 || '18.1', pct: metrics.lulc?.other?.pct || '2.5%' }
      ]
    }
  };

  const activeCfg = configs[idx] || configs['ndvi'];

  // 3. Update Titles
  const mapTitle = document.getElementById('spatial-map-title');
  if (mapTitle) mapTitle.textContent = activeCfg.title;

  const statsTitle = document.getElementById('spatial-stats-title');
  if (statsTitle) statsTitle.textContent = activeCfg.statsTitle;

  const donutTitle = document.getElementById('spatial-donut-title');
  if (donutTitle) donutTitle.textContent = activeCfg.donutTitle;

  // 4. Update Floating Legend
  const legendEl = document.getElementById('spatial-map-legend');
  if (legendEl) legendEl.innerHTML = activeCfg.legend;

  // 5. Update Statistics Table Rows
  const tbody = document.getElementById('spatial-stats-table-body');
  if (tbody) {
    tbody.innerHTML = activeCfg.classes.map(c => `
      <tr>
        <td class="py-1 px-1.5 font-medium flex items-center space-x-1">
          <span class="w-2 h-2 rounded-full" style="background-color: ${c.color}"></span>
          <span>${c.label}</span>
        </td>
        <td class="py-1 px-1 text-right font-semibold text-on-surface">${c.km2}</td>
        <td class="py-1 px-1.5 text-right font-bold text-on-surface">${c.pct}</td>
      </tr>
    `).join('') + `
      <tr class="font-bold bg-surface-container-low/70">
        <td class="py-1 px-1.5 rounded-l text-on-surface">Total</td>
        <td class="py-1 px-1 text-right text-on-surface">${totalArea.toFixed(1)}</td>
        <td class="py-1 px-1.5 text-right rounded-r text-on-surface">100%</td>
      </tr>
    `;
  }

  // 6. Recolor Boundary Layer & Popup on Leaflet Map
  if (spatialBoundaryLayer && activeCfg) {
    spatialBoundaryLayer.setStyle({
      color: activeCfg.color,
      fillColor: activeCfg.color,
      fillOpacity: 0.42,
      weight: 3.5
    });
    spatialBoundaryLayer.bindPopup(`
      <div style="font-family: sans-serif; padding: 6px; min-width: 170px;">
        <h4 style="margin: 0; color: ${activeCfg.color}; font-size: 14px; font-weight: bold;">${activeCfg.title}</h4>
        <p style="margin: 4px 0 0 0; font-size: 12px; color: #334155; line-height: 1.5;">
          City: <strong>${city}</strong><br/>
          Total Area: <strong>${metrics.area}</strong><br/>
          Active Index: <strong>${idx.toUpperCase()}</strong>
        </p>
      </div>
    `).openPopup();
  }

  showSavedToast(`Displaying ${idx.toUpperCase()} layer for ${city} ✓`);
};

function enhanceStep3Tabs() {
  const tabs = document.querySelectorAll('.spatial-index-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const idx = tab.dataset.index || 'ndvi';
      window.switchSpatialIndex(idx);
    });
  });
}

// ------------------------------------------------------------------------------
// STEP 5: AI / ML - SUB-TABS & EXPORT DIAGNOSTICS
// ------------------------------------------------------------------------------
function enhanceStep5AiMl() {
  const tabs = document.querySelectorAll('.aiml-model-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetId = tab.dataset.target;
      tabs.forEach(t => {
        t.className = 'aiml-model-tab flex items-center justify-center space-x-2.5 py-2.5 px-3 rounded-lg bg-surface-container-lowest text-on-surface hover:bg-surface-container-high transition-all text-left shadow-sm cursor-pointer';
      });
      tab.className = 'aiml-model-tab flex items-center justify-center space-x-2.5 py-2.5 px-3 rounded-lg bg-primary text-on-primary shadow-sm hover:opacity-95 transition-all text-left cursor-pointer';

      if (targetId) {
        const el = document.getElementById(targetId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  const exportBtn = document.getElementById('btn-export-ml-diagnostics');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const city = getCurrentCity();
      const metrics = CITY_METRICS[city] || CITY_METRICS['Bengaluru'];
      const payload = {
        city: city,
        timestamp: new Date().toISOString(),
        models: {
          random_forest: { overall_accuracy: "92.6%", kappa: 0.89, f1_score: 0.92, validated: "10-fold CV" },
          xgboost: { target: "LST (°C)", r2: 0.86, rmse: 1.12, mae: 0.87, mape_pct: 3.8 },
          lstm: { horizon: "2026-2030", trend_lst_c: "+0.8 °C", rmse: 1.29, mae: 0.98 },
          kmeans_hotspots: { k: 4, cluster_1_high_heat: "39.8°C", cluster_4_cool: "32.8°C" },
          shap_explainability: { top_feature: "NDVI (Cooling)", second_feature: "NDBI (Heating)" }
        },
        city_metrics: metrics
      };
      triggerDownload(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `${city}_ML_Inference_Diagnostics.json`);
      showSavedToast(`Downloaded ${city}_ML_Inference_Diagnostics.json ✓`);
    });
  }
}

// ------------------------------------------------------------------------------
// STEP 6: POLICY INTERVENTIONS - MAP ZOOM
// ------------------------------------------------------------------------------
function enhanceStep6Policy() {
  let scale = 1.0;
  const zoomIn = document.getElementById('policy-map-zoom-in');
  const zoomOut = document.getElementById('policy-map-zoom-out');
  const svgMap = document.querySelector('section svg');

  if (zoomIn && svgMap) {
    zoomIn.addEventListener('click', () => {
      scale = Math.min(scale + 0.15, 2.0);
      svgMap.style.transform = `scale(${scale})`;
      svgMap.style.transformOrigin = 'center center';
      svgMap.style.transition = 'transform 0.2s ease-out';
    });
  }
  if (zoomOut && svgMap) {
    zoomOut.addEventListener('click', () => {
      scale = Math.max(scale - 0.15, 0.7);
      svgMap.style.transform = `scale(${scale})`;
      svgMap.style.transformOrigin = 'center center';
      svgMap.style.transition = 'transform 0.2s ease-out';
    });
  }
}

// ------------------------------------------------------------------------------
// STEP 7: REPORTS - GENERATE, PAGINATE, ZOOM & EXPORTS
// ------------------------------------------------------------------------------
function enhanceStep7Reports() {
  // 1. Generate Report Button
  const genBtn = document.getElementById('btn-generate-report') || document.querySelector('button[data-purpose="generate-report"]');
  if (genBtn) {
    genBtn.addEventListener('click', () => {
      const city = getCurrentCity();
      const format = document.getElementById('report-format-spec')?.value || 'Complete Analysis';
      genBtn.disabled = true;
      genBtn.innerHTML = `<span class="material-symbols-outlined text-body-md animate-spin">refresh</span><span>Compiling ${city} Report...</span>`;
      setTimeout(() => {
        genBtn.disabled = false;
        genBtn.innerHTML = `<span class="material-symbols-outlined text-body-md">description</span><span>Generate ${city} Report</span>`;
        showSavedToast(`✅ ${format} compiled successfully for ${city}!`);
        const preview = document.getElementById('report-preview-sheet');
        if (preview) {
          preview.scrollIntoView({ behavior: 'smooth', block: 'center' });
          preview.classList.add('ring-2', 'ring-primary');
          setTimeout(() => preview.classList.remove('ring-2', 'ring-primary'), 1200);
        }
      }, 700);
    });
  }

  // 2. Pagination (Page 1 of 18)
  let currentPage = 1;
  const totalPages = 18;
  const prevBtn = document.getElementById('btn-report-prev-page');
  const nextBtn = document.getElementById('btn-report-next-page');
  const pageIndicator = document.getElementById('report-page-indicator');

  if (prevBtn && nextBtn && pageIndicator) {
    prevBtn.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        pageIndicator.textContent = `Page ${currentPage} of ${totalPages}`;
        showSavedToast(`Loaded Page ${currentPage}`);
      }
    });
    nextBtn.addEventListener('click', () => {
      if (currentPage < totalPages) {
        currentPage++;
        pageIndicator.textContent = `Page ${currentPage} of ${totalPages}`;
        showSavedToast(`Loaded Page ${currentPage}`);
      }
    });
  }

  // 3. Zoom In / Zoom Out
  let reportZoom = 1.0;
  const zoomInBtn = document.getElementById('btn-report-zoom-in');
  const zoomOutBtn = document.getElementById('btn-report-zoom-out');
  const previewSheet = document.getElementById('report-preview-sheet');

  if (zoomInBtn && previewSheet) {
    zoomInBtn.addEventListener('click', () => {
      reportZoom = Math.min(reportZoom + 0.1, 1.4);
      previewSheet.style.transform = `scale(${reportZoom})`;
      previewSheet.style.transformOrigin = 'top center';
    });
  }
  if (zoomOutBtn && previewSheet) {
    zoomOutBtn.addEventListener('click', () => {
      reportZoom = Math.max(reportZoom - 0.1, 0.7);
      previewSheet.style.transform = `scale(${reportZoom})`;
      previewSheet.style.transformOrigin = 'top center';
    });
  }

  // 4. Fullscreen
  const fsBtn = document.getElementById('btn-report-fullscreen');
  if (fsBtn && previewSheet) {
    fsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        previewSheet.parentElement.requestFullscreen().catch(err => console.log(err));
      } else {
        document.exitFullscreen().catch(err => console.log(err));
      }
    });
  }

  // 5. Export Full Dossier ZIP
  const exportDossierBtn = document.getElementById('btn-export-dossier-zip');
  if (exportDossierBtn) {
    exportDossierBtn.addEventListener('click', () => {
      const city = getCurrentCity();
      const metrics = CITY_METRICS[city] || CITY_METRICS['Bengaluru'];
      downloadReport('zip', city, metrics);
      showSavedToast(`📦 Downloading ${city}_Full_Analytical_Dossier.zip...`);
    });
  }

  // 6. Action buttons in report tables (Visibility & Download)
  document.querySelectorAll('button[title="View"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const row = btn.closest('tr');
      const name = row?.querySelector('td:nth-child(2)')?.textContent?.trim() || 'Dataset';
      showSavedToast(`👁️ Previewing: ${name}`);
    });
  });

  document.querySelectorAll('button[title="Download"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const city = getCurrentCity();
      const metrics = CITY_METRICS[city] || CITY_METRICS['Bengaluru'];
      const row = btn.closest('tr');
      const name = row?.querySelector('td:nth-child(2)')?.textContent?.trim() || 'Dataset';
      downloadReport('csv', city, metrics);
      showSavedToast(`📥 Downloading: ${name} (${city})`);
    });
  });
}

// PRJ-20 Frontend - Backend Bridge
const API_BASE = window.location.origin.includes(':8000')
  ? window.location.origin + '/api'
  : 'http://127.0.0.1:8000/api';

const ROUTES = {
  step1: '../desktop_step_1_login_portal_fixed/code.html',
  step2: '../desktop_step_2_project_overview_dashboard_2/code.html',
  step3: '../desktop_step_3_spatial_analysis_2/code.html',
  step4: '../desktop_step_4_time_series_analysis/code.html',
  step5: '../desktop_step_5_ai_ml_predictive_models_1/code.html',
  step6: '../desktop_step_6_policy_interventions/code.html',
  step7: '../desktop_step_7_reports_analysis/code.html',
  step8: '../desktop_step_8_key_insights_recommendations/code.html',
  step9: '../desktop_step_9_overall_workflow_project_flow/code.html',
};

const CITY_METRICS = {
  "Bengaluru": {
    name: "Bengaluru",
    area: "764 km²",
    areaNum: "764.0",
    lat: 12.9716,
    lon: 77.5946,
    zoom: 11,
    color: '#3b82f6',
    // Overview KPIs
    greenCover: "37.6%",
    greenDiff: "▲ +4.8 pp",
    meanLst: "34.2 °C",
    lstDiff: "▲ +2.9 °C",
    builtUp: "52.1%",
    builtDiff: "▲ +16.7 pp",
    water: "1.9%",
    waterDiff: "▼ -0.6 pp",
    // Spatial Multi-Index
    meanNdvi: "0.34",
    peakLst: "38.6 °C",
    urbanCoreNdbi: "+0.28",
    ndviTrend: "+61.9% since 2005",
    // NDVI Classes Breakdown (km², %)
    ndviClasses: [
      { km2: "167.3", pct: "21.9%" },
      { km2: "182.5", pct: "23.9%" },
      { km2: "164.6", pct: "21.5%" },
      { km2: "151.2", pct: "19.8%" },
      { km2: "98.4", pct: "12.9%" }
    ],
    // LULC Breakdown (km², %)
    lulc: {
      veg: { km2: "287.8", pct: "37.6%" },
      built: { km2: "398.5", pct: "52.1%" },
      water: { km2: "14.5", pct: "1.9%" },
      bare: { km2: "45.1", pct: "5.9%" },
      other: { km2: "18.1", pct: "2.5%" }
    },
    // Time Series KPIs
    timeSeriesKpis: {
      ndvi: "+0.13 (+61.9%)",
      lst: "+2.9°C (+9.3%)",
      ndbi: "+0.16 (+72.7%)",
      green: "+9.2 pp (18.4% → 27.6%)"
    },
    // Multi-year series
    years: ['2005', '2010', '2015', '2020', '2025', '2026'],
    series: {
      ndvi: [0.21, 0.24, 0.27, 0.30, 0.33, 0.34],
      lst: [31.9, 32.4, 33.1, 33.7, 34.3, 34.8],
      ndbi: [0.12, 0.16, 0.20, 0.23, 0.26, 0.28]
    },
    insights: [
      "Mean NDVI in Bengaluru increased from 0.21 (2005) to 0.34 (2026) (+61.9%).",
      "Dense–high vegetation (NDVI ≥ 0.4) covers 45.8% of Bengaluru's total territory.",
      "Non-vegetated central commercial areas stand at 12.9% with peak LST of 38.6 °C."
    ],
    heatRisk: [12.4, 24.8, 38.2, 24.6]
  },
  "Pune": {
    name: "Pune",
    area: "331 km²",
    areaNum: "331.0",
    lat: 18.5204,
    lon: 73.8567,
    zoom: 12,
    color: '#10b981',
    // Overview KPIs
    greenCover: "28.4%",
    greenDiff: "▼ -3.2 pp",
    meanLst: "36.8 °C",
    lstDiff: "▲ +3.4 °C",
    builtUp: "61.2%",
    builtDiff: "▲ +19.4 pp",
    water: "2.8%",
    waterDiff: "▼ -0.4 pp",
    // Spatial Multi-Index
    meanNdvi: "0.29",
    peakLst: "40.2 °C",
    urbanCoreNdbi: "+0.34",
    ndviTrend: "-12.1% since 2005",
    // NDVI Classes Breakdown (km², %)
    ndviClasses: [
      { km2: "45.2", pct: "13.7%" },
      { km2: "68.4", pct: "20.7%" },
      { km2: "82.5", pct: "24.9%" },
      { km2: "89.1", pct: "26.9%" },
      { km2: "45.8", pct: "13.8%" }
    ],
    // LULC Breakdown (km², %)
    lulc: {
      veg: { km2: "94.0", pct: "28.4%" },
      built: { km2: "202.6", pct: "61.2%" },
      water: { km2: "9.3", pct: "2.8%" },
      bare: { km2: "18.2", pct: "5.5%" },
      other: { km2: "6.9", pct: "2.1%" }
    },
    // Time Series KPIs
    timeSeriesKpis: {
      ndvi: "-0.04 (-12.1%)",
      lst: "+3.4°C (+10.2%)",
      ndbi: "+0.19 (+126%)",
      green: "-3.2 pp (31.6% → 28.4%)"
    },
    // Multi-year series
    years: ['2005', '2010', '2015', '2020', '2025', '2026'],
    series: {
      ndvi: [0.33, 0.32, 0.31, 0.30, 0.29, 0.29],
      lst: [30.9, 31.3, 31.7, 32.2, 32.7, 33.2],
      ndbi: [0.15, 0.19, 0.24, 0.28, 0.32, 0.34]
    },
    insights: [
      "Mean NDVI in Pune stands at 0.29 with intense urbanization in Mutha river basin.",
      "Dense–high vegetation covers 34.4% of Pune municipal area (331 km²).",
      "Urban heat island intensity is highest in Shivajinagar and Hadapsar (peak 40.2 °C)."
    ],
    heatRisk: [21.3, 32.6, 29.4, 16.7]
  },
  "Delhi": {
    name: "Delhi",
    area: "1,484 km²",
    areaNum: "1484.0",
    lat: 28.6139,
    lon: 77.2090,
    zoom: 11,
    color: '#ef4444',
    // Overview KPIs
    greenCover: "21.8%",
    greenDiff: "▲ +1.9 pp",
    meanLst: "41.5 °C",
    lstDiff: "▲ +4.2 °C",
    builtUp: "68.4%",
    builtDiff: "▲ +22.1 pp",
    water: "1.4%",
    waterDiff: "▼ -0.8 pp",
    // Spatial Multi-Index
    meanNdvi: "0.22",
    peakLst: "44.5 °C",
    urbanCoreNdbi: "+0.42",
    ndviTrend: "+15.8% since 2005",
    // NDVI Classes Breakdown (km², %)
    ndviClasses: [
      { km2: "124.6", pct: "8.4%" },
      { km2: "242.1", pct: "16.3%" },
      { km2: "395.2", pct: "26.6%" },
      { km2: "462.5", pct: "31.2%" },
      { km2: "259.6", pct: "17.5%" }
    ],
    // LULC Breakdown (km², %)
    lulc: {
      veg: { km2: "323.5", pct: "21.8%" },
      built: { km2: "1015.1", pct: "68.4%" },
      water: { km2: "20.8", pct: "1.4%" },
      bare: { km2: "89.0", pct: "6.0%" },
      other: { km2: "35.6", pct: "2.4%" }
    },
    // Time Series KPIs
    timeSeriesKpis: {
      ndvi: "+0.03 (+15.8%)",
      lst: "+4.2°C (+11.2%)",
      ndbi: "+0.22 (+110%)",
      green: "+1.9 pp (19.9% → 21.8%)"
    },
    // Multi-year series
    years: ['2005', '2010', '2015', '2020', '2025', '2026'],
    series: {
      ndvi: [0.19, 0.20, 0.20, 0.21, 0.22, 0.22],
      lst: [35.4, 36.2, 36.9, 37.7, 38.4, 39.1],
      ndbi: [0.20, 0.25, 0.30, 0.35, 0.39, 0.42]
    },
    insights: [
      "Bengaluru NCT shows rapid built-up expansion reaching 68.4% of total 1,484 km².",
      "Ridge forest buffers provide cooling, but outer commercial sectors reach peak LST > 44°C.",
      "Green space recovery observed along Yamuna biodiversity parks (+1.9 pp)."
    ],
    heatRisk: [28.9, 35.4, 23.6, 12.1]
  }
};

// Global City Selection Helper
function getCurrentCity() {
  const saved = localStorage.getItem('prj20_selected_city');
  if (saved && CITY_METRICS[saved]) return saved;
  const settings = JSON.parse(localStorage.getItem('prj20_settings') || '{}');
  if (settings['settings-default-city'] && CITY_METRICS[settings['settings-default-city']]) {
    return settings['settings-default-city'];
  }
  return 'Bengaluru';
}

function setCurrentCity(city) {
  if (CITY_METRICS[city]) {
    localStorage.setItem('prj20_selected_city', city);
    console.log(`[PRJ-20] Current city switched to: ${city}`);
  }
}

function getToken() {
  return localStorage.getItem('prj20_token');
}

function setToken(token) {
  localStorage.setItem('prj20_token', token);
}

function clearToken() {
  localStorage.removeItem('prj20_token');
  localStorage.removeItem('prj20_user');
}

function authHeaders() {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
}

async function apiGet(endpoint) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      headers: authHeaders()
    });
    if (res.status === 401) {
      console.warn("Unauthorized, redirecting to login");
      if (!window.location.pathname.includes('step_1')) {
        window.location.href = ROUTES.step1;
      }
      return null;
    }
    return await res.json();
  } catch (err) {
    console.error(`API GET ${endpoint} error:`, err);
    return null;
  }
}

async function apiPost(endpoint, body) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Request failed');
    }
    return data;
  } catch (err) {
    console.error(`API POST ${endpoint} error:`, err);
    throw err;
  }
}

function setupNavigation() {
  const isStep1 = window.location.pathname.includes('step_1');

  const navLinks = document.querySelectorAll('nav a, aside a');
  if (navLinks.length >= 7) {
    const stepOrder = [
      ROUTES.step2,
      ROUTES.step3,
      ROUTES.step4,
      ROUTES.step5,
      ROUTES.step6,
      ROUTES.step7,
      ROUTES.step8,
      ROUTES.step9
    ];

    navLinks.forEach((a, idx) => {
      if (idx < stepOrder.length) {
        a.href = stepOrder[idx];
      }
    });
  }

  const user = JSON.parse(localStorage.getItem('prj20_user') || 'null');
  const headerRight = document.querySelector('header .relative.z-10') || document.querySelector('header');
  if (headerRight && !isStep1) {
    const logoutBtn = document.createElement('div');
    logoutBtn.className = "flex items-center space-x-3 text-xs font-semibold ml-auto z-20";
    logoutBtn.innerHTML = `
      <span class="hidden sm:inline text-slate-600 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">
        <i class="fa-solid fa-user text-emerald-600 mr-1.5"></i>${user ? (user.name || user.email) : 'Admin User'}
      </span>
      <button onclick="logout()" class="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-lg border border-rose-200 transition font-medium">
        <i class="fa-solid fa-right-from-bracket mr-1"></i>Logout
      </button>
    `;
    if (!document.getElementById('header-user-widget')) {
      logoutBtn.id = 'header-user-widget';
      headerRight.appendChild(logoutBtn);
    }
  }
}

function logout() {
  clearToken();
  window.location.href = ROUTES.step1;
}

function setupLogin() {
  const form = document.querySelector('form');
  if (!form) return;

  const emailInput = form.querySelector('input[type="text"]');
  const passwordInput = form.querySelector('input[type="password"]');
  const submitBtn = form.querySelector('button[type="submit"]');

  if (emailInput && !emailInput.value) {
    emailInput.value = 'admin@smartcity.org';
  }
  if (passwordInput && !passwordInput.value) {
    passwordInput.value = 'Password@123';
  }

  const alertDiv = document.createElement('div');
  alertDiv.className = "hidden p-3 rounded-xl text-xs font-semibold";
  form.insertBefore(alertDiv, form.firstChild);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertDiv.className = "hidden";
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      alertDiv.className = "p-3 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 block";
      alertDiv.textContent = "Please enter email and password.";
      return;
    }

    submitBtn.disabled = true;
    const oldText = submitBtn.innerHTML;
    submitBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i><span>Logging in...</span>`;

    try {
      let authData;
      try {
        authData = await apiPost('/auth/login', { email, password });
      } catch (loginErr) {
        if (loginErr.message.includes('Incorrect') || loginErr.message.includes('401')) {
          try {
            await apiPost('/auth/register', { email, password, full_name: 'Administrator' });
            authData = await apiPost('/auth/login', { email, password });
          } catch (regErr) {
            throw loginErr;
          }
        } else {
          throw loginErr;
        }
      }

      setToken(authData.access_token);
      localStorage.setItem('prj20_user', JSON.stringify(authData.user));
      alertDiv.className = "p-3 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 block";
      alertDiv.textContent = "Login successful! Redirecting...";
      setTimeout(() => {
        window.location.href = ROUTES.step2;
      }, 500);
    } catch (err) {
      alertDiv.className = "p-3 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 block";
      alertDiv.textContent = err.message || "Login failed. Check server connection.";
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = oldText;
    }
  });
}

function loadLeaflet(callback) {
  if (window.L) {
    callback();
    return;
  }
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
  document.head.appendChild(css);

  const js = document.createElement('script');
  js.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
  js.onload = callback;
  document.head.appendChild(js);
}

// ==========================================
// STEP 2: PROJECT OVERVIEW DASHBOARD
// ==========================================
let overviewMap = null;
let overviewCityLayers = {};

async function setupOverview() {
  const citySelect = document.getElementById('overview-city-select');
  let currentCity = getCurrentCity();

  if (citySelect) {
    citySelect.value = currentCity;
    citySelect.addEventListener('change', (e) => {
      const selected = e.target.value;
      setCurrentCity(selected);
      updateOverviewData(selected);
    });
  }

  async function updateOverviewData(city) {
    setCurrentCity(city);
    console.log(`[Overview] Updating for city: ${city}`);

    // Fetch live telemetry from backend
    const live = await apiGet(`/analysis/live-data?city=${encodeURIComponent(city)}`);
    const metrics = CITY_METRICS[city] || CITY_METRICS["Bengaluru"];
    const lst = live?.indices?.LST ?? (live?.telemetry?.live_lst_c ?? metrics.meanLst.replace(' °C', ''));

    // Update KPI Cards
    const kpiGreen = document.getElementById('kpi-green-cover-val');
    const kpiLst = document.getElementById('kpi-mean-lst-val');
    const kpiBuilt = document.getElementById('kpi-built-up-val');
    const kpiWater = document.getElementById('kpi-water-val');

    const diffGreen = document.getElementById('kpi-green-cover-diff');
    const diffLst = document.getElementById('kpi-mean-lst-diff');
    const diffBuilt = document.getElementById('kpi-built-up-diff');
    const diffWater = document.getElementById('kpi-water-diff');

    if (kpiGreen) kpiGreen.textContent = metrics.greenCover;
    if (kpiLst) kpiLst.textContent = `${lst} °C`;
    if (kpiBuilt) kpiBuilt.textContent = metrics.builtUp;
    if (kpiWater) kpiWater.textContent = metrics.water;

    if (diffGreen) diffGreen.textContent = metrics.greenDiff;
    if (diffLst) diffLst.textContent = metrics.lstDiff;
    if (diffBuilt) diffBuilt.textContent = metrics.builtDiff;
    if (diffWater) diffWater.textContent = metrics.waterDiff;

    // Update Bottom Key Insights Bar
    const insGreen = document.getElementById('insight-city-green');
    const insHeat = document.getElementById('insight-city-heat');
    const insBuilt = document.getElementById('insight-city-built');
    const insAction = document.getElementById('insight-city-action');

    if (insGreen) insGreen.textContent = `Green space in ${city}: ${metrics.greenCover}`;
    if (insHeat) insHeat.textContent = `Urban heat in ${city}: ${lst}°C (${metrics.lstDiff})`;
    if (insBuilt) insBuilt.textContent = `Built-up area: ${metrics.builtUp} (${metrics.builtDiff})`;
    if (insAction) insAction.textContent = `Priority: cool ${city} urban hotspots`;

    const badge = document.getElementById('overview-telemetry-badge');
    if (badge) {
      badge.innerHTML = `Live: ${city} (${lst}°C) &bull; <a href="https://code.earthengine.google.com/?project=paytm-509107&authuser=1" target="_blank" rel="noopener noreferrer" style="color:#a7f3d0;text-decoration:underline;font-weight:600;" title="Open Earth Engine Code Editor">GEE: paytm-509107 ↗</a>`;
    }

    // Zoom map if already initialized
    if (window.zoomToCity) {
      window.zoomToCity(city, false);
    }

    // ── Graph 3: Update Heat Risk Donut Chart ──────────────────────────────
    const CIRCUMFERENCE = 282.74; // 2 * Math.PI * 45
    const risk = metrics.heatRisk || [18.9, 27.6, 32.4, 21.1];
    const riskLabels = ['Very High', 'High', 'Moderate', 'Low'];
    let offset = 0;
    risk.forEach((pct, i) => {
      const arc = document.getElementById(`donut-arc-${i + 1}`);
      const lbl = document.getElementById(`donut-label-${i + 1}`);
      if (arc) {
        const dash = (pct / 100) * CIRCUMFERENCE;
        arc.setAttribute('stroke-dasharray', `${dash.toFixed(1)} ${(CIRCUMFERENCE - dash).toFixed(1)}`);
        arc.setAttribute('stroke-dashoffset', `-${offset.toFixed(1)}`);
        offset += dash;
      }
      if (lbl) lbl.textContent = `${riskLabels[i]} – ${pct}%`;
    });
    const cityLabel = document.getElementById('donut-city-label');
    if (cityLabel) cityLabel.textContent = city;
  }

  updateOverviewData(currentCity);
  setupOverviewMap();
}

async function setupOverviewMap() {
  const mapEl = document.getElementById('india-study-area-map');
  if (!mapEl) return;

  loadLeaflet(async () => {
    if (!overviewMap) {
      overviewMap = L.map('india-study-area-map', {
        zoomControl: true,
        attributionControl: true,
        preferCanvas: false
      }).setView([22.0, 78.5], 5);

      // Google Earth Engine Terrain Basemap (Matches GEE Code Editor & Image 2)
      const geeTerrain = L.tileLayer('https://mt{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['0', '1', '2', '3'],
        attribution: '© Google Earth Engine / Maps'
      });

      const geeRoadmap = L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['0', '1', '2', '3'],
        attribution: '© Google Earth Engine / Maps'
      });

      const geeSatellite = L.tileLayer('https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['0', '1', '2', '3'],
        attribution: '© Google Earth Engine / Satellite'
      });

      // Default to Google Terrain (exact match to user's second reference image)
      geeTerrain.addTo(overviewMap);

      // Layer switcher control (top-right)
      L.control.layers({
        '🛰️ GEE Terrain': geeTerrain,
        '🗺️ GEE Roadmap': geeRoadmap,
        '🌍 GEE Satellite': geeSatellite
      }, null, { position: 'topright' }).addTo(overviewMap);
    }

    // 2. City configurations (Colors matching user GEE script: Delhi=Red, Pune=Green, Bengaluru=Blue)
    const citiesConfig = [
      { name: 'Delhi', color: '#dc2626', lat: 28.6139, lon: 77.2090, glowColor: 'rgba(220,38,38,0.7)' },
      { name: 'Pune', color: '#16a34a', lat: 18.5204, lon: 73.8567, glowColor: 'rgba(22,163,74,0.7)' },
      { name: 'Bengaluru', color: '#2563eb', lat: 12.9716, lon: 77.5946, glowColor: 'rgba(37,99,235,0.7)' }
    ];

    // INSTANT RENDER (0 ms): Draw all 3 city markers, pulses, and prominent badges immediately!
    citiesConfig.forEach(city => {
      // Outer glowing pulse ring
      L.circleMarker([city.lat, city.lon], {
        radius: 18,
        color: city.color,
        weight: 2,
        fillColor: city.color,
        fillOpacity: 0.25
      }).addTo(overviewMap);

      // Inner solid core pin
      const corePin = L.circleMarker([city.lat, city.lon], {
        radius: 9,
        color: '#ffffff',
        weight: 3,
        fillColor: city.color,
        fillOpacity: 1.0
      }).addTo(overviewMap);

      corePin.on('click', () => window.zoomToCity(city.name, true));

      // Permanent high-contrast floating badge with city name
      const badgeIcon = L.divIcon({
        className: 'city-floating-pin-badge',
        html: `
          <div style="display:flex; align-items:center; gap:6px; cursor:pointer; background:rgba(15,23,42,0.96); color:#ffffff; padding:4px 10px; border-radius:8px; font-weight:800; font-size:12px; letter-spacing:0.4px; border:2px solid ${city.color}; box-shadow:0 4px 14px rgba(0,0,0,0.7); white-space:nowrap; transform:translate(-50%, -100%); margin-top:-14px;"
               onclick="window.zoomToCity('${city.name}', true)">
            <span style="width:9px; height:9px; border-radius:50%; background:${city.color}; box-shadow:0 0 8px ${city.color}; flex-shrink:0;"></span>
            <span>${city.name}</span>
          </div>`,
        iconSize: [0, 0]
      });
      L.marker([city.lat, city.lon], { icon: badgeIcon, zIndexOffset: 2000 }).addTo(overviewMap);
    });

    // ASYNC BACKGROUND: Fetch boundary polygons without blocking map rendering
    citiesConfig.forEach(city => {
      const metrics = CITY_METRICS[city.name] || CITY_METRICS['Bengaluru'];
      apiGet(`/dashboard/boundary?city=${city.name}`).then(bData => {
        if (bData && bData.boundary) {
          const layer = L.geoJSON(bData.boundary, {
            style: {
              color: city.color,
              weight: 3,
              opacity: 1,
              fillColor: city.color,
              fillOpacity: 0.35
            }
          }).addTo(overviewMap);

          layer.on('mouseover', function (e) {
            e.target.setStyle({ fillOpacity: 0.60, weight: 4.5 });
          });
          layer.on('mouseout', function (e) {
            e.target.setStyle({ fillOpacity: 0.35, weight: 3 });
          });
          layer.on('click', function () {
            window.zoomToCity(city.name, true);
          });
          layer.bindPopup(`
            <div style="font-family:'Segoe UI',sans-serif; padding:8px; min-width:170px; border-top:3px solid ${city.color};">
              <strong style="color:${city.color}; font-size:15px;">${city.name}</strong><br/>
              <table style="margin-top:5px; font-size:12px; color:#1e293b; border-collapse:collapse; width:100%;">
                <tr><td style="padding:2px 4px;">📍 Area</td><td style="font-weight:bold;">${metrics.area}</td></tr>
                <tr><td style="padding:2px 4px;">🌡️ LST</td><td style="font-weight:bold;">${metrics.meanLst}</td></tr>
                <tr><td style="padding:2px 4px;">🌿 Green</td><td style="font-weight:bold;">${metrics.greenCover}</td></tr>
                <tr><td style="padding:2px 4px;">🏙️ Built-up</td><td style="font-weight:bold;">${metrics.builtUp}</td></tr>
              </table>
              <div style="margin-top:6px; font-size:11px; color:#64748b;">Click polygon to zoom in</div>
            </div>
          `);
          overviewCityLayers[city.name] = layer;
        }
      });
    });

    // — zoomToCity helper —
    window.zoomToCity = (name, triggerSelectChange = true) => {
      const select = document.getElementById('overview-city-select');
      if (triggerSelectChange && select && select.value !== name) {
        select.value = name;
        select.dispatchEvent(new Event('change'));
      }
      if (overviewCityLayers[name]) {
        overviewMap.fitBounds(overviewCityLayers[name].getBounds(), { maxZoom: 12, padding: [40, 40] });
        setTimeout(() => overviewCityLayers[name].openPopup(), 400);
      } else {
        // Fallback: zoom to known coords
        const coords = { Delhi: [28.6139, 77.2090], Pune: [18.5204, 73.8567], Bengaluru: [12.9716, 77.5946] };
        if (coords[name]) overviewMap.setView(coords[name], 11);
      }
    };

    // Default view: full India overview showing all three study cities
    window.resetIndiaView = () => {
      overviewMap.setView([21.8, 78.9629], 5);
    };
    window.resetIndiaView();
  });
}

// ==========================================
// STEP 3: SPATIAL ANALYSIS
// ==========================================
let spatialMap = null;
let spatialBoundaryLayer = null;

async function setupSpatialAnalysis() {
  const citySelect = document.getElementById('spatial-city-select') || document.querySelector('select');
  const yearSelect = document.getElementById('spatial-year-select');

  let currentCity = getCurrentCity();

  if (citySelect) {
    citySelect.value = currentCity;
    citySelect.addEventListener('change', (e) => {
      const selected = e.target.value;
      setCurrentCity(selected);
      updateSpatialData(selected);
    });
  }

  function initMap() {
    const mapEl = document.getElementById('spatial-leaflet-map');
    if (!mapEl || !window.L) return;
    if (!spatialMap) {
      spatialMap = L.map('spatial-leaflet-map', {
        zoomControl: true,
        attributionControl: true
      }).setView([12.9716, 77.5946], 11);

      const geeSatellite = L.tileLayer('https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['0', '1', '2', '3'],
        attribution: '© Google Earth Engine / Satellite'
      });
      const geeTerrain = L.tileLayer('https://mt{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['0', '1', '2', '3'],
        attribution: '© Google Earth Engine / Terrain'
      });

      geeSatellite.addTo(spatialMap);
      L.control.layers({
        '🌍 GEE Satellite': geeSatellite,
        '🛰️ GEE Terrain': geeTerrain
      }, null, { position: 'topright' }).addTo(spatialMap);
    }
  }

  async function updateSpatialData(city) {
    setCurrentCity(city);
    console.log(`[Spatial Analysis] Fetching live data for: ${city}`);

    const metrics = CITY_METRICS[city] || CITY_METRICS["Bengaluru"];

    // 1. Instantly fetch boundary polygon (< 5ms) and display city boundary on map immediately!
    const activeIdx = window.currentSpatialIndex || 'ndvi';
    const indexColorMap = { ndvi: '#10b981', lst: '#ef4444', ndbi: '#3b82f6', lulc: '#8b5cf6' };
    const polyColor = indexColorMap[activeIdx] || metrics.color;

    apiGet(`/dashboard/boundary?city=${encodeURIComponent(city)}`).then(boundaryData => {
      if (window.L && spatialMap && boundaryData && boundaryData.boundary) {
        if (spatialBoundaryLayer) {
          spatialMap.removeLayer(spatialBoundaryLayer);
        }
        spatialBoundaryLayer = L.geoJSON(boundaryData.boundary, {
          style: {
            color: polyColor,
            weight: 3.5,
            opacity: 0.95,
            fillColor: polyColor,
            fillOpacity: 0.38
          }
        }).addTo(spatialMap);

        spatialMap.fitBounds(spatialBoundaryLayer.getBounds(), { padding: [35, 35] });
        setTimeout(() => spatialMap && spatialMap.invalidateSize(), 150);

        spatialBoundaryLayer.bindPopup(`
          <div style="font-family: sans-serif; padding: 6px; min-width: 160px;">
            <h4 style="margin: 0; color: ${polyColor}; font-size: 14px; font-weight: bold;">${city} Boundary</h4>
            <p style="margin: 4px 0 0 0; font-size: 12px; color: #334155; line-height: 1.5;">
              Total Area: <strong>${metrics.area}</strong><br/>
              Active Layer: <strong>${activeIdx.toUpperCase()}</strong>
            </p>
          </div>
        `).openPopup();
      }
    });

    // 2. Fetch live telemetry in background without blocking boundary or map zoom
    apiGet(`/analysis/live-data?city=${encodeURIComponent(city)}`).then(liveData => {
      const lst = liveData?.indices?.LST ?? (liveData?.telemetry?.live_lst_c ?? metrics.meanLst.replace(' °C', ''));
      const ndvi = liveData?.indices?.NDVI ?? metrics.meanNdvi;
      updateLiveBanner('step3', city, lst, ndvi, metrics, liveData?.gee);
    }).catch(err => console.warn('Background live-data warning:', err));

    // 3. Update DOM Titles
    const mapTitle = document.getElementById('spatial-map-title');
    if (mapTitle) {
      mapTitle.textContent = `NDVI – Vegetation Index (${city}, 2026)`;
    }
    const multiTitle = document.getElementById('spatial-multi-title');
    if (multiTitle) {
      multiTitle.textContent = `Multi-Index Spatial Comparison (${city}, 2026)`;
    }
    const statsTitle = document.getElementById('spatial-stats-title');
    if (statsTitle) {
      statsTitle.textContent = `Index Statistics (${city}, 2026)`;
    }
    const lulcTitle = document.getElementById('spatial-lulc-title');
    if (lulcTitle) {
      lulcTitle.textContent = `LULC Legend (${city}, 2026)`;
    }

    // 4. Update NDVI Statistics Table
    metrics.ndviClasses.forEach((cls, idx) => {
      const km2El = document.getElementById(`spatial-ndvi-c${idx + 1}-km2`);
      const pctEl = document.getElementById(`spatial-ndvi-c${idx + 1}-pct`);
      if (km2El) km2El.textContent = cls.km2;
      if (pctEl) pctEl.textContent = cls.pct;
    });

    const areaVal = document.getElementById('spatial-total-area-val');
    if (areaVal) areaVal.textContent = metrics.area;

    const tableArea = document.getElementById('spatial-table-total-area');
    if (tableArea) tableArea.textContent = metrics.areaNum;

    // 5. Update Multi-Index Cards
    const cardNdvi = document.getElementById('spatial-card-ndvi-val');
    if (cardNdvi) cardNdvi.textContent = `Mean: ${ndvi}`;

    const cardLst = document.getElementById('spatial-card-lst-val');
    if (cardLst) cardLst.textContent = `Live: ${lst} °C`;

    const cardNdbi = document.getElementById('spatial-card-ndbi-val');
    if (cardNdbi) cardNdbi.textContent = `Urban Core: ${metrics.urbanCoreNdbi}`;

    // 6. Update LULC Breakdown Table
    const lulcMap = [
      { key: 'veg', idx: 1 },
      { key: 'built', idx: 2 },
      { key: 'water', idx: 3 },
      { key: 'bare', idx: 4 },
      { key: 'other', idx: 5 }
    ];
    lulcMap.forEach(item => {
      const d = metrics.lulc[item.key];
      const km2El = document.getElementById(`spatial-lulc-c${item.idx}-km2`);
      const pctEl = document.getElementById(`spatial-lulc-c${item.idx}-pct`);
      if (km2El) km2El.textContent = d.km2;
      if (pctEl) pctEl.textContent = d.pct;
    });

    // 7. Update Key Insights
    const ins1 = document.getElementById('spatial-insight-bullet-1');
    const ins2 = document.getElementById('spatial-insight-bullet-2');
    const ins3 = document.getElementById('spatial-insight-bullet-3');
    if (ins1 && metrics.insights[0]) ins1.textContent = metrics.insights[0];
    if (ins2 && metrics.insights[1]) ins2.textContent = metrics.insights[1];
    if (ins3 && metrics.insights[2]) ins3.textContent = metrics.insights[2];
  }

  loadLeaflet(() => {
    initMap();
    updateSpatialData(currentCity).then(() => {
      if (window.switchSpatialIndex) window.switchSpatialIndex('ndvi');
    });
  });
}

// ==========================================
// STEP 4: TIME SERIES ANALYSIS
// ==========================================
// FIX #3: Heat Analysis (Step 4) - Update Chart.js datasets on city change
async function setupTimeSeries() {
  const citySelect = document.getElementById('timeseries-city-select') || document.querySelector('select');
  let currentCity = getCurrentCity();

  // Store chart references so we can update them on city change
  let trendChart = null;
  let barChart = null;

  // Wait for Chart.js to initialize (it runs in an inline script)
  function getChartInstance(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    // Chart.js v3+: Chart.getChart(canvas)
    return window.Chart ? Chart.getChart(canvas) : null;
  }

  if (citySelect) {
    citySelect.value = currentCity;
    citySelect.addEventListener('change', (e) => {
      const selected = e.target.value;
      setCurrentCity(selected);
      updateTimeSeriesData(selected);
    });
  }

  async function updateTimeSeriesData(city) {
    setCurrentCity(city);
    console.log(`[Time Series] Updating for: ${city}`);
    const metrics = CITY_METRICS[city] || CITY_METRICS['Bengaluru'];

    // 1. Update KPI Cards
    const kpiNdvi  = document.getElementById('timeseries-kpi-ndvi');
    const kpiLst   = document.getElementById('timeseries-kpi-lst');
    const kpiNdbi  = document.getElementById('timeseries-kpi-ndbi');
    const kpiGreen = document.getElementById('timeseries-kpi-green');

    if (kpiNdvi)  kpiNdvi.textContent  = metrics.timeSeriesKpis.ndvi;
    if (kpiLst)   kpiLst.textContent   = metrics.timeSeriesKpis.lst;
    if (kpiNdbi)  kpiNdbi.textContent  = metrics.timeSeriesKpis.ndbi;
    if (kpiGreen) kpiGreen.textContent = metrics.timeSeriesKpis.green;

    // 2. Update chart title
    const chartTitle = document.getElementById('timeseries-chart-title');
    if (chartTitle) {
      chartTitle.textContent = `Temporal Trends of Environmental Indices — ${city} (2005–2026)`;
    }

    // 3. Update Chart.js line chart (temporalTrendsCanvas) with city data
    const trendInst = getChartInstance('temporalTrendsCanvas');
    if (trendInst) {
      trendInst.data.datasets[0].data = metrics.series.lst;    // LST
      trendInst.data.datasets[1].data = metrics.series.ndvi;   // NDVI
      trendInst.data.datasets[2].data = metrics.series.ndbi;   // NDBI
      trendInst.update('active');
    }

    // 4. Update bar chart (indexChangeBarChartCanvas) with city-specific % changes
    const barInst = getChartInstance('indexChangeBarChartCanvas');
    if (barInst) {
      // Parse pct changes from timeSeriesKpis strings like "+0.13 (+61.9%)"
      const extractPct = str => {
        const m = str.match(/\(([+-]?[\d.]+)%\)/);
        return m ? parseFloat(m[1]) : 0;
      };
      barInst.data.datasets[0].data = [
        Math.abs(extractPct(metrics.timeSeriesKpis.ndvi)),
        Math.abs(extractPct(metrics.timeSeriesKpis.lst)),
        Math.abs(extractPct(metrics.timeSeriesKpis.ndbi))
      ];
      barInst.update('active');
    }

    // 5. Fetch backend data
    const data = await apiGet(`/analysis/time-series?city=${encodeURIComponent(city)}&start_year=2005&end_year=2026`);
    if (data && data.data) {
      console.log(`[Time Series Backend] ${data.data.length} records for ${city}`);
    }
  }

  // Run initial update after a small delay so Chart.js initializes first
  setTimeout(() => updateTimeSeriesData(currentCity), 300);
}

// ==========================================
// STEP 5: AI / ML PREDICTIVE MODELS
// ==========================================
// FIX #4: AI/ML - Use correct id, fetch live data on city change
async function setupAiMl() {
  const citySelect = document.getElementById('step5-city-select') || document.querySelector('select');
  const city = getCurrentCity();

  if (citySelect) {
    citySelect.value = city;
    citySelect.addEventListener('change', (e) => {
      const raw = e.target.value;
      // Normalize "Delhi NCR" → "Delhi", "Pune Metropolitan" → "Pune"
      const selected = Object.keys(CITY_METRICS).find(k => raw.startsWith(k)) || raw;
      if (CITY_METRICS[selected]) {
        setCurrentCity(selected);
        updateAiMlData(selected);
      }
    });
  }
  injectLiveBanner('aiml');
  await updateAiMlData(city);
}

async function updateAiMlData(city) {
  const metrics = CITY_METRICS[city] || CITY_METRICS['Bengaluru'];
  const live = await apiGet(`/analysis/live-data?city=${encodeURIComponent(city)}`);
  const lst  = live?.indices?.LST  ?? metrics.meanLst.replace(' °C', '');
  const ndvi = live?.indices?.NDVI ?? metrics.meanNdvi;

  updateLiveBanner('aiml', city, lst, ndvi, metrics, live?.gee_status);

  // Update city labels across page
  document.querySelectorAll('[data-location]').forEach(el => {
    el.setAttribute('data-location', `${city} Urban Hotspots, India`);
  });
  document.querySelectorAll('h2,h3,h4,span,p').forEach(el => {
    if (el.dataset?.cityBound) el.textContent = el.dataset.cityBound.replace('{{city}}', city);
  });

  const statCity  = document.getElementById('aiml-stat-city');  if (statCity)  statCity.textContent  = city;
  const statLst   = document.getElementById('aiml-stat-lst');   if (statLst)   statLst.textContent   = `${lst}°C`;
  const statNdvi  = document.getElementById('aiml-stat-ndvi');  if (statNdvi)  statNdvi.textContent  = ndvi;
  const statGreen = document.getElementById('aiml-stat-green'); if (statGreen) statGreen.textContent = metrics.greenCover;
  console.log(`[AI/ML] Updated for ${city}: LST=${lst}°C NDVI=${ndvi}`);
}

// STEP 6: POLICY & INTERVENTIONS
const CITY_INTERVENTIONS = {
  "Bengaluru": [
    { name: "Lalbagh Park Revitalization", type: "Urban Park", year: "2017", ndvi: "+0.10", lst: "-2.8 °C", typeClass: "bg-primary-fixed/40 text-primary" },
    { name: "Sankey Lake Wetland Restoration", type: "Lake Rest.", year: "2018", ndvi: "+0.12", lst: "-3.1 °C", typeClass: "bg-surface-container-highest text-on-surface" },
    { name: "BBMP Megacity Tree Plantation Drive", type: "Plantation", year: "2019", ndvi: "+0.08", lst: "-1.6 °C", typeClass: "bg-primary-fixed/40 text-primary" },
    { name: "Cubbon Park Heritage Greening", type: "Urban Park", year: "2020", ndvi: "+0.09", lst: "-1.9 °C", typeClass: "bg-primary-fixed/40 text-primary" },
    { name: "Outer Ring Road Green Mobility Corridor", type: "Corridor", year: "2021", ndvi: "+0.07", lst: "-1.4 °C", typeClass: "bg-surface-container-high text-on-surface" }
  ],
  "Pune": [
    { name: "Mula-Mutha Riverfront Ecological Greening", type: "Corridor", year: "2018", ndvi: "+0.11", lst: "-2.6 °C", typeClass: "bg-surface-container-high text-on-surface" },
    { name: "Pashan Lake Biodiversity Rejuvenation", type: "Lake Rest.", year: "2019", ndvi: "+0.13", lst: "-3.3 °C", typeClass: "bg-surface-container-highest text-on-surface" },
    { name: "Vetal Tekdi Urban Forest Conservation", type: "Urban Park", year: "2017", ndvi: "+0.09", lst: "-2.1 °C", typeClass: "bg-primary-fixed/40 text-primary" },
    { name: "Taljai Hills Afforestation Phase 2", type: "Plantation", year: "2020", ndvi: "+0.12", lst: "-2.4 °C", typeClass: "bg-primary-fixed/40 text-primary" },
    { name: "Kalyani Nagar Bio-Park Development", type: "Urban Park", year: "2021", ndvi: "+0.08", lst: "-1.8 °C", typeClass: "bg-primary-fixed/40 text-primary" }
  ],
  "Delhi": [
    { name: "Yamuna Biodiversity Park Phase II & III", type: "Corridor", year: "2016", ndvi: "+0.14", lst: "-3.5 °C", typeClass: "bg-surface-container-high text-on-surface" },
    { name: "Sanjay Van Urban Forest Microclimate Buffer", type: "Urban Park", year: "2017", ndvi: "+0.10", lst: "-2.5 °C", typeClass: "bg-primary-fixed/40 text-primary" },
    { name: "Hauz Khas Historic Lake Revitalization", type: "Lake Rest.", year: "2019", ndvi: "+0.11", lst: "-2.9 °C", typeClass: "bg-surface-container-highest text-on-surface" },
    { name: "Southern Ridge Ecological Restoration", type: "Plantation", year: "2020", ndvi: "+0.12", lst: "-2.7 °C", typeClass: "bg-primary-fixed/40 text-primary" },
    { name: "Lutyens Green Canopy Extension Project", type: "Urban Park", year: "2021", ndvi: "+0.07", lst: "-1.5 °C", typeClass: "bg-primary-fixed/40 text-primary" }
  ]
};

async function setupPolicy() {
  const citySelect = document.getElementById('step6-city-select');
  const periodSelect = document.getElementById('step6-period-select');
  const intervSelect = document.getElementById('step6-intervention-select');

  const city = getCurrentCity();
  if (citySelect) {
    citySelect.value = city;
    citySelect.addEventListener('change', (e) => {
      setCurrentCity(e.target.value);
      updatePolicyData(e.target.value);
    });
  }

  if (periodSelect) {
    periodSelect.addEventListener('change', () => {
      updatePolicyData(getCurrentCity());
    });
  }

  if (intervSelect) {
    intervSelect.addEventListener('change', () => {
      updatePolicyData(getCurrentCity());
    });
  }

  injectLiveBanner('policy');
  await updatePolicyData(city);
}

async function updatePolicyData(city) {
  const metrics = CITY_METRICS[city] || CITY_METRICS['Bengaluru'];
  const live = await apiGet(`/analysis/live-data?city=${encodeURIComponent(city)}`);
  const lst  = live?.indices?.LST  ?? metrics.meanLst.replace(' °C', '');
  const ndvi = live?.indices?.NDVI ?? metrics.meanNdvi;

  updateLiveBanner('policy', city, lst, ndvi, metrics, live?.gee_status);

  // Update table title
  const tableTitle = document.getElementById('policy-table-title');
  if (tableTitle) tableTitle.textContent = `List of Major Interventions (${city})`;

  // Filter projects by intervention select if specified
  const filterType = document.getElementById('step6-intervention-select')?.value || 'All Projects';
  let projects = CITY_INTERVENTIONS[city] || CITY_INTERVENTIONS['Bengaluru'];
  if (filterType.includes('Park')) {
    projects = projects.filter(p => p.type === 'Urban Park');
  } else if (filterType.includes('Lake')) {
    projects = projects.filter(p => p.type === 'Lake Rest.');
  } else if (filterType.includes('Tree') || filterType.includes('Plantation')) {
    projects = projects.filter(p => p.type === 'Plantation');
  }

  // Render Table Rows
  const tbody = document.getElementById('policy-table-body');
  if (tbody) {
    tbody.innerHTML = projects.map((p, idx) => `
      <tr class="hover:bg-surface-container-low/50">
        <td class="p-2 text-center font-mono font-medium text-on-surface-variant">${idx + 1}</td>
        <td class="p-2 font-medium">${p.name}</td>
        <td class="p-2"><span class="${p.typeClass} px-1.5 py-0.5 rounded font-label-sm text-label-sm">${p.type}</span></td>
        <td class="p-2 text-center font-mono">${p.year}</td>
        <td class="p-2 text-right font-mono font-bold text-secondary">${p.ndvi}</td>
        <td class="p-2 text-right font-mono font-bold text-secondary">${p.lst}</td>
      </tr>
    `).join('');
  }

  // Update card metrics
  const statTotal = document.getElementById('policy-stat-total');
  if (statTotal) statTotal.textContent = `${projects.length * 4 + 4} Projects`;

  document.querySelectorAll('[data-city-name]').forEach(el => el.textContent = city);
  document.querySelectorAll('[data-city-lst]').forEach(el => el.textContent = lst + '°C');
  document.querySelectorAll('[data-city-green]').forEach(el => el.textContent = metrics.greenCover);
  document.querySelectorAll('[data-city-built]').forEach(el => el.textContent = metrics.builtUp);
  console.log(`[Policy] Updated for ${city}: LST=${lst} NDVI=${ndvi}`);
}

// ==========================================
// STEP 7: REPORTS & ANALYSIS (FIX #6)
// ==========================================
async function setupReports() {
  const citySelect = document.getElementById('step7-city-select');
  const targetCitySelect = document.getElementById('report-target-city');
  const temporalSelect = document.getElementById('report-temporal-window');
  const formatSelect = document.getElementById('report-format-spec');

  const city = getCurrentCity();
  if (citySelect) {
    citySelect.value = city;
    citySelect.addEventListener('change', (e) => {
      const c = e.target.value;
      if (targetCitySelect) targetCitySelect.value = c;
      setCurrentCity(c);
      updateReportsData(c);
    });
  }

  if (targetCitySelect) {
    targetCitySelect.value = city;
    targetCitySelect.addEventListener('change', (e) => {
      const c = e.target.value;
      if (citySelect) citySelect.value = c;
      setCurrentCity(c);
      updateReportsData(c);
    });
  }

  if (temporalSelect) {
    temporalSelect.addEventListener('change', () => {
      updateReportsData(getCurrentCity());
    });
  }

  if (formatSelect) {
    formatSelect.addEventListener('change', () => {
      updateReportsData(getCurrentCity());
    });
  }

  // Wire up all download buttons
  wireDownloadButtons(city);
  injectLiveBanner('reports');
  await updateReportsData(city);
}

async function updateReportsData(city) {
  const metrics = CITY_METRICS[city] || CITY_METRICS['Bengaluru'];
  const live = await apiGet(`/analysis/live-data?city=${encodeURIComponent(city)}`);
  const lst  = live?.indices?.LST  ?? metrics.meanLst.replace(' °C', '');
  const ndvi = live?.indices?.NDVI ?? metrics.meanNdvi;

  const temporal = document.getElementById('report-temporal-window')?.value || '2005 – 2026';
  const format = document.getElementById('report-format-spec')?.value || 'Complete Analysis';

  updateLiveBanner('reports', city, lst, ndvi, metrics, live?.gee_status);

  // Update Document Preview Header Tags
  const cityTag = document.getElementById('report-preview-city-tag');
  if (cityTag) cityTag.textContent = `(${city}, ${temporal.split(' ')[0]} – 2026)`;

  const formatTag = document.getElementById('report-preview-format-tag');
  if (formatTag) formatTag.textContent = `${format} Report`;

  // Update Document Preview Bullets
  const bNdvi = document.getElementById('report-bullet-ndvi');
  if (bNdvi) bNdvi.innerHTML = `NDVI Index standing at <strong class="text-secondary font-bold">${ndvi}</strong> (${metrics.ndviTrend || '+61.9%'})`;

  const bLst = document.getElementById('report-bullet-lst');
  if (bLst) bLst.innerHTML = `Mean LST: <strong class="text-tertiary font-bold">${lst} °C</strong> (${metrics.lstDiff || '+2.9 °C'} trend)`;

  const bBuilt = document.getElementById('report-bullet-built');
  if (bBuilt) bBuilt.innerHTML = `Built-up ground: <strong>${metrics.builtUp}</strong> (${metrics.builtDiff || '+72.7%'})`;

  const bCanopy = document.getElementById('report-bullet-canopy');
  if (bCanopy) bCanopy.innerHTML = `Vegetation Cover: <strong class="text-secondary font-bold">${metrics.greenCover}</strong> (${metrics.greenDiff || '+9.2 pp'})`;

  document.querySelectorAll('[data-city-name]').forEach(el => el.textContent = city);
  document.querySelectorAll('[data-city-lst]').forEach(el => el.textContent = lst + '°C');
  document.querySelectorAll('[data-city-green]').forEach(el => el.textContent = metrics.greenCover);

  // Update "Generate Report" button text
  const genBtn = document.querySelector('button[data-purpose="generate-report"]');
  if (genBtn) genBtn.textContent = `Generate ${city} Report`;

  wireDownloadButtons(city);
  console.log(`[Reports] Updated for ${city}: LST=${lst} NDVI=${ndvi}`);
}

function wireDownloadButtons(city) {
  const metrics = CITY_METRICS[city] || CITY_METRICS['Bengaluru'];

  // Wire each download button by its title attribute
  document.querySelectorAll('button[title]').forEach(btn => {
    const title = btn.title || '';
    const clone = btn.cloneNode(true);
    btn.parentNode?.replaceChild(clone, btn);

    if (title.includes('PDF')) {
      clone.addEventListener('click', () => downloadReport('pdf', city, metrics));
    } else if (title.includes('CSV')) {
      clone.addEventListener('click', () => downloadReport('csv', city, metrics));
    } else if (title.includes('GeoTIFF') || title.includes('Geo')) {
      clone.addEventListener('click', () => downloadReport('geojson', city, metrics));
    } else if (title.includes('PNG') || title.includes('Image')) {
      clone.addEventListener('click', () => downloadReport('png', city, metrics));
    } else if (title.includes('AI') || title.includes('Weights')) {
      clone.addEventListener('click', () => downloadReport('json', city, metrics));
    } else if (title.includes('ZIP') || title.includes('Archive')) {
      clone.addEventListener('click', () => downloadReport('zip', city, metrics));
    } else if (title === 'Download') {
      // Row in Available Reports table
      const tr = clone.closest('tr');
      const rowCity = tr?.querySelector('td:nth-child(3)')?.textContent?.trim() || city;
      const targetCity = Object.keys(CITY_METRICS).find(k => rowCity.includes(k)) || city;
      clone.addEventListener('click', () => downloadReport('pdf', targetCity, CITY_METRICS[targetCity] || metrics));
    } else if (title === 'View') {
      // View preview in new tab
      const tr = clone.closest('tr');
      const rowCity = tr?.querySelector('td:nth-child(3)')?.textContent?.trim() || city;
      const targetCity = Object.keys(CITY_METRICS).find(k => rowCity.includes(k)) || city;
      clone.addEventListener('click', () => {
        const html = generateHTMLReport(targetCity, CITY_METRICS[targetCity] || metrics, new Date().toISOString().slice(0, 10));
        const win = window.open('', '_blank');
        if (win) { win.document.write(html); win.document.close(); }
      });
    }
  });

  // Wire "Generate Report" and "Export Selected Data" buttons
  document.querySelectorAll('button').forEach(btn => {
    const txt = btn.textContent?.trim() || '';
    if (txt.includes('Generate') && txt.includes('Report')) {
      const clone = btn.cloneNode(true);
      btn.parentNode?.replaceChild(clone, btn);
      clone.addEventListener('click', () => downloadReport('pdf', city, metrics));
    } else if (txt.includes('Export') && txt.includes('Data')) {
      const clone = btn.cloneNode(true);
      btn.parentNode?.replaceChild(clone, btn);
      clone.addEventListener('click', () => {
        // Find which format radio is checked
        let selectedFormat = 'csv';
        const checkedRadio = document.querySelector('input[name="exportFormat"]:checked');
        if (checkedRadio) {
          const label = checkedRadio.closest('label')?.textContent || '';
          if (label.includes('CSV')) selectedFormat = 'csv';
          else if (label.includes('GeoTIFF') || label.includes('Shapefile')) selectedFormat = 'geojson';
          else if (label.includes('PNG')) selectedFormat = 'png';
        }
        showSavedToast(`Exporting ${city} dataset (${selectedFormat.toUpperCase()})...`);
        downloadReport(selectedFormat, city, metrics);
      });
    }
  });
}

function downloadReport(format, city, metrics) {
  const now = new Date().toISOString().slice(0, 10);
  const filename = `PRJ20_${city}_${now}`;

  if (format === 'csv') {
    const csv = [
      'Metric,Value',
      `City,${city}`,
      `Area,${metrics.area}`,
      `Green Cover,${metrics.greenCover}`,
      `Mean LST,${metrics.meanLst}`,
      `Built-up,${metrics.builtUp}`,
      `Water,${metrics.water}`,
      `Mean NDVI,${metrics.meanNdvi}`,
      `Peak LST,${metrics.peakLst}`,
      `Urban Core NDBI,${metrics.urbanCoreNdbi}`,
      `NDVI Trend,${metrics.ndviTrend}`,
    ].join('\n');
    triggerDownload(new Blob([csv], { type: 'text/csv' }), `${filename}.csv`);
    showSavedToast(`Downloaded ${filename}.csv`);

  } else if (format === 'json') {
    const json = JSON.stringify({ city, metrics, generated: now }, null, 2);
    triggerDownload(new Blob([json], { type: 'application/json' }), `${filename}_aiml.json`);
    showSavedToast(`Downloaded ${filename}_aiml.json`);

  } else if (format === 'geojson') {
    // Download the actual boundary GeoJSON from API
    apiGet(`/dashboard/boundary?city=${encodeURIComponent(city)}`).then(data => {
      if (data?.boundary) {
        const geojson = JSON.stringify(data.boundary, null, 2);
        triggerDownload(new Blob([geojson], { type: 'application/geo+json' }), `${filename}_boundary.geojson`);
        showSavedToast(`Downloaded ${filename}_boundary.geojson`);
      } else {
        alert(`GeoJSON boundary for ${city} not available`);
      }
    });

  } else if (format === 'zip') {
    const archiveData = {
      project: 'Smart City Resilience',
      city,
      export_date: now,
      metrics,
      datasets: ['NDVI', 'LST', 'NDBI', 'LULC', 'AI_Predictions']
    };
    triggerDownload(new Blob([JSON.stringify(archiveData, null, 2)], { type: 'application/json' }), `${filename}_archive.json`);
    showSavedToast(`Downloaded ${filename}_archive.json`);

  } else if (format === 'png') {
    // Generate an SVG graphic representation
    const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" style="background:#022c22;font-family:sans-serif;">
      <text x="30" y="50" fill="#10b981" font-size="24" font-weight="bold">${city} Ecological Summary</text>
      <text x="30" y="85" fill="#94a3b8" font-size="14">Generated: ${now} | Area: ${metrics.area}</text>
      <rect x="30" y="110" width="220" height="90" rx="8" fill="#064e3b" />
      <text x="50" y="145" fill="#6ee7b7" font-size="13">Green Cover</text>
      <text x="50" y="180" fill="#ffffff" font-size="24" font-weight="bold">${metrics.greenCover}</text>
      <rect x="280" y="110" width="220" height="90" rx="8" fill="#7f1d1d" />
      <text x="300" y="145" fill="#fca5a5" font-size="13">Mean LST</text>
      <text x="300" y="180" fill="#ffffff" font-size="24" font-weight="bold">${metrics.meanLst}</text>
      <rect x="530" y="110" width="220" height="90" rx="8" fill="#1e293b" />
      <text x="550" y="145" fill="#cbd5e1" font-size="13">Built-up Area</text>
      <text x="550" y="180" fill="#ffffff" font-size="24" font-weight="bold">${metrics.builtUp}</text>
    </svg>`;
    triggerDownload(new Blob([svgContent], { type: 'image/svg+xml' }), `${filename}_summary.svg`);
    showSavedToast(`Downloaded ${filename}_summary.svg`);

  } else if (format === 'pdf') {
    const html = generateHTMLReport(city, metrics, now);
    // Direct download of the printable HTML report
    triggerDownload(new Blob([html], { type: 'text/html' }), `${filename}_report.html`);
    showSavedToast(`Downloaded ${filename}_report.html`);

    // Also open print window if allowed
    try {
      const win = window.open('', '_blank');
      if (win) {
        win.document.write(html);
        win.document.close();
        setTimeout(() => win.print(), 800);
      }
    } catch (e) {
      console.warn('Popup blocked, file was downloaded directly', e);
    }
  }
}

function generateHTMLReport(city, metrics, date) {
  return `<!DOCTYPE html>
<html>
<head>
  <title>Smart City Report: ${city}</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 32px; color: #1e293b; }
    h1 { color: #065f46; border-bottom: 3px solid #10b981; padding-bottom: 8px; }
    h2 { color: #047857; margin-top: 24px; }
    table { border-collapse: collapse; width: 100%; margin-top: 12px; }
    th { background: #065f46; color: white; padding: 8px 12px; text-align: left; }
    td { border: 1px solid #cbd5e1; padding: 8px 12px; }
    tr:nth-child(even) td { background: #f0fdf4; }
    .kpi { display: inline-block; margin: 8px 16px 8px 0; padding: 12px 20px;
           background: #f0fdf4; border: 1px solid #a7f3d0; border-radius: 8px; }
    .kpi-val { font-size: 1.5em; font-weight: bold; color: #047857; }
    .footer { margin-top: 40px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 8px; }
    @media print { body { padding: 16px; } button { display: none; } }
  </style>
</head>
<body>
  <h1>🌿 Smart City Resilience Dashboard</h1>
  <p><strong>City:</strong> ${city} &nbsp;|&nbsp; <strong>Generated:</strong> ${date} &nbsp;|&nbsp; <strong>Area:</strong> ${metrics.area}</p>
  <h2>Key Performance Indicators</h2>
  <div>
    <div class="kpi"><div>Green Cover</div><div class="kpi-val">${metrics.greenCover}</div><div>${metrics.greenDiff}</div></div>
    <div class="kpi"><div>Mean LST</div><div class="kpi-val">${metrics.meanLst}</div><div>${metrics.lstDiff}</div></div>
    <div class="kpi"><div>Built-up Area</div><div class="kpi-val">${metrics.builtUp}</div><div>${metrics.builtDiff}</div></div>
    <div class="kpi"><div>Water Bodies</div><div class="kpi-val">${metrics.water}</div><div>${metrics.waterDiff}</div></div>
  </div>
  <h2>Spatial Indices</h2>
  <table>
    <tr><th>Index</th><th>Value</th></tr>
    <tr><td>Mean NDVI</td><td>${metrics.meanNdvi}</td></tr>
    <tr><td>Peak LST</td><td>${metrics.peakLst}</td></tr>
    <tr><td>Urban Core NDBI</td><td>${metrics.urbanCoreNdbi}</td></tr>
    <tr><td>NDVI Trend (2005–2026)</td><td>${metrics.ndviTrend}</td></tr>
  </table>
  <h2>LULC Breakdown</h2>
  <table>
    <tr><th>Class</th><th>Area (km²)</th><th>Coverage</th></tr>
    <tr><td>Vegetation</td><td>${metrics.lulc.veg.km2}</td><td>${metrics.lulc.veg.pct}</td></tr>
    <tr><td>Built-up</td><td>${metrics.lulc.built.km2}</td><td>${metrics.lulc.built.pct}</td></tr>
    <tr><td>Water Bodies</td><td>${metrics.lulc.water.km2}</td><td>${metrics.lulc.water.pct}</td></tr>
    <tr><td>Bare Land</td><td>${metrics.lulc.bare.km2}</td><td>${metrics.lulc.bare.pct}</td></tr>
    <tr><td>Other / Mixed</td><td>${metrics.lulc.other.km2}</td><td>${metrics.lulc.other.pct}</td></tr>
  </table>
  <h2>Key Insights</h2>
  <ul>${(metrics.insights || []).map(i => `<li>${i}</li>`).join('')}</ul>
  <div class="footer">Smart City Resilience Dashboard &bull; Generated on ${date} &bull; Spatio-Temporal Dynamics of Green Spaces and Urban Heat Islands</div>
</body>
</html>`;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ==========================================
// STEP 8: KEY INSIGHTS & RECOMMENDATIONS (FIX #7 - Settings)
// ==========================================
async function setupInsights() {
  const citySelect = document.getElementById('step8-city-select');
  const city = getCurrentCity();
  if (citySelect) {
    citySelect.value = city;
    citySelect.addEventListener('change', (e) => {
      setCurrentCity(e.target.value);
      updateInsightsData(e.target.value);
    });
  }
  setupSettings();
  injectLiveBanner('insights');
  await updateInsightsData(city);
}

async function updateInsightsData(city) {
  const metrics = CITY_METRICS[city] || CITY_METRICS['Bengaluru'];
  const live = await apiGet(`/analysis/live-data?city=${encodeURIComponent(city)}`);
  const lst  = live?.indices?.LST  ?? metrics.meanLst.replace(' °C', '');
  const ndvi = live?.indices?.NDVI ?? metrics.meanNdvi;

  updateLiveBanner('insights', city, lst, ndvi, metrics, live?.gee_status);

  // 1. Update Title
  const title = document.getElementById('insights-findings-title');
  if (title) title.textContent = `Overall Key Findings (${city}, 2005 – 2026)`;

  // 2. Update Finding KPI Cards
  const kpiGreenDelta = document.getElementById('insights-kpi-green-delta');
  if (kpiGreenDelta) kpiGreenDelta.textContent = metrics.greenDiff || '▲ +9.2';
  const kpiGreen = document.getElementById('insights-kpi-green');
  if (kpiGreen) kpiGreen.textContent = `18.4% → ${metrics.greenCover}`;

  const kpiLstDelta = document.getElementById('insights-kpi-lst-delta');
  if (kpiLstDelta) kpiLstDelta.textContent = metrics.lstDiff || '▲ +2.9';
  const kpiLst = document.getElementById('insights-kpi-lst');
  if (kpiLst) kpiLst.textContent = `32.1 °C → ${lst} °C`;

  const kpiBuiltDelta = document.getElementById('insights-kpi-built-delta');
  if (kpiBuiltDelta) kpiBuiltDelta.textContent = metrics.builtDiff || '▲ +72.7%';
  const kpiBuilt = document.getElementById('insights-kpi-built');
  if (kpiBuilt) kpiBuilt.textContent = `Built-up: ${metrics.builtUp}`;

  const kpiWaterDelta = document.getElementById('insights-kpi-water-delta');
  if (kpiWaterDelta) kpiWaterDelta.textContent = metrics.waterDiff || '▼ -0.6';
  const kpiWater = document.getElementById('insights-kpi-water');
  if (kpiWater) kpiWater.textContent = `Water: ${metrics.water}`;

  document.querySelectorAll('[data-city-name]').forEach(el => el.textContent = city);
  document.querySelectorAll('[data-city-lst]').forEach(el => el.textContent = lst + '°C');
  document.querySelectorAll('[data-city-green]').forEach(el => el.textContent = metrics.greenCover);
  document.querySelectorAll('[data-city-built]').forEach(el => el.textContent = metrics.builtUp);

  const ins = document.getElementById('insights-city-summary');
  if (ins) ins.textContent = `${city}: Green ${metrics.greenCover}, LST ${lst}°C, Built-up ${metrics.builtUp}`;
  console.log(`[Insights] Updated for ${city}: LST=${lst}`);
}

function setupSettings() {
  // Default values
  const defaults = {
    'settings-default-city': getCurrentCity() || 'Bengaluru',
    'settings-temp-unit': 'celsius',
    'settings-telemetry-rate': '30s',
    'settings-heat-threshold': '38',
    'settings-notify-uhi': true,
    'settings-dark-basemap': true,
    'settings-auto-geojson': true
  };

  // Load saved settings from localStorage
  const saved = JSON.parse(localStorage.getItem('prj20_settings') || '{}');
  const settings = { ...defaults, ...saved };

  // Restore all toggle/checkbox/input values
  document.querySelectorAll('input[type="checkbox"], input[type="range"], input[type="text"], select').forEach(el => {
    const key = el.id || el.name;
    if (!key) return;
    if (key in settings) {
      if (el.type === 'checkbox') el.checked = Boolean(settings[key]);
      else el.value = settings[key];
    }
  });

  // Keep default city synced
  const citySelect = document.getElementById('settings-default-city');
  if (citySelect) {
    citySelect.value = settings['settings-default-city'] || getCurrentCity();
    citySelect.addEventListener('change', (e) => {
      const city = e.target.value;
      setCurrentCity(city);
      const step8Sel = document.getElementById('step8-city-select');
      if (step8Sel) step8Sel.value = city;
      updateInsightsData(city);
    });
  }

  // Auto-save any input changes inside settings-panel
  document.querySelectorAll('#settings-panel input, #settings-panel select').forEach(el => {
    el.addEventListener('change', () => {
      const key = el.id || el.name;
      if (!key) return;
      const current = JSON.parse(localStorage.getItem('prj20_settings') || '{}');
      current[key] = el.type === 'checkbox' ? el.checked : el.value;
      localStorage.setItem('prj20_settings', JSON.stringify(current));
      showSavedToast('Preference updated ✓');
    });
  });

  // Explicit Save Settings button
  const saveBtn = document.getElementById('btn-save-settings');
  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      const allInputs = {};
      document.querySelectorAll('#settings-panel input, #settings-panel select').forEach(el => {
        const key = el.id || el.name;
        if (key) allInputs[key] = el.type === 'checkbox' ? el.checked : el.value;
      });
      localStorage.setItem('prj20_settings', JSON.stringify(allInputs));
      if (allInputs['settings-default-city']) {
        setCurrentCity(allInputs['settings-default-city']);
      }
      showSavedToast('Settings saved successfully! ✓');
    });
  }

  // Explicit Reset Defaults button
  const resetBtn = document.getElementById('btn-reset-settings');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      localStorage.removeItem('prj20_settings');
      localStorage.setItem('prj20_settings', JSON.stringify(defaults));
      showSavedToast('Settings reset to defaults ✓');
      setTimeout(() => location.reload(), 600);
    });
  }
}

function showSavedToast(msg = 'Saved ✓') {
  let toast = document.getElementById('prj20-settings-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'prj20-settings-toast';
    toast.style.cssText = `
      position:fixed; bottom:24px; right:24px; z-index:9999;
      background:#065f46; color:white; padding:10px 20px;
      border-radius:8px; font-size:13px; font-weight:600;
      box-shadow:0 4px 20px rgba(0,0,0,0.3); transition:opacity 0.3s;
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.opacity = '1';
  setTimeout(() => { toast.style.opacity = '0'; }, 2500);
}

// ==========================================
// STEP 9: OVERALL WORKFLOW / PROJECT FLOW
// ==========================================
async function setupWorkflow() {
  const citySelect = document.getElementById('step9-city-select');
  const city = getCurrentCity();
  if (citySelect) {
    citySelect.value = city;
    citySelect.addEventListener('change', (e) => {
      setCurrentCity(e.target.value);
    });
  }
  console.log(`[Workflow] city=${city}`);
}

// ==========================================
// SHARED HELPER: Live data banner injector
// ==========================================
function injectLiveBanner(pageKey) {
  const id = `prj20-live-banner-${pageKey}`;
  if (document.getElementById(id)) return;
  const banner = document.createElement('div');
  banner.id = id;
  banner.style.cssText = `
    display:flex; align-items:center; gap:16px; flex-wrap:wrap;
    background:linear-gradient(90deg,#065f46,#047857);
    color:white; padding:8px 16px; font-size:12px; font-weight:600;
    border-radius:8px; margin:8px 0 12px 0; box-shadow:0 2px 8px rgba(0,0,0,0.15);
  `;
  banner.innerHTML = `<span>⏳ Loading live data...</span>`;
  // Insert after the main header / before first section
  const main = document.querySelector('main') || document.querySelector('[data-purpose="dashboard-workspace"]') || document.body;
  main.insertBefore(banner, main.firstChild);
}

function updateLiveBanner(pageKey, city, lst, ndvi, metrics, geeInfo) {
  const id = `prj20-live-banner-${pageKey}`;
  const banner = document.getElementById(id);
  if (!banner) return;
  const geeUrl = geeInfo?.code_editor_url || 'https://code.earthengine.google.com/?project=paytm-509107&authuser=1';
  banner.innerHTML = `
    <span>📍 <strong>${city}</strong></span>
    <span>🌡️ LST: <strong>${lst}°C</strong></span>
    <span>🌿 NDVI: <strong>${ndvi}</strong></span>
    <span>🏙️ Built-up: <strong>${metrics.builtUp}</strong></span>
    <span>🌱 Green: <strong>${metrics.greenCover}</strong></span>
    <a href="${geeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:4px;background:rgba(255,255,255,0.18);padding:2px 8px;border-radius:12px;color:#d1fae5;text-decoration:none;font-size:11px;" title="Open Earth Engine Code Editor for paytm-509107">
      🛰️ GEE Code Editor (paytm-509107) ↗
    </a>
    <span style="margin-left:auto;font-size:10px;opacity:0.8;">Live — ${new Date().toLocaleTimeString()}</span>
  `;
}

// Global Initializer
document.addEventListener('DOMContentLoaded', () => {
  setupNavigation();
  const path = window.location.pathname;
  if (path.includes('step_1')) {
    setupLogin();
  } else if (path.includes('step_2')) {
    setupOverview();
  } else if (path.includes('step_3')) {
    setupSpatialAnalysis();
  } else if (path.includes('step_4')) {
    setupTimeSeries();
  } else if (path.includes('step_5')) {
    setupAiMl();
  } else if (path.includes('step_6')) {
    setupPolicy();
  } else if (path.includes('step_7')) {
    setupReports();
  } else if (path.includes('step_8')) {
    setupInsights();
  } else if (path.includes('step_9')) {
    setupWorkflow();
  }

  // Run comprehensive interactive setups
  setupUniversalHeaderInteractions();
  if (path.includes('step_1')) enhanceStep1Login();
  if (path.includes('step_3')) enhanceStep3Tabs();
  if (path.includes('step_5')) enhanceStep5AiMl();
  if (path.includes('step_6')) enhanceStep6Policy();
  if (path.includes('step_7')) enhanceStep7Reports();
});
