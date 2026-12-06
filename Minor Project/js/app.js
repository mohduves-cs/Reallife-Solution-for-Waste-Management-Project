const State = {
  currentUser: null,
  users: [],
  collectors: [],
  categories: [],
  complaints: [],
  dbInfo: { engine: 'MongoDB Atlas', database: 'swachh_acropolis', cluster: 'Cluster0 (AWS Mumbai)' },
  dbView: { collection: 'complaints', search: '' },
  activeTab: 'home',
  currentFilter: { status: 'All', wasteType: 'All', search: '' },
  quiz: { currentIndex: 0, score: 0, total: 5, items: [], answered: false },
  charts: { categoryChart: null, statusChart: null }
};

const $ = (id) => document.getElementById(id);
const setText = (id, v) => { const el = $(id); if (el) el.textContent = v; };
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const WASTE_META = {
  Wet: { badge: 'badge-wet', pill: 'bg-emerald-100 text-emerald-800 border-emerald-300', border: 'border-emerald-500', bin: 'WET (Green Bin)', icon: '🟢', short: '🟢 Wet' },
  Dry: { badge: 'badge-dry', pill: 'bg-blue-100 text-blue-800 border-blue-300', border: 'border-blue-500', bin: 'DRY (Blue Bin)', icon: '🔵', short: '🔵 Dry' },
  Hazard: { badge: 'badge-hazard', pill: 'bg-rose-100 text-rose-800 border-rose-300', border: 'border-rose-500', bin: 'HAZARD (Red Bin)', icon: '🔴', short: '🔴 Hazard' }
};
const STATUS_CLASS = { Pending: 'badge-pending', Assigned: 'badge-assigned', Resolved: 'badge-resolved' };
const URGENCY_CLASS = {
  Urgent: 'text-rose-600 bg-rose-50 border-rose-200 font-bold',
  High: 'text-amber-600 bg-amber-50 border-amber-200 font-semibold',
  Normal: 'text-slate-600 bg-slate-50 border-slate-200'
};
const ROLE_BADGE = {
  admin: 'bg-amber-100 text-amber-800',
  collector: 'bg-purple-100 text-purple-800',
  resident: 'bg-emerald-100 text-emerald-800'
};

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

const ApiStore = {
  applyBootstrap(data) {
    State.currentUser = data.user || null;
    State.users = data.users || [];
    State.collectors = data.collectors || [];
    State.categories = data.categories || [];
    State.complaints = data.complaints || [];
    if (data.dbInfo) State.dbInfo = data.dbInfo;
  },
  async init() {
    this.setDbBadge('connecting');
    try {
      this.applyBootstrap(await apiFetch('/api/bootstrap'));
      this.setDbBadge('connected');
    } catch (err) {
      this.setDbBadge('error');
      showToast(err.message || 'Could not reach cloud database.', 'error');
    }
  },
  setDbBadge(status) {
    const b = $('dbStatusBadge');
    if (!b) return;
    const cfg = {
      connected: ['bg-emerald-50 text-emerald-700 border-emerald-200', 'bg-emerald-500', 'MongoDB Cloud'],
      connecting: ['bg-amber-50 text-amber-700 border-amber-200', 'bg-amber-500 animate-pulse', 'Connecting DB...'],
      error: ['bg-rose-50 text-rose-700 border-rose-200', 'bg-rose-500', 'DB Disconnected']
    }[status];
    b.className = `hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${cfg[0]}`;
    b.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${cfg[1]}"></span>${cfg[2]}`;
  },
  async resetDefaults() {
    if (!UserManager.isAdmin()) return showToast('Only an Admin can reset the cloud database.', 'error');
    if (!confirm('Reset all MongoDB collections back to project defaults?')) return;
    try {
      this.applyBootstrap(await apiFetch('/api/reset', { method: 'POST' }));
      showToast('MongoDB database reset to defaults.', 'success');
      App.refreshCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
};

const UserManager = {
  getCurrentUser: () => State.currentUser,
  isAdmin: () => State.currentUser?.role === 'admin',
  isStaffOrAdmin: () => ['admin', 'collector'].includes(State.currentUser?.role),
  async login(identifier, password) {
    const data = await apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) });
    await ApiStore.init();
    App.refreshCurrentView();
    return data.user;
  },
  async register(payload) {
    const data = await apiFetch('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) });
    await ApiStore.init();
    App.refreshCurrentView();
    return data.user;
  },
  async logout() {
    try { await apiFetch('/api/auth/logout', { method: 'POST' }); } catch {}
    await ApiStore.init();
    showToast('Signed out successfully.', 'info');
    App.refreshCurrentView();
  }
};

const ComplaintManager = {
  getAll: () => State.complaints,
  getById: (id) => State.complaints.find((c) => Number(c.id) === Number(id)),
  async fetchById(id) {
    const { complaint } = await apiFetch(`/api/complaints/${Number(id)}`);
    if (complaint) {
      const idx = State.complaints.findIndex((c) => Number(c.id) === Number(complaint.id));
      if (idx >= 0) State.complaints[idx] = complaint;
      else State.complaints.unshift(complaint);
    }
    return complaint;
  },
  getFiltered(st, wt, q) {
    const t = (q || '').toLowerCase();
    return State.complaints.filter((c) =>
      (st === 'All' || c.status.toLowerCase() === st.toLowerCase()) &&
      (wt === 'All' || c.wasteType.toLowerCase() === wt.toLowerCase()) &&
      (!t || `${c.location} ${c.description} ${c.id} ${c.submittedBy}`.toLowerCase().includes(t))
    );
  },
  async create(location, wasteType, description, urgency, photo) {
    const { complaint } = await apiFetch('/api/complaints', {
      method: 'POST',
      body: JSON.stringify({ location, wasteType, description, urgency: urgency || 'Normal', photo: photo || '' })
    });
    State.complaints.unshift(complaint);
    return complaint;
  },
  async assignCollector(cid, collectorId, remarks) {
    const { complaint, collector } = await apiFetch(`/api/complaints/${Number(cid)}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({ collectorId, remarks })
    });
    const idx = State.complaints.findIndex((c) => Number(c.id) === Number(cid));
    if (idx >= 0) State.complaints[idx] = complaint;
    if (collector) {
      const colIdx = State.collectors.findIndex((x) => x.id === collector.id);
      if (colIdx >= 0) State.collectors[colIdx] = collector;
    }
    return complaint;
  },
  async resolve(cid, remarks) {
    const { complaint } = await apiFetch(`/api/complaints/${Number(cid)}/resolve`, {
      method: 'PATCH',
      body: JSON.stringify({ remarks })
    });
    const idx = State.complaints.findIndex((c) => Number(c.id) === Number(cid));
    if (idx >= 0) State.complaints[idx] = complaint;
    return complaint;
  }
};

const SegregationGuide = {
  search(q = '', cat = 'All') {
    const t = q.trim().toLowerCase();
    return State.categories.filter((i) =>
      (cat === 'All' || i.category.toLowerCase() === cat.toLowerCase()) &&
      (!t || `${i.name} ${i.disposalGuide} ${i.recyclingTip}`.toLowerCase().includes(t))
    );
  },
  renderCards(containerId = 'guideCardsGrid', filter = 'All', search = '') {
    const el = $(containerId);
    if (!el) return;
    const items = this.search(search, filter);
    if (!items.length) {
      el.innerHTML = `<div class="col-span-full py-12 text-center text-slate-500 bg-white rounded-xl border border-dashed border-slate-300"><div class="text-4xl mb-3">🔍</div><p class="font-medium">No items found matching "${escapeHtml(search)}"</p><p class="text-sm text-slate-400 mt-1">Try "banana", "bottle", "battery", or "paper"</p></div>`;
      return;
    }
    el.innerHTML = items.map((i) => {
      const m = WASTE_META[i.category] || WASTE_META.Hazard;
      return `<div class="bg-white rounded-xl shadow-sm border ${m.border} border-t-4 p-5 hover:shadow-md transition-all flex flex-col justify-between">
        <div><div class="flex items-start justify-between gap-3 mb-2"><div class="flex items-center gap-2"><span class="text-2xl">${escapeHtml(i.icon || '📦')}</span><h4 class="font-bold text-slate-800 text-base leading-tight">${escapeHtml(i.name)}</h4></div><span class="px-2.5 py-0.5 rounded-full text-xs font-semibold border ${m.pill} whitespace-nowrap">${m.bin}</span></div>
        <div class="mt-3 space-y-2 text-xs"><div class="bg-slate-50 p-2.5 rounded-lg border border-slate-100"><span class="font-semibold text-slate-700 block mb-1">🗑️ How to Dispose:</span><p class="text-slate-600 leading-relaxed">${escapeHtml(i.disposalGuide)}</p></div>
        <div class="bg-amber-50/60 p-2.5 rounded-lg border border-amber-200/50"><span class="font-semibold text-amber-900 block mb-1">♻️ Eco / Recycling Impact:</span><p class="text-amber-800 leading-relaxed">${escapeHtml(i.recyclingTip)}</p></div></div></div>
        <div class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400"><span>SWM Rules 2016</span><span class="font-mono">#CAT-${String(i.id).padStart(3, '0')}</span></div></div>`;
    }).join('');
  },
  initQuiz() {
    State.quiz = { currentIndex: 0, score: 0, total: 5, items: [...QUIZ_ITEMS].sort(() => 0.5 - Math.random()).slice(0, 5), answered: false };
    this.renderQuizStep();
  },
  renderQuizStep() {
    const el = $('quizContainer');
    if (!el) return;
    const q = State.quiz;
    if (q.currentIndex >= q.total) {
      const pct = (q.score / q.total) * 100;
      const t = pct >= 80 ? '🌟 Eco Champion!' : pct >= 60 ? '👍 Good Knowledge!' : '🌱 Keep Practicing!';
      el.innerHTML = `<div class="text-center py-8"><div class="text-6xl mb-3">${pct >= 80 ? '🏆' : '📚'}</div><h3 class="text-2xl font-bold text-slate-800">${t}</h3><p class="text-slate-600 mt-2">You scored <span class="font-bold text-emerald-600 text-xl">${q.score}</span> / <span class="font-bold text-slate-800 text-xl">${q.total}</span></p><button onclick="SegregationGuide.initQuiz()" class="mt-6 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg shadow-sm transition">🔄 Try Again</button></div>`;
      return;
    }
    const cur = q.items[q.currentIndex];
    const btns = [
      ['Wet', 'emerald', '🟢 WET BIN', 'Biodegradable', '🌱'],
      ['Dry', 'blue', '🔵 DRY BIN', 'Recyclable', '♻️'],
      ['Hazard', 'rose', '🔴 HAZARD BIN', 'Toxic / E-Waste', '☣️']
    ].map(([k, c, label, sub, ico]) =>
      `<button onclick="SegregationGuide.submitAnswer('${k}')" class="group p-4 rounded-xl border-2 border-${c}-500 bg-${c}-50 hover:bg-${c}-500 hover:text-white transition-all text-left flex items-center justify-between"><div><span class="font-bold text-base block group-hover:text-white text-${c}-800">${label}</span><span class="text-xs text-${c}-700 group-hover:text-${c}-100">${sub}</span></div><span class="text-2xl">${ico}</span></button>`
    ).join('');
    el.innerHTML = `<div class="space-y-6"><div class="flex items-center justify-between text-xs font-semibold text-slate-500 border-b border-slate-100 pb-3"><span>Question ${q.currentIndex + 1} of ${q.total}</span><span class="bg-slate-100 px-3 py-1 rounded-full text-slate-700">Score: ${q.score} / ${q.currentIndex}</span></div>
      <div class="text-center py-4 bg-slate-50 rounded-xl border border-slate-200"><span class="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">Which bin does this belong in?</span><h4 class="text-2xl font-black text-slate-800">${escapeHtml(cur.item)}</h4></div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">${btns}</div><div id="quizFeedback" class="hidden"></div></div>`;
  },
  submitAnswer(sel) {
    if (State.quiz.answered) return;
    State.quiz.answered = true;
    const cur = State.quiz.items[State.quiz.currentIndex];
    const ok = sel.toLowerCase() === cur.correct.toLowerCase();
    if (ok) { State.quiz.score++; try { confetti({ particleCount: 40, spread: 60, origin: { y: 0.7 } }); } catch {} }
    const fb = $('quizFeedback');
    if (fb) {
      fb.className = `p-4 rounded-xl border ${ok ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-rose-50 border-rose-300 text-rose-900'} block`;
      fb.innerHTML = `<div class="flex items-start gap-3"><span class="text-2xl">${ok ? '✅' : '❌'}</span><div class="flex-1"><h5 class="font-bold text-sm">${ok ? 'Correct!' : 'Incorrect! It belongs in the ' + cur.correct.toUpperCase() + ' bin.'}</h5><p class="text-xs mt-1">${escapeHtml(cur.reason)}</p><button onclick="SegregationGuide.nextQuiz()" class="mt-3 px-4 py-1.5 bg-slate-800 text-white text-xs font-semibold rounded-lg hover:bg-slate-900 transition">Next ➔</button></div></div>`;
    }
  },
  nextQuiz() { State.quiz.currentIndex++; State.quiz.answered = false; this.renderQuizStep(); }
};

const ReportGenerator = {
  getStats() {
    const all = State.complaints, t = all.length;
    const count = (k, v) => all.filter((c) => c[k] === v).length;
    const resolved = count('status', 'Resolved');
    return {
      total: t, pending: count('status', 'Pending'), assigned: count('status', 'Assigned'), resolved,
      wetCount: count('wasteType', 'Wet'), dryCount: count('wasteType', 'Dry'), hazardCount: count('wasteType', 'Hazard'),
      rate: t ? Math.round((resolved / t) * 100) : 0
    };
  },
  renderCharts() {
    const s = this.getStats();
    if (typeof Chart !== 'undefined') {
      const c1 = $('categoryChartCanvas');
      if (c1) {
        State.charts.categoryChart?.destroy();
        State.charts.categoryChart = new Chart(c1, {
          type: 'doughnut',
          data: { labels: ['Wet (Organic)', 'Dry (Recyclable)', 'Hazardous'], datasets: [{ data: [s.wetCount, s.dryCount, s.hazardCount], backgroundColor: ['#10b981', '#2563eb', '#ef4444'], borderWidth: 2, borderColor: '#fff' }] },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } } }
        });
      }
      const c2 = $('statusChartCanvas');
      if (c2) {
        State.charts.statusChart?.destroy();
        State.charts.statusChart = new Chart(c2, {
          type: 'bar',
          data: { labels: ['Pending', 'Assigned', 'Resolved'], datasets: [{ label: 'Count', data: [s.pending, s.assigned, s.resolved], backgroundColor: ['#f59e0b', '#6366f1', '#10b981'], borderRadius: 6 }] },
          options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }, plugins: { legend: { display: false } } }
        });
      }
    }
    const vals = {
      repTotal: s.total, kpiTotal: s.total, repPending: s.pending, kpiPending: s.pending,
      repAssigned: s.assigned, kpiAssigned: s.assigned, repResolved: s.resolved, kpiResolved: s.resolved,
      repRate: `${s.rate}%`, repWet: s.wetCount, repDry: s.dryCount, repHazard: s.hazardCount, kpiHazard: s.hazardCount
    };
    Object.entries(vals).forEach(([id, v]) => setText(id, v));
  },
  printReport() {
    setText('printDate', new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }));
    window.print();
  }
};

const DB_TABLES = {
  complaints: {
    sub: 'Live campus waste complaints stored in MongoDB',
    cols: ['ID', 'Location', 'Category', 'Urgency', 'Status', 'Collector', 'Submitted By', 'Created', 'Resolved', 'Remarks'],
    get: () => State.complaints,
    match: (r) => `${r.id} ${r.location} ${r.wasteType} ${r.status} ${r.collectorName} ${r.submittedBy} ${r.description} ${r.remarks}`,
    row: (c) => `<tr class="hover:bg-slate-50 transition-colors">
      <td class="py-3 px-4 font-mono font-bold text-slate-900">#${c.id}</td>
      <td class="py-3 px-4 font-semibold text-slate-800 min-w-[160px]">${escapeHtml(c.location)}<div class="text-[11px] font-normal text-slate-500 mt-0.5 line-clamp-2">${escapeHtml(c.description)}</div></td>
      <td class="py-3 px-4"><span class="px-2 py-0.5 rounded text-[11px] font-semibold ${WASTE_META[c.wasteType]?.badge || ''}">${escapeHtml(c.wasteType)}</span></td>
      <td class="py-3 px-4 text-slate-700 font-medium">${escapeHtml(c.urgency || 'Normal')}</td>
      <td class="py-3 px-4"><span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_CLASS[c.status] || ''}">${escapeHtml(c.status)}</span></td>
      <td class="py-3 px-4 text-slate-700">${escapeHtml(c.collectorName || 'Unassigned')}</td>
      <td class="py-3 px-4 text-slate-600">${escapeHtml(c.submittedBy)}</td>
      <td class="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">${escapeHtml(c.createdAt)}</td>
      <td class="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">${escapeHtml(c.resolvedAt || '—')}</td>
      <td class="py-3 px-4 text-slate-600 min-w-[180px]">${escapeHtml(c.remarks || '—')}</td>
    </tr>`
  },
  collectors: {
    sub: 'Sanitation staff roster and task counts in MongoDB',
    cols: ['Collector ID', 'Name', 'Assigned Area', 'Phone', 'Status', 'Tasks', 'Rating'],
    get: () => State.collectors,
    match: (r) => `${r.id} ${r.name} ${r.area} ${r.phone} ${r.status}`,
    row: (cl) => `<tr class="hover:bg-slate-50 transition-colors">
      <td class="py-3 px-4 font-mono font-bold text-slate-900">${escapeHtml(cl.id)}</td>
      <td class="py-3 px-4 font-semibold text-slate-800">${escapeHtml(cl.name)}</td>
      <td class="py-3 px-4 text-slate-600">${escapeHtml(cl.area)}</td>
      <td class="py-3 px-4 font-mono text-slate-600">${escapeHtml(cl.phone)}</td>
      <td class="py-3 px-4"><span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${cl.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${escapeHtml(cl.status)}</span></td>
      <td class="py-3 px-4 font-bold text-slate-800">${cl.tasks}</td>
      <td class="py-3 px-4 font-semibold text-amber-600">${cl.rating} ★</td>
    </tr>`
  },
  users: {
    sub: 'Registered campus accounts in MongoDB (password hashes omitted)',
    cols: ['Username', 'Name', 'Role', 'Roll / Staff ID', 'Email', 'Phone'],
    get: () => State.users,
    match: (r) => `${r.username} ${r.name} ${r.role} ${r.roll} ${r.email}`,
    row: (u) => `<tr class="hover:bg-slate-50 transition-colors">
      <td class="py-3 px-4 font-mono font-bold text-slate-900">${escapeHtml(u.username)}</td>
      <td class="py-3 px-4 font-semibold text-slate-800">${escapeHtml(u.name)}</td>
      <td class="py-3 px-4"><span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${ROLE_BADGE[u.role] || ROLE_BADGE.resident}">${escapeHtml(u.role)}</span></td>
      <td class="py-3 px-4 font-mono text-slate-600">${escapeHtml(u.roll || '—')}</td>
      <td class="py-3 px-4 text-slate-600">${escapeHtml(u.email)}</td>
      <td class="py-3 px-4 font-mono text-slate-500">${escapeHtml(u.phone || '—')}</td>
    </tr>`
  },
  categories: {
    sub: 'Waste segregation catalog stored in MongoDB',
    cols: ['ID', 'Item Name', 'Category', 'Bin', 'Disposal Guide', 'Recycling Impact'],
    get: () => State.categories,
    match: (r) => `${r.id} ${r.name} ${r.category} ${r.disposalGuide} ${r.recyclingTip}`,
    row: (cat) => `<tr class="hover:bg-slate-50 transition-colors">
      <td class="py-3 px-4 font-mono font-bold text-slate-900">#${cat.id}</td>
      <td class="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">${escapeHtml(cat.icon || '📦')} ${escapeHtml(cat.name)}</td>
      <td class="py-3 px-4"><span class="px-2 py-0.5 rounded text-[11px] font-semibold ${WASTE_META[cat.category]?.badge || ''}">${escapeHtml(cat.category)}</span></td>
      <td class="py-3 px-4 uppercase font-bold text-[11px] text-slate-600">${escapeHtml(cat.binColor)}</td>
      <td class="py-3 px-4 text-slate-600 min-w-[200px]">${escapeHtml(cat.disposalGuide)}</td>
      <td class="py-3 px-4 text-slate-600 min-w-[200px]">${escapeHtml(cat.recyclingTip)}</td>
    </tr>`
  }
};

const DatabaseViewer = {
  selectCollection(name) {
    State.dbView.collection = name;
    document.querySelectorAll('.db-collection-btn').forEach((btn) => {
      const on = btn.getAttribute('data-db-collection') === name;
      btn.className = on
        ? 'db-collection-btn text-left p-4 rounded-xl border-2 border-slate-900 bg-slate-900 text-white shadow-sm transition'
        : 'db-collection-btn text-left p-4 rounded-xl border border-slate-200 bg-white text-slate-800 hover:border-slate-400 shadow-sm transition';
    });
    this.render();
  },
  setSearch(q) { State.dbView.search = q || ''; this.render(); },
  async refresh() {
    await ApiStore.init();
    App.refreshCurrentView();
    showToast('Synced live tables from MongoDB Atlas.', 'success');
  },
  render() {
    if (State.dbInfo) setText('dbViewerMeta', `${State.dbInfo.engine} • ${State.dbInfo.database} • ${State.dbInfo.cluster}`);
    setText('dbCountComplaints', State.complaints.length);
    setText('dbCountCollectors', State.collectors.length);
    setText('dbCountUsers', State.users.length);
    setText('dbCountCategories', State.categories.length);

    const head = $('dbTableHead'), body = $('dbTableBody');
    if (!head || !body) return;
    const col = State.dbView.collection || 'complaints';
    const def = DB_TABLES[col] || DB_TABLES.complaints;
    const q = (State.dbView.search || '').trim().toLowerCase();
    const rows = def.get().filter((r) => !q || def.match(r).toLowerCase().includes(q));

    setText('dbActiveTitle', `Collection: ${col} (${rows.length} rows)`);
    setText('dbActiveSubtitle', def.sub);
    head.innerHTML = `<tr>${def.cols.map((c) => `<th class="py-3 px-4">${c}</th>`).join('')}</tr>`;
    body.innerHTML = rows.length ? rows.map(def.row).join('') : `<tr><td colspan="${def.cols.length}" class="py-10 text-center text-slate-400">No matching rows in ${col}.</td></tr>`;
  }
};

const PhotoHandler = {
  currentPhoto: '',
  init() {
    const input = $('photoFileInput'), preview = $('photoPreviewArea');
    if (!input) return;
    input.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return this.clear();
      if (!file.type.startsWith('image/')) { showToast('Please select an image file (JPG, PNG, etc).', 'error'); return this.clear(); }
      if (file.size > 5 * 1024 * 1024) { showToast('Image must be under 5 MB.', 'error'); return this.clear(); }
      const reader = new FileReader();
      reader.onload = (ev) => this.compressImage(ev.target.result, (url) => {
        this.currentPhoto = url;
        if (preview) {
          preview.innerHTML = `<div class="relative inline-block"><img src="${url}" alt="Complaint photo" class="w-full max-h-48 object-cover rounded-lg border border-slate-300 shadow-sm"><button type="button" onclick="PhotoHandler.clear()" class="absolute -top-2 -right-2 w-6 h-6 bg-rose-600 text-white rounded-full text-xs font-bold flex items-center justify-center shadow hover:bg-rose-700 transition" title="Remove photo">✕</button></div><p class="text-[11px] text-emerald-600 font-medium mt-1.5">✓ Photo attached — ${escapeHtml(file.name)}</p>`;
          preview.classList.remove('hidden');
        }
      });
      reader.readAsDataURL(file);
    });
  },
  compressImage(dataUrl, cb) {
    const img = new Image();
    img.onload = () => {
      let { width: w, height: h } = img, max = 1024;
      if (w > max || h > max) { if (w > h) { h = Math.round((h * max) / w); w = max; } else { w = Math.round((w * max) / h); h = max; } }
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      cb(c.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => cb(dataUrl);
    img.src = dataUrl;
  },
  clear() {
    this.currentPhoto = '';
    if ($('photoFileInput')) $('photoFileInput').value = '';
    const p = $('photoPreviewArea');
    if (p) { p.innerHTML = ''; p.classList.add('hidden'); }
  },
  getPhoto: () => PhotoHandler.currentPhoto
};

const App = {
  async init() {
    document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => this.switchTab(b.getAttribute('data-tab'))));
    this.setupAuthForms();
    this.setupForm();
    const sel = $('complaintLocation');
    if (sel) sel.innerHTML = `<option value="" disabled selected>— Select Campus Location —</option>${CAMPUS_LOCATIONS.map((l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`).join('')}<option value="Other">Other (Specify in Description)</option>`;
    this.setupFilters();
    PhotoHandler.init();
    this.renderIndoreFacts();
    this.switchTab('home');
    await ApiStore.init();
    this.refreshCurrentView();
    SegregationGuide.initQuiz();
  },

  switchTab(tab) {
    State.activeTab = tab;
    document.querySelectorAll('[data-tab]').forEach((b) => {
      const on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('bg-slate-900', on); b.classList.toggle('text-white', on); b.classList.toggle('shadow-sm', on);
      b.classList.toggle('text-slate-600', !on); b.classList.toggle('hover:bg-slate-100', !on);
    });
    document.querySelectorAll('.app-section').forEach((s) => s.classList.add('hidden'));
    $('section-' + tab)?.classList.remove('hidden');
    if (tab === 'report-complaint') this.updateAuthGates();
    if (tab === 'admin-dashboard') this.renderAdminTable();
    if (tab === 'segregation-guide') SegregationGuide.renderCards('guideCardsGrid');
    if (tab === 'reports') setTimeout(() => ReportGenerator.renderCharts(), 50);
    if (tab === 'track-status') this.renderRecentList();
    if (tab === 'database') DatabaseViewer.render();
  },

  updateUserBadge() {
    const u = UserManager.getCurrentUser();
    const er = $('userBadgeRole'), ea = $('userBadgeAvatar'), fs = $('formSubmittedBy');
    if (u) {
      setText('userBadgeName', u.name);
      if (er) { er.textContent = u.role.toUpperCase(); er.className = `text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded ${ROLE_BADGE[u.role] || ROLE_BADGE.resident}`; }
      if (ea) {
        ea.textContent = u.avatar || u.name.substring(0, 2).toUpperCase();
        ea.className = `w-8 h-8 rounded-lg text-white font-bold text-xs flex items-center justify-center shadow-sm ${u.role === 'admin' ? 'bg-amber-600' : u.role === 'collector' ? 'bg-purple-600' : 'bg-emerald-600'}`;
      }
      if (fs) fs.value = `${u.name} (${u.roll || u.role})`;
      $('loginBtn')?.classList.add('hidden');
      $('logoutBtn')?.classList.remove('hidden');
      $('resetDbBtn')?.classList.toggle('hidden', u.role !== 'admin');
      $('resetDbBtn')?.classList.toggle('lg:flex', u.role === 'admin');
    } else {
      setText('userBadgeName', 'Guest Viewer');
      if (er) { er.textContent = 'GUEST'; er.className = 'text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-slate-200 text-slate-600'; }
      if (ea) { ea.textContent = 'G'; ea.className = 'w-8 h-8 rounded-lg bg-slate-600 text-white font-bold text-xs flex items-center justify-center shadow-sm'; }
      if (fs) fs.value = 'Not signed in';
      $('loginBtn')?.classList.remove('hidden');
      $('logoutBtn')?.classList.add('hidden');
      $('resetDbBtn')?.classList.add('hidden');
      $('resetDbBtn')?.classList.remove('lg:flex');
    }
    this.updateAuthGates();
  },

  updateAuthGates() {
    const signedIn = Boolean(UserManager.getCurrentUser());
    $('reportAuthNotice')?.classList.toggle('hidden', signedIn);
    $('complaintFormCard')?.classList.toggle('hidden', !signedIn);
    $('adminAuthNotice')?.classList.toggle('hidden', UserManager.isStaffOrAdmin());
  },

  setupAuthForms() {
    const bind = (formId, errId, btnId, busyText, idleText, run) => {
      const form = $(formId);
      if (!form) return;
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errBox = $(errId), btn = $(btnId);
        errBox?.classList.add('hidden');
        if (btn) { btn.disabled = true; btn.textContent = busyText; }
        try {
          await run(form);
        } catch (err) {
          if (errBox) { errBox.textContent = err.message; errBox.classList.remove('hidden'); }
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = idleText; }
        }
      });
    };
    bind('loginForm', 'loginError', 'loginSubmitBtn', 'Signing in...', 'Sign In ➔', async (f) => {
      const user = await UserManager.login($('loginIdentifier').value.trim(), $('loginPassword').value);
      f.reset(); closeModal('authModal');
      showToast(`Welcome back, ${user.name} (${user.role.toUpperCase()})!`, 'success');
    });
    bind('registerForm', 'registerError', 'registerSubmitBtn', 'Creating account...', 'Create Resident Account ➔', async (f) => {
      const user = await UserManager.register({
        name: $('regName').value.trim(), roll: $('regRoll').value.trim(), username: $('regUsername').value.trim(),
        phone: $('regPhone').value.trim(), email: $('regEmail').value.trim(), password: $('regPassword').value
      });
      f.reset(); closeModal('authModal');
      showToast(`Account created! Signed in as ${user.name}.`, 'success');
    });
  },

  setupForm() {
    document.querySelectorAll('.waste-type-btn').forEach((card) => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.waste-type-btn').forEach((c) => c.classList.remove('active-wet', 'active-dry', 'active-hazard', 'ring-2'));
        const t = card.getAttribute('data-type');
        $('complaintWasteType').value = t;
        card.classList.add(t === 'Wet' ? 'active-wet' : t === 'Dry' ? 'active-dry' : 'active-hazard', 'ring-2');
      });
    });
    const form = $('complaintForm');
    if (form) form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!UserManager.getCurrentUser()) { openAuthModal('login'); return showToast('Please sign in to submit a complaint.', 'error'); }
      const loc = $('complaintLocation').value, wt = $('complaintWasteType').value, desc = $('complaintDescription').value.trim(), urg = $('complaintUrgency').value;
      if (!loc) return showToast('Select a campus location.', 'error');
      if (!wt) return showToast('Choose a waste category.', 'error');
      if (!desc) return showToast('Write a brief description.', 'error');
      const btn = form.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.textContent = 'Saving to MongoDB...'; }
      try {
        const nc = await ComplaintManager.create(loc, wt, desc, urg, PhotoHandler.getPhoto());
        form.reset(); PhotoHandler.clear(); this.updateUserBadge();
        document.querySelectorAll('.waste-type-btn').forEach((c) => c.classList.remove('active-wet', 'active-dry', 'active-hazard', 'ring-2'));
        $('complaintWasteType').value = '';
        showToast(`Complaint #${nc.id} saved to MongoDB!`, 'success');
        this.showComplaintResult(nc); this.renderAdminTable(); ReportGenerator.renderCharts(); DatabaseViewer.render();
        $('newComplaintResult')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (err) { showToast(err.message, 'error'); }
      finally { if (btn) { btn.disabled = false; btn.textContent = 'Submit Complaint ➔'; } }
    });
  },

  showComplaintResult(c) {
    const box = $('newComplaintResult');
    if (!box) return;
    box.classList.remove('hidden');
    const m = WASTE_META[c.wasteType] || WASTE_META.Hazard;
    box.innerHTML = `<div class="bg-emerald-50 border border-emerald-300 rounded-2xl p-6 shadow-sm space-y-4 animate-fade-in">
      <div class="flex items-center gap-3"><div class="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center text-lg font-bold shadow">✓</div>
      <div><h3 class="text-lg font-bold text-emerald-900">Complaint Registered in Cloud Database!</h3><p class="text-xs text-emerald-700">Your complaint ID is <span class="font-mono font-black text-emerald-950 text-sm">#${c.id}</span> — save this for tracking.</p></div></div>
      <div class="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2"><span class="font-mono font-black text-blue-700 text-lg">#${c.id}</span><span class="font-semibold text-slate-800">${escapeHtml(c.location)}</span></div>
          <div class="flex items-center gap-2"><span class="px-2.5 py-0.5 rounded-full text-xs font-semibold border ${m.pill}">${m.icon} ${escapeHtml(c.wasteType)}</span><span class="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">${escapeHtml(c.urgency)}</span><span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">⏳ Pending</span></div>
        </div>
        <p class="text-sm text-slate-700">${escapeHtml(c.description)}</p>
        ${c.photo ? `<div class="mt-2"><img src="${c.photo}" alt="Complaint photo" class="w-full max-h-64 object-cover rounded-lg border border-slate-200 shadow-sm"></div>` : ''}
        <div class="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100"><div><span class="text-slate-500 block">Submitted by</span><span class="font-semibold text-slate-800">${escapeHtml(c.submittedBy)}</span></div><div><span class="text-slate-500 block">Date &amp; Time</span><span class="font-semibold text-slate-800">${escapeHtml(c.createdAt)}</span></div></div>
      </div>
      <div class="flex flex-wrap gap-2 pt-1"><button onclick="App.switchTab('track-status');App.trackComplaint(${c.id});" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition shadow-sm">🔍 Track This Complaint</button><button onclick="document.getElementById('newComplaintResult').classList.add('hidden')" class="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition border border-slate-300">File Another</button></div>
    </div>`;
  },

  setupFilters() {
    const fs = $('filterStatus'), fw = $('filterWasteType'), fi = $('filterSearch');
    const run = () => { State.currentFilter = { status: fs?.value || 'All', wasteType: fw?.value || 'All', search: fi?.value || '' }; this.renderAdminTable(); };
    fs?.addEventListener('change', run); fw?.addEventListener('change', run); fi?.addEventListener('input', run);

    const gs = $('guideSearchInput'), pills = document.querySelectorAll('.guide-filter-pill');
    let activeCat = 'All';
    pills.forEach((p) => p.addEventListener('click', () => {
      pills.forEach((x) => { x.classList.remove('bg-slate-900', 'text-white'); x.classList.add('bg-white', 'text-slate-600', 'border-slate-300'); });
      p.classList.remove('bg-white', 'text-slate-600', 'border-slate-300'); p.classList.add('bg-slate-900', 'text-white');
      activeCat = p.getAttribute('data-category');
      SegregationGuide.renderCards('guideCardsGrid', activeCat, gs?.value || '');
    }));
    gs?.addEventListener('input', (e) => SegregationGuide.renderCards('guideCardsGrid', activeCat, e.target.value));
  },

  renderAdminTable() {
    const tb = $('adminComplaintsTableBody');
    if (!tb) return;
    const s = ReportGenerator.getStats();
    Object.entries({ kpiTotal: s.total, kpiPending: s.pending, kpiAssigned: s.assigned, kpiResolved: s.resolved, kpiHazard: s.hazardCount }).forEach(([id, v]) => setText(id, v));
    const list = ComplaintManager.getFiltered(State.currentFilter.status, State.currentFilter.wasteType, State.currentFilter.search);
    if (!list.length) { tb.innerHTML = `<tr><td colspan="7" class="py-12 text-center text-slate-400"><div class="text-3xl mb-2">📋</div>No complaints match filters.</td></tr>`; return; }

    const canAssign = UserManager.isAdmin(), canResolve = UserManager.isStaffOrAdmin();
    tb.innerHTML = list.map((c) => {
      const m = WASTE_META[c.wasteType] || WASTE_META.Hazard;
      return `<tr class="border-b border-slate-100 hover:bg-slate-50/80 transition-colors">
        <td class="py-3 px-4 font-mono font-bold text-slate-800 text-sm">#${c.id}</td>
        <td class="py-3 px-4"><div class="font-medium text-slate-800 text-sm">${escapeHtml(c.location)}</div><div class="text-xs text-slate-500 line-clamp-1">${escapeHtml(c.description)}</div>${c.photo ? `<img src="${c.photo}" class="w-8 h-8 rounded object-cover border border-slate-200 mt-1" alt="photo">` : ''}</td>
        <td class="py-3 px-4"><span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${m.badge}">${m.short}</span></td>
        <td class="py-3 px-4"><span class="inline-flex items-center px-2 py-0.5 rounded text-[11px] border ${URGENCY_CLASS[c.urgency || 'Normal']}">${escapeHtml(c.urgency || 'Normal')}</span></td>
        <td class="py-3 px-4 text-xs text-slate-600">${c.collectorName && c.collectorName !== 'Unassigned' ? `<div class="font-semibold text-slate-800">${escapeHtml(c.collectorName)}</div><div class="text-[11px] text-slate-400">${escapeHtml(c.collectorId)}</div>` : '<span class="text-amber-600 italic font-medium">Unassigned</span>'}</td>
        <td class="py-3 px-4"><span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_CLASS[c.status] || ''}">${escapeHtml(c.status)}</span></td>
        <td class="py-3 px-4 text-right space-x-1 whitespace-nowrap">
          ${canAssign ? `<button onclick="App.openAssignModal(${c.id})" class="px-2.5 py-1 text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-md transition">👤 Assign</button>` : ''}
          ${canResolve ? `<button onclick="App.openResolveModal(${c.id})" class="px-2.5 py-1 text-xs font-medium ${c.status === 'Resolved' ? 'bg-emerald-100 text-emerald-800' : 'bg-emerald-600 text-white hover:bg-emerald-700'} rounded-md transition">${c.status === 'Resolved' ? '✓ Done' : 'Resolve'}</button>` : ''}
          <button onclick="App.switchTab('track-status');App.trackComplaint(${c.id});" class="px-2.5 py-1 text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-md transition">🔍</button>
        </td></tr>`;
    }).join('');
  },

  async trackComplaint(idInput) {
    const id = idInput || $('trackIdInput').value;
    if (!id) return showToast('Enter a Complaint ID.', 'error');
    let c = ComplaintManager.getById(id);
    try { c = await ComplaintManager.fetchById(id); } catch {}
    if (!c) {
      showToast(`No complaint #${id}`, 'error');
      $('trackResultBox')?.classList.add('hidden'); $('trackEmptyBox')?.classList.remove('hidden');
      return;
    }
    $('trackEmptyBox')?.classList.add('hidden'); $('trackResultBox')?.classList.remove('hidden');
    setText('trackCardId', `#${c.id}`); setText('trackCardLocation', c.location); setText('trackCardWaste', `${c.wasteType} Waste`);
    setText('trackCardDate', c.createdAt); setText('trackCardSubmittedBy', c.submittedBy); setText('trackCardDesc', c.description);
    setText('trackCardRemarks', c.remarks || 'No remarks yet.');
    setText('trackCardCollector', c.collectorName && c.collectorName !== 'Unassigned' ? `${c.collectorName} (${c.collectorId})` : 'Pending Assignment');
    if ($('trackCardPhoto')) $('trackCardPhoto').innerHTML = c.photo ? `<img src="${c.photo}" alt="Complaint photo" class="w-full max-h-56 object-cover rounded-lg border border-slate-200 shadow-sm">` : '';

    ['step1', 'step2', 'step3', 'step4'].forEach((s) => $(s)?.classList.remove('completed', 'active'));
    $('step1')?.classList.add('completed');
    if (c.status === 'Pending') $('step2')?.classList.add('active');
    else if (c.status === 'Assigned') { $('step2')?.classList.add('completed'); $('step3')?.classList.add('active'); }
    else if (c.status === 'Resolved') ['step2', 'step3', 'step4'].forEach((s) => $(s)?.classList.add('completed'));
  },

  renderRecentList() {
    const el = $('recentComplaintsList');
    if (!el) return;
    const recent = ComplaintManager.getAll().slice(0, 6);
    el.innerHTML = recent.length ? recent.map((c) => `<div onclick="App.trackComplaint(${c.id})" class="p-3 bg-white rounded-lg border border-slate-200 hover:border-blue-400 hover:shadow-sm cursor-pointer transition flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">${c.photo ? `<img src="${c.photo}" class="w-8 h-8 rounded object-cover border border-slate-200 flex-shrink-0" alt="">` : ''}<div class="min-w-0"><div class="flex items-center gap-2"><span class="font-mono font-bold text-xs text-blue-600">#${c.id}</span><span class="font-medium text-slate-800 text-sm truncate">${escapeHtml(c.location)}</span></div><p class="text-xs text-slate-500 mt-0.5 line-clamp-1">${escapeHtml(c.description)}</p></div></div>
      <span class="px-2 py-0.5 rounded text-[11px] font-semibold ${STATUS_CLASS[c.status] || ''} flex-shrink-0">${escapeHtml(c.status)}</span></div>`).join('') : '<p class="text-xs text-slate-400">No complaints recorded yet.</p>';
  },

  renderIndoreFacts() {
    if ($('indoreFactsList')) $('indoreFactsList').innerHTML = INDORE_FACTS.keyFacts.map((f) => `<li class="flex items-start gap-2 text-sm text-slate-700"><span class="text-emerald-500 mt-0.5 flex-shrink-0">✦</span><span>${escapeHtml(f)}</span></li>`).join('');
    if ($('indoreZoneTable')) $('indoreZoneTable').innerHTML = INDORE_FACTS.zones.map((z) => `<tr class="border-b border-slate-100 hover:bg-slate-50/60"><td class="py-2.5 px-3 font-semibold text-slate-800 text-xs">${escapeHtml(z.name)}</td><td class="py-2.5 px-3 text-xs text-slate-600">${escapeHtml(z.wards)}</td><td class="py-2.5 px-3 text-xs font-bold text-slate-800">${z.dailyTonnes} T</td><td class="py-2.5 px-3"><span class="text-xs font-semibold text-emerald-700">${escapeHtml(z.coverage)}</span></td></tr>`).join('');
    if ($('indoreRankTable')) $('indoreRankTable').innerHTML = INDORE_FACTS.swachhRankings.map((r) => `<tr class="border-b border-slate-100"><td class="py-2 px-3 font-bold text-slate-800 text-xs">${r.year}</td><td class="py-2 px-3 text-xs"><span class="font-black text-emerald-600 text-sm">🏆 #${r.rank}</span></td><td class="py-2 px-3 text-xs text-slate-600">${escapeHtml(r.note)}</td></tr>`).join('');
  },

  openAssignModal(id) {
    if (!UserManager.isAdmin()) { showToast('Admin login required to assign collectors.', 'error'); return openAuthModal('login'); }
    const c = ComplaintManager.getById(id); if (!c) return;
    $('assignModalComplaintId').value = c.id;
    setText('assignModalHeader', `Assign Collector — Complaint #${c.id}`);
    setText('assignModalLocation', `${c.location} (${c.wasteType} Waste)`);
    if ($('assignCollectorSelect')) $('assignCollectorSelect').innerHTML = State.collectors.map((cl) => `<option value="${escapeHtml(cl.id)}" ${cl.id === c.collectorId ? 'selected' : ''}>${escapeHtml(cl.name)} — ${escapeHtml(cl.area)} (${cl.tasks} tasks, ${cl.rating}★)</option>`).join('');
    openModal('assignModal');
  },
  async submitAssign() {
    const id = $('assignModalComplaintId').value;
    try {
      await ComplaintManager.assignCollector(id, $('assignCollectorSelect').value, $('assignModalRemarks').value.trim());
      closeModal('assignModal'); showToast(`Collector assigned to #${id} in MongoDB!`, 'success');
      this.renderAdminTable(); ReportGenerator.renderCharts(); DatabaseViewer.render();
    } catch (err) { showToast(err.message, 'error'); }
  },
  openResolveModal(id) {
    if (!UserManager.isStaffOrAdmin()) { showToast('Admin or Collector login required to resolve complaints.', 'error'); return openAuthModal('login'); }
    const c = ComplaintManager.getById(id); if (!c) return;
    $('resolveModalComplaintId').value = c.id;
    setText('resolveModalHeader', `Resolve Complaint #${c.id}`);
    setText('resolveModalLocation', `${c.location} (${c.wasteType})`);
    openModal('resolveModal');
  },
  async submitResolve() {
    const id = $('resolveModalComplaintId').value;
    try {
      await ComplaintManager.resolve(id, $('resolveModalRemarks').value.trim() || 'Waste collected, segregated, cleared.');
      closeModal('resolveModal'); showToast(`Complaint #${id} marked Resolved in MongoDB!`, 'success');
      try { confetti({ particleCount: 50, spread: 70, origin: { y: 0.6 } }); } catch {}
      this.renderAdminTable(); ReportGenerator.renderCharts(); DatabaseViewer.render();
    } catch (err) { showToast(err.message, 'error'); }
  },

  refreshCurrentView() {
    this.updateUserBadge(); this.renderAdminTable(); this.renderRecentList();
    SegregationGuide.renderCards('guideCardsGrid'); ReportGenerator.renderCharts(); DatabaseViewer.render();
  }
};

function showToast(msg, type = 'info') {
  const box = $('toastContainer'); if (!box) return;
  const t = document.createElement('div');
  const bg = type === 'success' ? 'bg-emerald-600 text-white' : type === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white';
  t.className = `flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl ${bg} text-sm font-medium transition-all transform translate-y-2 opacity-0 duration-300`;
  t.innerHTML = `<span class="font-bold">${type === 'success' ? '✓' : type === 'error' ? '⚠' : 'ℹ'}</span><span>${escapeHtml(msg)}</span>`;
  box.appendChild(t);
  setTimeout(() => t.classList.remove('translate-y-2', 'opacity-0'), 10);
  setTimeout(() => { t.classList.add('opacity-0', 'translate-y-2'); setTimeout(() => t.remove(), 300); }, 3500);
}
const openModal = (id) => $(id)?.classList.remove('hidden');
const closeModal = (id) => $(id)?.classList.add('hidden');
function switchAuthMode(mode) {
  const reg = mode === 'register';
  $('loginError')?.classList.add('hidden'); $('registerError')?.classList.add('hidden');
  $('loginForm')?.classList.toggle('hidden', reg); $('registerForm')?.classList.toggle('hidden', !reg);
  if ($('authTabLogin')) $('authTabLogin').className = reg ? 'py-2 rounded-lg text-slate-600 hover:text-slate-900 transition' : 'py-2 rounded-lg bg-white text-slate-900 shadow-sm transition';
  if ($('authTabRegister')) $('authTabRegister').className = reg ? 'py-2 rounded-lg bg-white text-slate-900 shadow-sm transition' : 'py-2 rounded-lg text-slate-600 hover:text-slate-900 transition';
  setText('authModalTitle', reg ? 'Create Resident Account' : 'Sign In to SwachhAcropolis');
}
function openAuthModal(mode = 'login') { switchAuthMode(mode); openModal('authModal'); }

document.addEventListener('DOMContentLoaded', () => App.init());
