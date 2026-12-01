/* Header + sidebar (design from the Stitch mockups). Usage: const main = Shell.mount('spatial'); */
const Shell = {
  items: [
    ['overview', 'overview.html', 'Home', '(Overview)'],
    ['spatial', 'spatial.html', 'Green Space', '(Spatial analysis)'],
    ['timeseries', 'timeseries.html', 'Heat Analysis', '(Time series)'],
    ['ml', 'ml.html', 'AI Predictions', '(ML models)'],
    ['policy', 'policy.html', 'Policy Impact', ''],
    ['reports', 'reports.html', 'Reports', '& downloads'],
    ['insights', 'insights.html', 'Insights', '& recommendations'],
    ['earthengine', 'earthengine.html', 'Earth Engine', '(GEE Live)'],
  ],
  svgs: {
    'overview': '<svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
    'spatial': '<svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
    'timeseries': '<svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
    'ml': '<svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
    'policy': '<svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
    'reports': '<svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
    'insights': '<svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" stroke-linecap="round" stroke-linejoin="round"></path><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
    'earthengine': '<svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><path d="M2 12h20M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"></path></svg>'
  },
  mount(active) {
    if (!Auth.require()) return null;
    const rawUser = Auth.user();
    const u = {
      username: (rawUser && rawUser.username) ? String(rawUser.username) : 'Admin',
      role: (rawUser && rawUser.role) ? String(rawUser.role) : 'Analyst'
    };
    const nav = this.items.map(([k, href, label, sub]) => {
      const isAct = (k === active);
      const svg = this.svgs[k] || '';
      const cls = isAct
        ? 'flex items-center space-x-3 px-3.5 py-2.5 rounded-xl bg-emerald-600 text-white shadow-md font-bold transition-all'
        : 'flex items-center space-x-3 px-3.5 py-2.5 rounded-xl hover:bg-emerald-900/60 hover:text-white transition-colors text-emerald-100/90';
      const styleAttr = isAct ? 'style="background-color: #059669; color: #ffffff;"' : '';
      return `<a href="${href}" class="${cls}" ${styleAttr}>
        ${svg}
        <div class="leading-tight">
          <span class="block">${label}</span>
          ${sub ? `<span class="text-[10px] font-normal opacity-90 leading-none">${sub}</span>` : ''}
        </div>
      </a>`;
    }).join('');

    document.getElementById('shell').innerHTML = `
    <!-- BEGIN: TopHeader -->
    <header class="relative bg-white border-b border-slate-200 shadow-sm z-30" data-purpose="main-header">
      <!-- City & Green Canopy Vector Background -->
      <div class="absolute inset-0 pointer-events-none opacity-40 z-0 overflow-hidden">
        <svg class="w-full h-full object-cover preserve-3d" fill="none" preserveaspectratio="none" viewBox="0 0 1600 80" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="headerSky" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stop-color="#bae6fd" stop-opacity="0.5"></stop>
              <stop offset="100%" stop-color="#ffffff" stop-opacity="0"></stop>
            </linearGradient>
            <linearGradient id="treeGrad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stop-color="#22c55e" stop-opacity="0.7"></stop>
              <stop offset="100%" stop-color="#15803d" stop-opacity="0.9"></stop>
            </linearGradient>
          </defs>
          <rect fill="url(#headerSky)" height="80" width="1600"></rect>
          <path d="M780 80 V45 H795 V35 H810 V20 H825 V45 H835 V30 H850 V80 Z" fill="#93c5fd" opacity="0.6"></path>
          <path d="M860 80 V40 H875 V25 H895 V15 H910 V25 H925 V80 Z" fill="#60a5fa" opacity="0.5"></path>
          <path d="M930 80 V50 H945 V38 H960 V18 H978 V32 H990 V80 Z" fill="#38bdf8" opacity="0.7"></path>
          <circle cx="750" cy="72" fill="url(#treeGrad)" opacity="0.8" r="24"></circle>
          <circle cx="775" cy="74" fill="url(#treeGrad)" opacity="0.85" r="20"></circle>
          <circle cx="840" cy="75" fill="url(#treeGrad)" opacity="0.85" r="18"></circle>
          <circle cx="920" cy="74" fill="url(#treeGrad)" opacity="0.85" r="22"></circle>
          <circle cx="980" cy="70" fill="url(#treeGrad)" opacity="0.9" r="25"></circle>
        </svg>
      </div>
      <div class="relative z-10 px-5 py-2.5 flex items-center justify-between">
        <!-- Brand & Project Title -->
        <a href="overview.html" class="flex items-center space-x-3.5 hover:opacity-95 transition">
          <div class="rounded-full text-white shadow-md border border-emerald-500/40 shrink-0" style="width:44px;height:44px;border-radius:9999px;background-color:#022c22;display:flex;align-items:center;justify-content:center;">
            <svg class="w-6 h-6 text-emerald-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 008 20C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z"></path>
            </svg>
          </div>
          <div class="leading-snug">
            <h1 class="text-lg font-extrabold text-slate-900 tracking-tight leading-tight">Smart City Resilience</h1>
            <p class="text-xs font-medium text-slate-500 mt-0.5">Urban Green Cover &amp; Heat Monitor</p>
          </div>
        </a>
        <!-- Right Status & Profile -->
        <div class="flex items-center space-x-4">
          <div id="apiStatus" class="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-emerald-800 text-emerald-100 shadow-sm border border-emerald-400/40 text-xs font-medium" style="background-color:#055c3c;color:#ecfdf5;">
            <span>Live Monitoring</span>
            <span class="relative flex h-2 w-2">
              <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75"></span>
              <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
            </span>
            <svg class="w-3.5 h-3.5 text-emerald-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9.348 14.652a3.75 3.75 0 010-5.304m5.304 0a3.75 3.75 0 010 5.304m-7.424 2.12a6.75 6.75 0 010-9.548m9.548 0a6.75 6.75 0 010 9.548" stroke-linecap="round" stroke-linejoin="round"></path></svg>
          </div>
          <div class="relative">
            <button id="notifBtn" type="button" class="relative cursor-pointer p-1.5 bg-slate-100 hover:bg-slate-200 rounded-full transition-colors text-slate-700" title="Notifications">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" stroke-linecap="round" stroke-linejoin="round"></path></svg>
              <span id="notifBadge" class="absolute -top-1 -right-1 bg-red-500 text-white font-bold text-[10px] w-4 h-4 rounded-full flex items-center justify-center border-2 border-white">3</span>
            </button>
            <div id="notifMenu" class="hidden absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 z-50 p-3 text-xs">
              <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                <span class="font-bold text-slate-800">System Notifications</span>
                <button id="notifClear" type="button" class="text-[11px] font-semibold text-emerald-700 hover:underline">Mark all read</button>
              </div>
              <div class="space-y-2 text-slate-600">
                <a href="overview.html" class="block p-2 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition">
                  <div class="font-bold text-emerald-900">GEE Live Data Connected</div>
                  <div class="text-[11px]">Observed + projected 2015–2026 datasets active for Delhi, Bengaluru &amp; Pune.</div>
                </a>
                <a href="insights.html" class="block p-2 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100 transition">
                  <div class="font-bold text-amber-900">Warming Trend Alert</div>
                  <div class="text-[11px]">Pune (+0.24 °C/yr) &amp; Bengaluru (+0.20 °C/yr) show significant LST rise.</div>
                </a>
                <a href="reports.html" class="block p-2 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 transition">
                  <div class="font-bold text-slate-800">All-Years Reports Ready</div>
                  <div class="text-[11px]">2015–2026 CSV, JSON &amp; HTML exports ready in Reports &amp; Downloads.</div>
                </a>
              </div>
            </div>
          </div>
          <div class="relative flex items-center space-x-2 pl-1">
            <button id="userBtn" type="button" class="w-9 h-9 rounded-full bg-emerald-800 text-white flex items-center justify-center font-bold text-xs shadow-sm ring-2 ring-emerald-500 hover:ring-emerald-400 transition cursor-pointer" style="background-color:#065f46;color:#ffffff;" title="User Settings: ${esc(u.username)}">
              <svg class="w-5 h-5 text-emerald-100" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" stroke-linecap="round" stroke-linejoin="round"></path><circle cx="12" cy="7" r="4"></circle></svg>
            </button>
            <div id="userMenu" class="hidden absolute right-0 top-11 w-64 bg-white rounded-xl shadow-xl border border-slate-200 z-50 p-3 text-xs">
              <div class="pb-2 mb-2 border-b border-slate-100">
                <div class="font-bold text-slate-900 text-sm">${esc(u.username)}</div>
                <div class="text-[11px] text-slate-500 uppercase font-semibold">Role: ${esc(u.role)}</div>
              </div>
              <label class="block text-[11px] font-semibold text-slate-600 mb-2">Default City
                <select id="userCityPref" class="mt-1 w-full rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800" style="padding:5px 8px;">
                  <option value="all" ${(localStorage.getItem('prj20_city') || 'all') === 'all' ? 'selected' : ''}>All Cities (Combined)</option>
                  <option value="delhi" ${localStorage.getItem('prj20_city') === 'delhi' ? 'selected' : ''}>Delhi</option>
                  <option value="bengaluru" ${localStorage.getItem('prj20_city') === 'bengaluru' ? 'selected' : ''}>Bengaluru</option>
                  <option value="pune" ${localStorage.getItem('prj20_city') === 'pune' ? 'selected' : ''}>Pune</option>
                </select>
              </label>
              <button id="userLogoutBtn" type="button" class="w-full mt-1 py-1.5 px-3 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs flex items-center justify-center gap-1.5 transition">
                <i class="fa-solid fa-right-from-bracket"></i> Log out
              </button>
            </div>
            <button id="logoutBtn" title="Log out" class="ml-1 p-2 text-slate-400 hover:text-red-600 transition"><i class="fa-solid fa-right-from-bracket"></i></button>
          </div>
        </div>
      </div>
    </header>
    <!-- END: TopHeader -->
    <div class="flex flex-1 overflow-hidden" style="height:calc(100vh - 64px)">
      <!-- BEGIN: Sidebar -->
      <aside class="w-60 bg-emerald-950 flex flex-col justify-between shrink-0 shadow-xl border-r border-emerald-900 text-emerald-100 z-20" style="background-color: #03261d; color: #ecfdf5;">
        <nav class="p-3.5 space-y-1.5 text-xs font-semibold">${nav}</nav>
        <div class="p-3 m-3 rounded-2xl bg-gradient-to-b from-emerald-800 to-emerald-950 border border-emerald-500/30 overflow-hidden relative shadow-lg text-center" style="background: linear-gradient(180deg, #065f46 0%, #022c22 100%);">
          <div class="flex justify-center mb-1.5">
            <div class="rounded-full shadow-md" style="width:44px;height:44px;border-radius:9999px;background-color:#022c22;border:1px solid rgba(16,185,129,0.45);display:flex;align-items:center;justify-content:center;">
              <svg class="w-6 h-6 text-emerald-400" fill="currentColor" viewBox="0 0 24 24"><path d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 008 20C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z"></path></svg>
            </div>
          </div>
          <h4 class="text-xs font-bold text-white tracking-wide">Smart Cities Mission</h4>
          <p class="text-[10px] text-emerald-300 mt-0.5">Greener • Cooler • Resilient</p>
        </div>
      </aside>
      <!-- END: Sidebar -->
      <main id="main" class="flex-1 overflow-y-auto px-6 py-4 space-y-4 custom-scrollbar bg-[#f8fafc]"></main>
    </div>`;
    document.getElementById('logoutBtn').onclick = Auth.logout;
    const notifBtn = document.getElementById('notifBtn');
    const notifMenu = document.getElementById('notifMenu');
    const notifBadge = document.getElementById('notifBadge');
    const notifClear = document.getElementById('notifClear');
    const userBtn = document.getElementById('userBtn');
    const userMenu = document.getElementById('userMenu');
    const userCityPref = document.getElementById('userCityPref');
    const userLogoutBtn = document.getElementById('userLogoutBtn');
    if (notifBtn && notifMenu) {
      notifBtn.onclick = e => { e.stopPropagation(); notifMenu.classList.toggle('hidden'); if (userMenu) userMenu.classList.add('hidden'); };
    }
    if (notifClear && notifBadge) {
      notifClear.onclick = e => { e.stopPropagation(); notifBadge.classList.add('hidden'); notifMenu.classList.add('hidden'); };
    }
    if (userBtn && userMenu) {
      userBtn.onclick = e => { e.stopPropagation(); userMenu.classList.toggle('hidden'); if (notifMenu) notifMenu.classList.add('hidden'); };
    }
    if (userCityPref) {
      userCityPref.onchange = e => { localStorage.setItem('prj20_city', e.target.value); location.reload(); };
    }
    if (userLogoutBtn) {
      userLogoutBtn.onclick = Auth.logout;
    }
    document.addEventListener('click', () => {
      if (notifMenu) notifMenu.classList.add('hidden');
      if (userMenu) userMenu.classList.add('hidden');
    });
    if (notifMenu) notifMenu.onclick = e => e.stopPropagation();
    if (userMenu) userMenu.onclick = e => e.stopPropagation();
    return document.getElementById('main');
  },
};
