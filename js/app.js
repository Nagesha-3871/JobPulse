'use strict';

/* ================= CONFIG ================= */
const STORAGE_KEY = 'jobpulse.v1';
const STATUSES = ['Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];
const STATUS_META = {
  Applied:   { dot: '#0ea5e9', hint: 'Awaiting response' },
  Interview: { dot: '#f59e0b', hint: 'In process' },
  Offer:     { dot: '#10b981', hint: 'Offer received' },
  Rejected:  { dot: '#ef4444', hint: 'Closed' },
  Withdrawn: { dot: '#94a3b8', hint: 'Deleted / withdrawn' }
};
const POSITIVE = new Set(['Applied', 'Interview', 'Offer']);

/* ================= STATE ================= */
let apps = [];
let view = 'pipeline';
let filterStatus = 'All';
let search = '';
let sortBy = 'newest';
let editingId = null;
let modalId = null;

/* ================= DOM ================= */
const $ = (s) => document.querySelector(s);
const statsEl = $('#stats');
const distEl = $('#distribution');
const filtersEl = $('#filters');
const pipelineEl = $('#pipelineView');
const listEl = $('#listView');
const viewToggleEl = $('#viewToggle');
const form = $('#appForm');
const formTitle = $('#formTitle');
const submitBtn = $('#submitBtn');
const cancelEditBtn = $('#cancelEdit');
const searchInput = $('#search');
const sortSelect = $('#sort');
const modal = $('#modal');
const modalTitle = $('#modalTitle');
const modalSubtitle = $('#modalSubtitle');
const modalBody = $('#modalBody');
const modalEdit = $('#modalEdit');
const modalDelete = $('#modalDelete');
const toastEl = $('#toast');
const installBtn = $('#installBtn');
const apkBtn = $('#apkBtn');

const field = (n) => form.elements.namedItem(n);

/* ================= UTILS ================= */
const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const uid = () => (crypto?.randomUUID?.()) || ('id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
const pad = (n) => String(n).padStart(2, '0');
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const todayISO = () => toISO(new Date());

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d)) return iso;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
function daysSince(iso) {
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d)) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
}
function relDays(iso) {
  const n = daysSince(iso);
  if (n === 0) return 'today';
  if (n === 1) return '1 day ago';
  return n + ' days ago';
}
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toastEl.classList.remove('show'), 2200);
}
function progressOf(status) { return POSITIVE.has(status) ? 'yes' : 'no'; }

/* ================= STORAGE ================= */
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? data : [];
  } catch (e) { console.warn('load failed', e); return []; }
}
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(apps)); }
  catch (e) { console.warn('save failed', e); toast('Could not save — storage full?'); }
}

/* ================= FILTER + SORT ================= */
function visibleApps() {
  const q = search.trim().toLowerCase();
  const out = apps.filter(a => {
    const okStatus = filterStatus === 'All' || a.status === filterStatus;
    const okSearch = !q
      || a.company.toLowerCase().includes(q)
      || a.role.toLowerCase().includes(q)
      || (a.details || '').toLowerCase().includes(q)
      || (a.reason || '').toLowerCase().includes(q);
    return okStatus && okSearch;
  });
  out.sort((a, b) => {
    if (sortBy === 'oldest') return a.date.localeCompare(b.date) || a.createdAt - b.createdAt;
    if (sortBy === 'company') return a.company.localeCompare(b.company) || b.date.localeCompare(a.date);
    return b.date.localeCompare(a.date) || b.createdAt - a.createdAt;
  });
  return out;
}

/* ================= RENDER: STATS ================= */
function renderStats() {
  const total = apps.length;
  const count = s => apps.filter(a => a.status === s).length;
  const offers = count('Offer');
  const active = count('Applied') + count('Interview');
  const successRate = total ? Math.round(offers / total * 100) : 0;

  const card = (label, value, sub, dot) => `
    <div class="stat">
      ${dot ? `<span class="stat-dot" style="background:${dot}"></span>` : ''}
      <p class="stat-label">${label}</p>
      <p class="stat-value">${value}</p>
      <p class="stat-sub">${sub}</p>
    </div>`;

  statsEl.innerHTML = [
    card('Total', total, 'applications'),
    card('Active', active, 'in progress'),
    card('Interview', count('Interview'), 'rounds', STATUS_META.Interview.dot),
    card('Offers', offers, 'received', STATUS_META.Offer.dot),
    card('Rejected', count('Rejected'), 'closed', STATUS_META.Rejected.dot),
    card('Success rate', successRate + '%', `${offers} of ${total}`)
  ].join('');
}

function renderDistribution() {
  const total = apps.length;
  if (!total) { distEl.innerHTML = ''; return; }
  distEl.innerHTML = `<div class="dist-bar">` + STATUSES.map(s => {
    const n = apps.filter(a => a.status === s).length;
    if (!n) return '';
    return `<div class="dist-seg" style="width:${(n/total*100).toFixed(2)}%;background:${STATUS_META[s].dot}" title="${s}: ${n}"></div>`;
  }).join('') + `</div>`;
}

/* ================= RENDER: FILTERS ================= */
function renderFilters() {
  const chip = (label, value, count, dot) => {
    const active = filterStatus === value;
    return `<button type="button" class="chip" data-filter="${value}" aria-pressed="${active}">
      ${dot ? `<span class="dot" style="background:${dot}"></span>` : ''}
      ${label} <span class="count">${count}</span>
    </button>`;
  };
  filtersEl.innerHTML = [
    chip('All', 'All', apps.length),
    ...STATUSES.map(s => chip(s, s, apps.filter(a => a.status === s).length, STATUS_META[s].dot))
  ].join('');
}

/* ================= RENDER: PIPELINE ================= */
function cardHTML(a) {
  const meta = STATUS_META[a.status];
  return `
  <article class="job-card" draggable="true" data-id="${a.id}" style="--accent:${meta.dot}" tabindex="0">
    <div class="job-card-head">
      <div style="min-width:0">
        <h4 class="job-role">${esc(a.role)}</h4>
        <p class="job-company">${esc(a.company)}</p>
      </div>
      <button class="icon-btn" data-act="delete" data-id="${a.id}" aria-label="Delete" title="Delete">🗑</button>
    </div>
    ${(a.details || a.reason) ? `<p class="job-note">${esc(a.details || a.reason)}</p>` : ''}
    <div class="job-foot">
      <span>${fmtDate(a.date)}</span>
      <span>${relDays(a.date)}</span>
    </div>
  </article>`;
}

function renderPipeline() {
  if (!apps.length) { pipelineEl.innerHTML = emptyState(); return; }
  const list = visibleApps();
  if (!list.length) { pipelineEl.innerHTML = noMatchState(); return; }

  pipelineEl.innerHTML = STATUSES.map(s => {
    const items = list.filter(a => a.status === s);
    return `
    <div class="column" data-drop="${s}">
      <div class="column-head">
        <div class="column-title">
          <span class="dot" style="background:${STATUS_META[s].dot}"></span>${s}
        </div>
        <span class="column-count">${items.length}</span>
      </div>
      <div class="column-body">
        ${items.length
          ? items.map(cardHTML).join('')
          : `<div class="column-empty">Drop here</div>`}
      </div>
    </div>`;
  }).join('');
}

/* ================= RENDER: LIST ================= */
function renderList() {
  if (!apps.length) { listEl.innerHTML = emptyState(); return; }
  const list = visibleApps();
  if (!list.length) { listEl.innerHTML = noMatchState(); return; }

  listEl.innerHTML = `
  <div class="list-wrap">
    <div class="list-scroll">
      <table class="list-table">
        <thead>
          <tr>
            <th>Company</th><th>Role</th><th>Applied</th>
            <th>Status</th><th>Details</th><th style="text-align:right">Actions</th>
          </tr>
        </thead>
        <tbody>
        ${list.map(a => `
          <tr data-id="${a.id}">
            <td class="cell-company">${esc(a.company)}</td>
            <td class="cell-role">${esc(a.role)}</td>
            <td class="cell-date">${fmtDate(a.date)}</td>
            <td>
              <select class="status-select" data-act="status" data-id="${a.id}">
                ${STATUSES.map(s => `<option value="${s}" ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </td>
            <td class="cell-notes"><span>${esc(a.details || a.reason || '—')}</span></td>
            <td class="cell-actions">
              <button class="btn btn-ghost btn-sm" data-act="edit" data-id="${a.id}">Edit</button>
              <button class="btn btn-ghost btn-sm is-danger" data-act="delete" data-id="${a.id}">Delete</button>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

/* ================= EMPTY STATES ================= */
function emptyState() {
  return `<div class="empty">
    <h3>No applications yet</h3>
    <p>Add your first job above, or click <strong>Demo</strong> in the header to try it out.</p>
  </div>`;
}
function noMatchState() {
  return `<div class="empty">
    <h3>No matches</h3>
    <p>Try a different search term or status filter.</p>
  </div>`;
}

/* ================= VIEW SWITCH ================= */
function setView(next) {
  view = next;
  pipelineEl.classList.toggle('hidden', view !== 'pipeline');
  listEl.classList.toggle('hidden', view !== 'list');
  viewToggleEl.innerHTML = ['pipeline', 'list'].map(v => {
    const active = v === view;
    const label = v === 'pipeline' ? 'Pipeline' : 'List';
    return `<button type="button" data-view="${v}" aria-selected="${active}">${label}</button>`;
  }).join('');
}

/* ================= MASTER RENDER ================= */
function render() {
  renderStats();
  renderDistribution();
  renderFilters();
  renderPipeline();
  renderList();
}

/* ================= FORM: PROGRESS TOGGLE ================= */
function toggleProgressPanels() {
  const val = form.querySelector('input[name="progress"]:checked').value;
  $('#progressYesPanel').hidden = val !== 'yes';
  $('#progressNoPanel').hidden  = val !== 'no';
}
form.querySelectorAll('input[name="progress"]').forEach(r =>
  r.addEventListener('change', toggleProgressPanels));

/* ================= FORM: SUBMIT ================= */
form.addEventListener('submit', (e) => {
  e.preventDefault();

  const company = field('company').value.trim();
  const role = field('role').value.trim();
  if (!company || !role) { toast('Company and role are required'); return; }

  const progress = form.querySelector('input[name="progress"]:checked').value;
  let status, details = '', reason = '';
  if (progress === 'yes') {
    status = field('stage').value;
    details = field('details').value.trim();
  } else {
    status = field('outcome').value;
    reason = field('reason').value.trim();
  }

  const data = {
    company, role,
    date: field('date').value || todayISO(),
    status, progress,
    details, reason,
    stage: progress === 'yes' ? status : '',
    outcome: progress === 'no' ? status : ''
  };

  if (editingId) {
    const i = apps.findIndex(a => a.id === editingId);
    if (i > -1) apps[i] = { ...apps[i], ...data, updatedAt: Date.now() };
    toast('Application updated');
  } else {
    apps.push({ id: uid(), createdAt: Date.now(), ...data });
    toast('Application added');
  }
  save();
  resetForm();
  render();
});

/* ================= FORM: RESET ================= */
function resetForm() {
  editingId = null;
  form.reset();
  field('date').value = todayISO();
  form.querySelector('input[name="progress"][value="yes"]').checked = true;
  field('stage').value = 'Applied';
  field('outcome').value = 'Rejected';
  toggleProgressPanels();
  formTitle.textContent = 'Add an application';
  submitBtn.textContent = 'Add application';
  cancelEditBtn.classList.add('hidden');
}
cancelEditBtn.addEventListener('click', resetForm);

/* ================= EDIT ================= */
function startEdit(id) {
  const a = apps.find(x => x.id === id);
  if (!a) return;
  editingId = id;
  field('company').value = a.company;
  field('role').value = a.role;
  field('date').value = a.date;
  const prog = a.progress || progressOf(a.status);
  form.querySelector(`input[name="progress"][value="${prog}"]`).checked = true;
  toggleProgressPanels();
  if (prog === 'yes') { field('stage').value = a.status; field('details').value = a.details || ''; }
  else { field('outcome').value = a.status; field('reason').value = a.reason || ''; }

  formTitle.textContent = 'Edit application';
  submitBtn.textContent = 'Save changes';
  cancelEditBtn.classList.remove('hidden');
  form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  field('company').focus({ preventScroll: true });
}

/* ================= DELETE ================= */
function removeApp(id) {
  const a = apps.find(x => x.id === id);
  if (!a) return;
  if (!confirm(`Delete "${a.role}" at ${a.company}?`)) return;
  apps = apps.filter(x => x.id !== id);
  if (editingId === id) resetForm();
  if (modalId === id) closeModal();
  save(); render(); toast('Application deleted');
}

/* ================= STATUS CHANGE ================= */
function setStatus(id, status) {
  const a = apps.find(x => x.id === id);
  if (!a || a.status === status) return;
  a.status = status;
  a.progress = progressOf(status);
  a.updatedAt = Date.now();
  save(); render();
  toast(`Moved to ${status}`);
}

/* ================= EVENT DELEGATION ================= */
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (btn && btn.tagName !== 'SELECT') {
    const { act, id } = btn.dataset;
    if (act === 'edit') { e.stopPropagation(); startEdit(id); return; }
    if (act === 'delete') { e.stopPropagation(); removeApp(id); return; }
  }

  const card = e.target.closest('.job-card');
  if (card && !e.target.closest('[data-act]')) { openModal(card.dataset.id); return; }

  const filt = e.target.closest('[data-filter]');
  if (filt) { filterStatus = filt.dataset.filter; render(); return; }

  const vbtn = e.target.closest('[data-view]');
  if (vbtn) { setView(vbtn.dataset.view); return; }

  const close = e.target.closest('[data-close]');
  if (close) { closeModal(); return; }
});

document.addEventListener('change', (e) => {
  const sel = e.target.closest('select[data-act="status"]');
  if (sel) { setStatus(sel.dataset.id, sel.value); return; }

  const msel = e.target.closest('#modalStatus');
  if (msel) { setStatus(msel.dataset.id, msel.value); closeModal(); }
});

/* ================= DRAG & DROP ================= */
function clearDropHighlight() {
  pipelineEl.querySelectorAll('.drop-active').forEach(el => el.classList.remove('drop-active'));
}
pipelineEl.addEventListener('dragstart', (e) => {
  const card = e.target.closest('.job-card');
  if (!card) return;
  e.dataTransfer.setData('text/plain', card.dataset.id);
  e.dataTransfer.effectAllowed = 'move';
  requestAnimationFrame(() => card.classList.add('dragging'));
});
pipelineEl.addEventListener('dragend', (e) => {
  const card = e.target.closest('.job-card');
  if (card) card.classList.remove('dragging');
  clearDropHighlight();
});
pipelineEl.addEventListener('dragover', (e) => {
  const col = e.target.closest('[data-drop]');
  if (!col) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  if (col.classList.contains('drop-active')) return;
  clearDropHighlight();
  col.classList.add('drop-active');
});
pipelineEl.addEventListener('dragleave', (e) => {
  if (!pipelineEl.contains(e.relatedTarget)) clearDropHighlight();
});
pipelineEl.addEventListener('drop', (e) => {
  const col = e.target.closest('[data-drop]');
  if (!col) return;
  e.preventDefault();
  const id = e.dataTransfer.getData('text/plain');
  clearDropHighlight();
  if (id) setStatus(id, col.dataset.drop);
});

/* ================= MODAL ================= */
function openModal(id) {
  const a = apps.find(x => x.id === id);
  if (!a) return;
  modalId = id;
  modalTitle.textContent = a.role;
  modalSubtitle.textContent = a.company;
  modalBody.innerHTML = `
    <div class="row"><span class="k">Status</span><span class="v">
      <select id="modalStatus" class="full" data-id="${a.id}">
        ${STATUSES.map(s => `<option value="${s}" ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}
      </select>
    </span></div>
    <div class="row"><span class="k">Applied</span><span class="v">${fmtDate(a.date)} · ${relDays(a.date)}</span></div>
    <div class="row"><span class="k">Progress</span><span class="v">${progressOf(a.status) === 'yes' ? '✅ Yes — moving forward' : '⛔ No — closed'}</span></div>
    ${a.details ? `<div class="row"><span class="k">Details</span><span class="v">${esc(a.details)}</span></div>` : ''}
    ${a.reason ? `<div class="row"><span class="k">Reason</span><span class="v">${esc(a.reason)}</span></div>` : ''}
    <div class="row"><span class="k">Stage</span><span class="v">${STATUS_META[a.status].hint}</span></div>
  `;
  modal.classList.remove('hidden');
  modalEdit.onclick = () => { closeModal(); startEdit(a.id); };
  modalDelete.onclick = () => { removeApp(a.id); };
}
function closeModal() { modalId = null; modal.classList.add('hidden'); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

/* ================= SEARCH / SORT ================= */
searchInput.addEventListener('input', () => { search = searchInput.value; render(); });
sortSelect.addEventListener('change', () => { sortBy = sortSelect.value; render(); });

/* ================= EXPORT / IMPORT ================= */
$('#exportBtn').addEventListener('click', () => {
  if (!apps.length) { toast('Nothing to export yet'); return; }
  const blob = new Blob([JSON.stringify(apps, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `jobpulse-backup-${todayISO()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  toast('Backup downloaded');
});

$('#importInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error('Invalid format');
    const existing = new Set(apps.map(a => a.id));
    let added = 0;
    data.forEach(a => {
      if (!a || !a.id || existing.has(a.id)) return;
      if (!a.company || !a.role) return;
      apps.push({
        id: a.id, company: a.company, role: a.role,
        date: a.date || todayISO(), status: STATUSES.includes(a.status) ? a.status : 'Applied',
        progress: a.progress || progressOf(a.status),
        details: a.details || '', reason: a.reason || '',
        createdAt: a.createdAt || Date.now(), updatedAt: Date.now()
      });
      added++;
    });
    save(); render();
    toast(added ? `Imported ${added} application(s)` : 'No new applications imported');
  } catch (err) {
    console.error(err);
    toast('Import failed — invalid JSON file');
  }
});

/* ================= DEMO / CLEAR ================= */
$('#demoBtn').addEventListener('click', () => {
  if (apps.length && !confirm('Add 6 demo applications to your existing list?')) return;
  const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return toISO(d); };
  const samples = [
    { company:'Infosys',    role:'Frontend Developer',   date:daysAgo(24), status:'Applied',   details:'Applied via careers portal. Referral from senior.', reason:'' },
    { company:'TCS',        role:'React Developer',      date:daysAgo(19), status:'Interview', details:'Technical round cleared. HR round next week.',       reason:'' },
    { company:'Zoho',       role:'Web Developer',        date:daysAgo(15), status:'Rejected',  details:'',                                                  reason:'Rejected after aptitude round.' },
    { company:'Freshworks', role:'Junior Engineer',      date:daysAgo(10), status:'Interview', details:'Round 2 — pair programming. Revise DSA.',            reason:'' },
    { company:'Accenture',  role:'Associate Developer',  date:daysAgo(6),  status:'Applied',   details:'Campus drive. Waiting for shortlist.',                reason:'' },
    { company:'Razorpay',   role:'Frontend Intern',      date:daysAgo(3),  status:'Offer',     details:'Offer received! Stipend ₹35k/mo. Reply by Friday.',    reason:'' }
  ].map(s => ({
    id: uid(), createdAt: Date.now(), ...s,
    progress: progressOf(s.status),
    stage: POSITIVE.has(s.status) ? s.status : '',
    outcome: POSITIVE.has(s.status) ? '' : s.status
  }));
  apps = [...samples, ...apps];
  save(); render(); toast('Demo data loaded');
});

$('#clearBtn').addEventListener('click', () => {
  if (!apps.length) return;
  if (!confirm('Delete ALL applications? This cannot be undone.')) return;
  apps = []; resetForm(); save(); render(); toast('All data cleared');
});

/* ================= PWA INSTALL + APK ================= */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.classList.remove('hidden');
});
installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.classList.add('hidden');
  toast(outcome === 'accepted' ? 'App installed 🎉' : 'Install dismissed');
});
window.addEventListener('appinstalled', () => {
  installBtn.classList.add('hidden');
  toast('App installed 🎉');
});

/* Reveal the APK download link only if JobPulse.apk actually exists next to index.html */
fetch('JobPulse.apk', { method: 'HEAD' })
  .then(r => { if (r.ok) apkBtn.classList.remove('hidden'); })
  .catch(() => {});

/* ================= SERVICE WORKER ================= */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW failed', err));
  });
}

/* ================= INIT ================= */
apps = load();
setView('pipeline');
resetForm();
render();