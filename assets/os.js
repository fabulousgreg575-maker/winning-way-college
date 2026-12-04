/* SchoolOS — Winning Way College. Vanilla JS, no libraries.
   Talks to /api (Pages Functions + D1). Same-origin fetch, session cookie. */

(function(){
'use strict';

/* ---------- Helpers ---------- */
var $ = function(s){ return document.querySelector(s); };
var $$ = function(s){ return Array.prototype.slice.call(document.querySelectorAll(s)); };

function esc(v){
  if (v === null || v === undefined) return '';
  return String(v).replace(/[&<>"']/g, function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
  });
}
function money(n){
  n = Number(n) || 0;
  return 'GH\u20B5' + n.toLocaleString('en-GH', {minimumFractionDigits:2, maximumFractionDigits:2});
}
function todayStr(){
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
function monthStr(d){
  d = d || new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0');
}
function monthName(ym){
  var parts = ym.split('-');
  var d = new Date(Number(parts[0]), Number(parts[1])-1, 1);
  return d.toLocaleDateString('en-GH', {month:'long', year:'numeric'});
}
function prettyDate(iso){
  if (!iso) return '—';
  var d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''));
  if (isNaN(d)) return esc(iso);
  return d.toLocaleDateString('en-GH', {day:'numeric', month:'short', year:'numeric'});
}
function debounce(fn, ms){
  var t;
  return function(){
    var args = arguments, ctx = this;
    clearTimeout(t);
    t = setTimeout(function(){ fn.apply(ctx, args); }, ms);
  };
}

/* ---------- Student avatars ---------- */
/* Small flat illustrated avatar heads (inline SVG, no image files, no
   network requests). One variant is picked deterministically from the
   student ID, so the same student always shows the same face. These are
   illustrations, not photos — nobody uploads a student photo. */
var AVATARS = [
  {bg:'#dbeafe', skin:'#8d5a3b', shirt:'#2563eb',
   hair:'<path d="M21 27 Q19 15 32 15 Q45 15 43 27 Q42 21 32 21 Q22 21 21 27 Z" fill="#1c1917"/>'},
  {bg:'#dcfce7', skin:'#5b3a29', shirt:'#16a34a',
   hair:'<g fill="#111827"><circle cx="22" cy="19" r="5.5"/><circle cx="28" cy="14" r="6"/><circle cx="35" cy="14" r="6"/><circle cx="41" cy="19" r="5.5"/><circle cx="19" cy="25" r="4.5"/><circle cx="45" cy="25" r="4.5"/><circle cx="25" cy="16" r="5"/><circle cx="38" cy="16" r="5"/></g>'},
  {bg:'#fee2e2', skin:'#a06a42', shirt:'#7c3aed',
   hair:'<path d="M20 29 Q18 13 32 13 Q46 13 44 29 Q42 22 32 22 Q22 22 20 29 Z" fill="#ea580c"/><circle cx="41" cy="15" r="4" fill="#ea580c"/>'},
  {bg:'#cffafe', skin:'#6b4226', shirt:'#0d9488',
   hair:'<path d="M21.5 26 Q21 17 32 17 Q43 17 42.5 26 Q40 21 32 21 Q24 21 21.5 26 Z" fill="#1f2937"/>',
   glasses:'<g fill="rgba(255,255,255,.28)" stroke="#22303f" stroke-width="1.5"><circle cx="27" cy="28.5" r="4.6"/><circle cx="37" cy="28.5" r="4.6"/><path d="M31.6 28.5h.8" fill="none"/><path d="M22.4 27.5l-3.4-1.6M41.6 27.5l3.4-1.6" fill="none"/></g>'},
  {bg:'#fce7f3', skin:'#c68e5f', shirt:'#db2777',
   hair:'<path d="M21 27 Q19 15 32 15 Q45 15 43 27 Q42 21 32 21 Q22 21 21 27 Z" fill="#1c1917"/><g fill="#1c1917"><circle cx="19.5" cy="33" r="2.6"/><circle cx="19" cy="39" r="2.6"/><circle cx="19" cy="45" r="2.4"/><circle cx="44.5" cy="33" r="2.6"/><circle cx="45" cy="39" r="2.6"/><circle cx="45" cy="45" r="2.4"/></g>'},
  {bg:'#fef3c7', skin:'#8d5a3b', shirt:'#d97706',
   hair:'<g fill="#292524"><circle cx="25" cy="18" r="4"/><circle cx="31" cy="14.5" r="4.5"/><circle cx="38" cy="18" r="4"/><circle cx="28" cy="15" r="4"/><circle cx="35" cy="15.5" r="4"/></g>'},
  {bg:'#ede9fe', skin:'#5b3a29', shirt:'#dc2626',
   hair:'<path d="M21 27 Q19 15 32 15 Q45 15 43 27 Q42 21 32 21 Q22 21 21 27 Z" fill="#111827"/><g fill="#111827"><rect x="18.5" y="24" width="4" height="20" rx="2"/><rect x="41.5" y="24" width="4" height="20" rx="2"/><rect x="22.5" y="26" width="3" height="13" rx="1.5"/><rect x="38.5" y="26" width="3" height="13" rx="1.5"/></g>'},
  {bg:'#e0e7ff', skin:'#b07a4f', shirt:'#4f46e5',
   hair:'<path d="M21 27 Q19 15 32 15 Q45 15 43 27 Q42 21 32 21 Q22 21 21 27 Z" fill="#1c1917"/><circle cx="32" cy="12" r="5.5" fill="#1c1917"/>',
   glasses:'<g fill="rgba(255,255,255,.28)" stroke="#22303f" stroke-width="1.5"><circle cx="27" cy="28.5" r="4.6"/><circle cx="37" cy="28.5" r="4.6"/><path d="M31.6 28.5h.8" fill="none"/><path d="M22.4 27.5l-3.4-1.6M41.6 27.5l3.4-1.6" fill="none"/></g>'},
  {bg:'#d1fae5', skin:'#7a4a2b', shirt:'#65a30d',
   hair:'<path d="M21 27 Q19 15 32 15 Q45 15 43 27 Q42 21 32 21 Q22 21 21 27 Z" fill="#111827"/><g fill="#111827"><ellipse cx="25" cy="17" rx="3" ry="4.5"/><ellipse cx="32" cy="15" rx="3" ry="5"/><ellipse cx="39" cy="17" rx="3" ry="4.5"/></g>'},
  {bg:'#ffedd5', skin:'#6b4226', shirt:'#ea580c',
   hair:'<path d="M20 29 Q18 13 32 13 Q46 13 44 29 Q42 22 32 22 Q22 22 20 29 Z" fill="#15803d"/><circle cx="23" cy="15" r="4" fill="#15803d"/>'}
];
function avatarVariant(id){
  var s = String(id || '');
  var h = 5381;
  for (var i = 0; i < s.length; i++){ h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; }
  return AVATARS[h % AVATARS.length];
}
function avatarSvg(id){
  var v = avatarVariant(id);
  return '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">' +
    '<circle cx="32" cy="32" r="32" fill="' + v.bg + '"/>' +
    '<path d="M8 64 C8 50 18 46 32 46 C46 46 56 50 56 64 Z" fill="' + v.shirt + '"/>' +
    '<rect x="28.5" y="38" width="7" height="9" rx="3" fill="' + v.skin + '"/>' +
    '<circle cx="21" cy="30" r="2.6" fill="' + v.skin + '"/>' +
    '<circle cx="43" cy="30" r="2.6" fill="' + v.skin + '"/>' +
    '<ellipse cx="32" cy="29" rx="11" ry="12" fill="' + v.skin + '"/>' +
    v.hair +
    '<circle cx="27.5" cy="28.5" r="1.7" fill="#22303f"/>' +
    '<circle cx="36.5" cy="28.5" r="1.7" fill="#22303f"/>' +
    '<path d="M28 35 Q32 38.5 36 35" stroke="#4a2c17" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
    (v.glasses || '') +
    '</svg>';
}

/* ---------- Student types ---------- */
/* The four groups Red named: Pre-SHS, SHS 1, SHS 2 & 3 (one group), Remedial. */
var STUDENT_TYPES = [
  {value:'pre-shs', label:'Pre-SHS'},
  {value:'shs1', label:'SHS 1'},
  {value:'shs2-3', label:'SHS 2 & 3'},
  {value:'remedial', label:'Remedial'}
];
function typeLabel(v){
  for (var i = 0; i < STUDENT_TYPES.length; i++){
    if (STUDENT_TYPES[i].value === v) return STUDENT_TYPES[i].label;
  }
  return '—';
}
function typePill(v){
  return v ? '<span class="pill type">' + esc(typeLabel(v)) + '</span>' : '—';
}
function typeFieldHtml(selected){
  return '<div class="field"><label>Student type <span class="req">*</span></label>' +
    '<div class="checks">' + STUDENT_TYPES.map(function(t){
      return '<label class="check"><input type="radio" name="studentType" value="' + t.value + '"' +
        (selected === t.value ? ' checked' : '') + '> ' + t.label + '</label>';
    }).join('') + '</div>' +
    '<p class="help">Pick the group this student belongs to.</p></div>';
}

/* ---------- API ---------- */
function api(path, opts){
  opts = opts || {};
  opts.credentials = 'same-origin';
  opts.headers = opts.headers || {};
  if (opts.body && typeof opts.body === 'object' && !(opts.body instanceof FormData)){
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(opts.body);
  }
  return fetch('/api' + path, opts).then(function(r){
    if (r.status === 401){ window.location.replace('/admin.html'); throw new Error('unauthorised'); }
    return r.json().catch(function(){ return {}; }).then(function(data){
      if (!r.ok){
        var err = new Error((data && data.error) || ('Request failed (' + r.status + ')'));
        err.status = r.status; err.data = data;
        throw err;
      }
      return data;
    });
  });
}

/* ---------- Toast ---------- */
var toastTimer;
function toast(msg, isError){
  var t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('error', !!isError);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.classList.remove('show'); }, 3200);
}

/* ---------- Modal ---------- */
var modalBackdrop = $('#modalBackdrop');
function openModal(title, hint, bodyHtml, actions){
  $('#modalTitle').textContent = title;
  $('#modalHint').textContent = hint || '';
  $('#modalError').classList.remove('show');
  $('#modalError').textContent = '';
  $('#modalBody').innerHTML = bodyHtml;
  var wrap = $('#modalActions');
  wrap.innerHTML = '';
  (actions || []).forEach(function(a){
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn' + (a.kind ? ' ' + a.kind : '');
    b.textContent = a.label;
    b.addEventListener('click', a.onClick);
    wrap.appendChild(b);
  });
  modalBackdrop.classList.add('open');
}
function closeModal(){
  modalBackdrop.classList.remove('open');
  var m = document.querySelector('.modal');
  if (m) m.classList.remove('wide');
}
function modalError(msg){
  var e = $('#modalError');
  e.textContent = msg;
  e.classList.add('show');
}
modalBackdrop.addEventListener('click', function(e){
  if (e.target === modalBackdrop) closeModal();
});
document.addEventListener('keydown', function(e){
  if (e.key === 'Escape'){
    closeModal();
    var sd = $('#searchDrop');
    if (sd) sd.classList.remove('open');
  }
});
/* Enter inside a form field saves the form — no need to hunt for the button.
   Not inside the import preview table: there Enter must never fire Import. */
modalBackdrop.addEventListener('keydown', function(e){
  if (e.key !== 'Enter') return;
  var t = e.target;
  if (!t || t.tagName !== 'INPUT') return;
  if (t.closest && t.closest('.imp-table')) return;
  var type = (t.getAttribute('type') || 'text').toLowerCase();
  if (['text','tel','number','date','month'].indexOf(type) === -1) return;
  var primary = null;
  $$('#modalActions .btn').forEach(function(b){ if (!b.classList.contains('secondary')) primary = b; });
  if (primary && !primary.disabled){ e.preventDefault(); primary.click(); }
});
function confirmModal(title, text, okLabel, onOk){
  openModal(title, '', '<p style="font-size:14.5px;line-height:1.55">' + esc(text) + '</p>', [
    {label:'Cancel', kind:'secondary', onClick:closeModal},
    {label:okLabel, kind:'danger', onClick:function(){ closeModal(); onOk(); }}
  ]);
}

/* ---------- State ---------- */
var state = {
  view: 'dashboard',
  catalog: null,
  dashMonth: monthStr(),
  stu: {search:'', cls:'', status:'', payment:'all', sort:'name', month:monthStr(), page:1, type:'', typeCounts:null, rows:[], total:0, totalPages:1, view:'cards'},
  profileId: null,
  profileYear: new Date().getFullYear(),
  tt: {entries: [], setup: true, file: null},
  teach: {month: monthStr(), teachers: [], totals: null, counts: null, setup: true},
  expMonth: monthStr(),
  attDate: todayStr(),
  attMarks: {},      // studentId -> status
  attLoaded: false
};

/* ---------- Auth check on load ---------- */
api('/auth/status').then(function(d){
  if (!d.authenticated) window.location.replace('/admin.html');
}).catch(function(){ /* api() already redirects on 401; other errors stay on page */ });

$('#todayDate').textContent = new Date().toLocaleDateString('en-GH', {weekday:'long', day:'numeric', month:'long', year:'numeric'});

/* ---------- Sidebar / nav ---------- */
var sidebar = $('#sidebar'), scrim = $('#scrim');
$('#menuBtn').addEventListener('click', function(){
  sidebar.classList.add('open'); scrim.classList.add('show');
});
scrim.addEventListener('click', function(){
  sidebar.classList.remove('open'); scrim.classList.remove('show');
});

var TITLES = {
  dashboard:'Dashboard', students:'Students', profile:'Student',
  admissions:'Admissions', timetable:'Timetable', teachers:'Teachers', expenses:'Expenses', attendance:'Attendance'
};
function showView(name){
  state.view = name;
  $$('.view').forEach(function(v){ v.classList.remove('active'); });
  var el = $('#view-' + name);
  if (el) el.classList.add('active');
  $$('.nav-link').forEach(function(n){
    n.classList.toggle('active', n.getAttribute('data-view') === name);
  });
  $('#pageTitle').textContent = TITLES[name] || name;
  sidebar.classList.remove('open'); scrim.classList.remove('show');
  window.scrollTo(0,0);
  if (name === 'dashboard') loadDashboard();
  if (name === 'students') loadStudents();
  if (name === 'admissions') loadAdmissions();
  if (name === 'timetable') loadTimetable();
  if (name === 'teachers') loadTeachers();
  if (name === 'expenses') loadExpenses();
  if (name === 'attendance') loadAttendance();
}
$$('.nav-link').forEach(function(n){
  n.addEventListener('click', function(){ showView(n.getAttribute('data-view')); });
});

$('#signOutBtn').addEventListener('click', function(){
  api('/auth/logout', {method:'POST'}).catch(function(){}).finally(function(){
    window.location.replace('/admin.html');
  });
});

/* ---------- Top search ---------- */
var topSearch = $('#topSearch'), searchDrop = $('#searchDrop');
var doTopSearch = debounce(function(){
  var q = topSearch.value.trim();
  if (q.length < 2){ searchDrop.classList.remove('open'); searchDrop.innerHTML=''; return; }
  api('/students/search?q=' + encodeURIComponent(q)).then(function(results){
    if (!results || !results.length){
      searchDrop.innerHTML = '<div class="search-empty">No student found for "' + esc(q) + '".</div>';
    } else {
      searchDrop.innerHTML = results.map(function(s){
        return '<button class="search-item" data-id="' + esc(s.id) + '">' +
          '<span class="avatar stu-avatar-sm">' + avatarSvg(s.id) + '</span>' +
          '<span class="s-text"><span class="s-name">' + esc(s.name) + '</span><br>' +
          '<span class="s-meta">' + esc(s.id) + (s.studentType ? ' &middot; ' + esc(typeLabel(s.studentType)) : '') + (s.class ? ' &middot; ' + esc(s.class) : '') + (s.phone ? ' &middot; ' + esc(s.phone) : '') + '</span></span>' +
          '</button>';
      }).join('');
    }
    searchDrop.classList.add('open');
  }).catch(function(){ searchDrop.classList.remove('open'); });
}, 250);
topSearch.addEventListener('input', doTopSearch);
var topSearchClear = $('#topSearchClear');
function syncTopSearchClear(){ if (topSearchClear) topSearchClear.hidden = !topSearch.value; }
topSearch.addEventListener('input', syncTopSearchClear);
if (topSearchClear) topSearchClear.addEventListener('click', function(){
  topSearch.value = '';
  searchDrop.classList.remove('open');
  searchDrop.innerHTML = '';
  syncTopSearchClear();
  topSearch.focus();
});
topSearch.addEventListener('focus', function(){ if (topSearch.value.trim().length >= 2) doTopSearch(); });
searchDrop.addEventListener('click', function(e){
  var btn = e.target.closest('.search-item');
  if (!btn) return;
  searchDrop.classList.remove('open');
  topSearch.value = '';
  openProfile(btn.getAttribute('data-id'));
});
document.addEventListener('click', function(e){
  if (!e.target.closest('.top-search')) searchDrop.classList.remove('open');
});

/* ---------- Catalog ---------- */
function loadCatalog(){
  if (state.catalog) return Promise.resolve(state.catalog);
  return api('/catalog').then(function(c){
    state.catalog = c;
    var sel = $('#stuClass');
    // Clear the old class options first (keep "All classes") so a second
    // load — e.g. after Start fresh — never lists a class twice.
    sel.querySelectorAll('option:not([value=""])').forEach(function(o){ o.remove(); });
    (c.classes || []).forEach(function(cl){
      var o = document.createElement('option');
      o.value = cl; o.textContent = cl;
      sel.appendChild(o);
    });
    return c;
  }).catch(function(){
    state.catalog = {classes:[], subjects:[]};
    return state.catalog;
  });
}

/* ---------- Dashboard ---------- */
$('#dashMonth').value = state.dashMonth;
$('#dashMonth').addEventListener('change', function(){
  state.dashMonth = this.value || monthStr();
  loadDashboard();
});
$('#dashResetView').addEventListener('click', function(){
  state.dashMonth = monthStr();
  $('#dashMonth').value = state.dashMonth;
  loadDashboard();
  toast('Dashboard reset to ' + monthName(state.dashMonth) + '.');
});

function pillFor(status){
  var s = (status || '').toLowerCase();
  if (s === 'paid') return '<span class="pill paid">Paid</span>';
  if (s === 'partial') return '<span class="pill partial">Partial</span>';
  if (s === 'none') return '<span class="pill none">No fee</span>';
  return '<span class="pill unpaid">Unpaid</span>';
}

/* One tap, no typing: mark a whole month paid. The server works out the
   amount from the student's fee, so the teacher never types 200. */
function markAsPaid(studentId, month, onDone){
  api('/payments/mark-paid', {method:'POST', body:{studentId: studentId, month: month}}).then(function(d){
    if (d.alreadyPaid){
      toast('Already paid for ' + monthName(month) + ' — nothing was charged twice.');
    } else {
      toast('Marked as paid — ' + money(d.paid) + ' for ' + monthName(month) +
        ' (' + ((d.payment && d.payment.method) || 'Cash') + ').');
    }
    if (typeof onDone === 'function') onDone(d);
  }).catch(function(err){
    toast(err.message || 'Could not mark as paid.', true);
  });
}

/* ---------- Start fresh: wipe all SchoolOS data ---------- */
/* Two gates: the teacher must type RESET, and the server must see the same
   word in the body. Nothing is deleted until both agree. */
function openFullResetModal(){
  openModal('Start fresh?',
    'This deletes EVERYTHING in SchoolOS — all students, payments, attendance, results and expenses. Student IDs start again at WWC-001. This cannot be undone.',
    '<div class="field"><label for="resetConfirm">Type RESET to confirm</label>' +
      '<input type="text" id="resetConfirm" placeholder="RESET" autocomplete="off">' +
      '<p class="help">Nothing is deleted until you type RESET and tap the button.</p></div>',
    [
      {label:'Cancel', kind:'secondary', onClick:closeModal},
      {label:'Delete everything', kind:'danger', onClick:function(){
        var input = $('#resetConfirm');
        if (!input || input.value !== 'RESET'){ modalError('Type RESET exactly as shown to confirm.'); return; }
        var btns = $$('#modalActions .btn');
        var confirmBtn = btns[btns.length - 1];
        if (confirmBtn){ confirmBtn.disabled = true; confirmBtn.textContent = 'Deleting…'; }
        api('/reset-all', {method:'POST', body:{confirm:'RESET'}}).then(function(d){
          closeModal();
          var n = (d.deleted && d.deleted.students) || 0;
          toast(n ? 'All SchoolOS data cleared — ' + n + ' student' + (n === 1 ? '' : 's') + ' and their records deleted. Starting fresh.' : 'All SchoolOS data cleared. Starting fresh.');
          var keepView = state.stu.view;
          state.stu = {search:'', cls:'', status:'', payment:'all', sort:'name', month:monthStr(), page:1, type:'', typeCounts:null, rows:[], total:0, totalPages:1, view:keepView};
          $('#stuSearch').value = '';
          $('#stuClass').value = '';
          $('#stuStatus').value = '';
          $('#stuPayment').value = 'all';
          $('#stuSort').value = 'name';
          $('#stuMonth').value = monthStr();
          syncStuSearchClear();
          updateStuClearBtn();
          state.catalog = null;
          loadCatalog();
          state.dashMonth = monthStr();
          $('#dashMonth').value = state.dashMonth;
          loadDashboard();
        }).catch(function(err){
          modalError(err.message || 'Could not clear the data — check your connection and try again.');
          if (confirmBtn){ confirmBtn.disabled = false; confirmBtn.textContent = 'Delete everything'; }
        });
      }}
    ]);
  setTimeout(function(){
    var input = $('#resetConfirm');
    var btns = $$('#modalActions .btn');
    var confirmBtn = btns[btns.length - 1];
    if (confirmBtn) confirmBtn.disabled = true;
    if (input){
      input.focus();
      input.addEventListener('input', function(){
        if (confirmBtn) confirmBtn.disabled = (input.value !== 'RESET');
      });
    }
  }, 50);
}

function loadDashboard(){
  var box = $('#dashContent'), errBox = $('#dashError');
  errBox.innerHTML = '';
  box.innerHTML = '<p class="loading">Loading dashboard…</p>';
  api('/dashboard?month=' + encodeURIComponent(state.dashMonth)).then(function(d){
    var fin = d.finance || {}, st = d.students || {}, att = d.attendance || {};
    var academics = d.academics || [], activity = d.recentActivity || [],
        unpaid = d.unpaid || [], payments = d.recentPayments || [];
    var pct = fin.collectionPct === null || fin.collectionPct === undefined ? 0 : fin.collectionPct;
    var attPct = att.pct === null || att.pct === undefined ? null : att.pct;

    var html = '';

    html += '<div class="grid stats">';
    html += stat('Total students', st.total ?? 0, '');
    html += stat('Active students', st.active ?? 0, '');
    html += stat('New admissions', st.newThisMonth ?? 0, 'this month');
    html += stat('Fees collected', money(fin.collected), '', true);
    html += stat('Fees expected', money(fin.expected), '', true);
    html += stat('Fees outstanding', money(fin.outstanding), '', true);
    html += stat('Expenses', money(fin.expenses), '', true);
    html += stat('Net income', money(fin.netIncome), '', true);
    html += '<div class="card stat"><div class="label">Payment collection</div>' +
      '<div class="value">' + pct + '%</div>' +
      '<div class="progress"><span style="width:' + Math.min(100, Math.max(0, pct)) + '%"></span></div></div>';
    html += '<div class="card stat"><div class="label">Attendance this month</div>' +
      '<div class="value">' + (attPct === null ? '—' : attPct + '%') + '</div>' +
      '<div class="sub">' + (att.present || 0) + ' present &middot; ' + (att.absent || 0) + ' absent &middot; ' + (att.late || 0) + ' late</div></div>';
    html += '</div>';

    // Students by type
    var bt = st.byType || {preShs:0, shs1:0, shs2_3:0, remedial:0, unset:0};
    var btTotal = (bt.preShs || 0) + (bt.shs1 || 0) + (bt.shs2_3 || 0) + (bt.remedial || 0) + (bt.unset || 0);
    html += '<div class="card"><h2>Students by type</h2><p class="hint">How many students are in each group.</p>';
    if (!btTotal){
      html += '<p class="empty">No students registered yet.</p>';
    } else {
      var btRows = [
        ['Pre-SHS', bt.preShs || 0],
        ['SHS 1', bt.shs1 || 0],
        ['SHS 2 & 3', bt.shs2_3 || 0],
        ['Remedial', bt.remedial || 0]
      ];
      if (bt.unset) btRows.push(['Type not set yet', bt.unset]);
      var btMax = 1;
      btRows.forEach(function(r){ if (r[1] > btMax) btMax = r[1]; });
      btRows.forEach(function(r){
        var v = Math.round((r[1] / btMax) * 100);
        html += '<div class="bar-row"><span class="b-name">' + esc(r[0]) + '</span>' +
          '<span class="b-track"><span style="width:' + v + '%"></span></span>' +
          '<span class="b-val">' + r[1] + '</span></div>';
      });
    }
    html += '</div>';

    html += '<div class="grid two">';
    // Subject performance
    html += '<div class="card"><h2>Subject performance</h2><p class="hint">Average score per subject.</p>';
    if (!academics.length){
      html += '<p class="empty">No results yet. Add a result from a student profile.</p>';
    } else {
      academics.forEach(function(a){
        var v = Math.min(100, Math.max(0, a.avgPct || 0));
        html += '<div class="bar-row"><span class="b-name">' + esc(a.subject) + '</span>' +
          '<span class="b-track"><span style="width:' + v + '%"></span></span>' +
          '<span class="b-val">' + v + '%</span></div>';
      });
    }
    html += '</div>';

    // Recent activity
    html += '<div class="card"><h2>Recent activity</h2><p class="hint">Latest registrations, payments and expenses.</p>';
    if (!activity.length){
      html += '<p class="empty">Nothing yet. Activity will show here when students register, pay or expenses are added.</p>';
    } else {
      html += '<ul class="list">' + activity.map(function(a){
        var cls = a.type === 'payment' ? 'pay' : a.type === 'expense' ? 'exp' : 'reg';
        return '<li><span class="dot ' + cls + '"></span><span class="grow">' + esc(a.text) + '</span>' +
          '<span class="meta">' + esc(prettyDate(a.date)) + '</span></li>';
      }).join('') + '</ul>';
    }
    html += '</div></div>';

    html += '<div class="grid two">';
    // Unpaid students
    html += '<div class="card"><div class="card-head"><h2>Unpaid students — ' + esc(monthName(state.dashMonth)) + '</h2>' +
      '<button class="link-btn" data-goto="students">View all</button></div>';
    if (!unpaid.length){
      html += '<p class="empty">No unpaid students this month.</p>';
    } else {
      html += '<ul class="list">' + unpaid.map(function(u){
        return '<li><span class="grow"><strong>' + esc(u.name) + '</strong><br><span class="meta">' + esc(u.class || '') + (u.phone ? ' &middot; ' + esc(u.phone) : '') + '</span></span>' +
          '<span class="amount">' + money(u.balance) + '</span>' +
          '<button class="btn mark-paid small" data-mark-paid="' + esc(u.id) + '">\u2713 Mark as paid</button>' +
          '<button class="link-btn" data-open-student="' + esc(u.id) + '">Open</button></li>';
      }).join('') + '</ul>';
    }
    html += '</div>';

    // Recent payments
    html += '<div class="card"><div class="card-head"><h2>Recent payments</h2>' +
      '<button class="link-btn" data-goto="students">View students</button></div>';
    if (!payments.length){
      html += '<p class="empty">No payments yet.</p>';
    } else {
      html += '<ul class="list">' + payments.map(function(p){
        return '<li><span class="dot pay"></span><span class="grow"><strong>' + esc(p.studentName) + '</strong><br>' +
          '<span class="meta">' + esc(p.method || '') + ' &middot; ' + esc(prettyDate(p.paidDate)) + ' &middot; ' + esc(p.month || '') + '</span></span>' +
          '<span class="amount">' + money(p.amount) + '</span></li>';
      }).join('') + '</ul>';
    }
    html += '</div></div>';

    // Quick actions
    html += '<div class="card"><h2>Quick actions</h2><p class="hint">Do the common jobs in one tap.</p>' +
      '<div class="view-actions">' +
      '<button class="btn" id="qaRegister">Register student</button>' +
      '<button class="btn secondary" id="qaPayment">Record payment</button>' +
      '<button class="btn secondary" id="qaExpense">Add expense</button>' +
      '<button class="btn secondary" id="qaAttendance">Take attendance</button>' +
      '<button class="btn secondary" id="qaExpenses">See expenses</button>' +
      '</div></div>';

    // Start fresh — kept quiet and out of the way at the bottom, on purpose:
    // wiping everything is a rare, big job, not a daily one.
    html += '<div class="card danger-zone"><h2>Start fresh</h2>' +
      '<p class="hint">Delete everything in SchoolOS — all students, payments, attendance, results and expenses — and start again with an empty system. The school settings stay as they are.</p>' +
      '<button class="btn danger small" id="qaFullReset">Clear all SchoolOS data…</button></div>';

    box.innerHTML = html;
    $('#dashHeading').textContent = 'Overview — ' + monthName(state.dashMonth);

    var qr = $('#qaRegister'); if (qr) qr.addEventListener('click', openRegisterModal);
    var qp = $('#qaPayment'); if (qp) qp.addEventListener('click', function(){ openPaymentModal(); });
    var qe = $('#qaExpense'); if (qe) qe.addEventListener('click', openExpenseModal);
    var qa = $('#qaAttendance'); if (qa) qa.addEventListener('click', function(){ showView('attendance'); });
    var qx = $('#qaExpenses'); if (qx) qx.addEventListener('click', function(){ showView('expenses'); });
    var qf = $('#qaFullReset'); if (qf) qf.addEventListener('click', openFullResetModal);

    box.querySelectorAll('[data-goto]').forEach(function(b){
      b.addEventListener('click', function(){ showView(b.getAttribute('data-goto')); });
    });
    box.querySelectorAll('[data-open-student]').forEach(function(b){
      b.addEventListener('click', function(){ openProfile(b.getAttribute('data-open-student')); });
    });
    box.querySelectorAll('[data-mark-paid]').forEach(function(b){
      b.addEventListener('click', function(){
        b.disabled = true;
        markAsPaid(b.getAttribute('data-mark-paid'), state.dashMonth, function(){ loadDashboard(); });
      });
    });
  }).catch(function(err){
    if (err && err.message === 'unauthorised') return;
    errBox.innerHTML = '<div class="page-error">Could not load the dashboard — check your connection and try again.</div>';
    box.innerHTML = '';
  });
}

function stat(label, value, sub, isMoney){
  return '<div class="card stat"><div class="label">' + esc(label) + '</div>' +
    '<div class="value' + (isMoney ? ' money' : '') + '">' + (isMoney ? esc(value) : esc(String(value))) + '</div>' +
    (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div>';
}

/* ---------- Students list ---------- */
$('#stuMonth').value = state.stu.month;
var stuSearchDebounced = debounce(function(){ state.stu.search = $('#stuSearch').value.trim(); state.stu.page = 1; loadStudents(); }, 300);
$('#stuSearch').addEventListener('input', stuSearchDebounced);
var stuSearchClear = $('#stuSearchClear');
function syncStuSearchClear(){ if (stuSearchClear) stuSearchClear.hidden = !$('#stuSearch').value; }
$('#stuSearch').addEventListener('input', syncStuSearchClear);
if (stuSearchClear) stuSearchClear.addEventListener('click', function(){
  $('#stuSearch').value = '';
  state.stu.search = ''; state.stu.page = 1;
  syncStuSearchClear();
  $('#stuSearch').focus();
  loadStudents();
});
$('#stuClass').addEventListener('change', function(){ state.stu.cls = this.value; state.stu.page = 1; loadStudents(); });
$('#stuStatus').addEventListener('change', function(){ state.stu.status = this.value; state.stu.page = 1; loadStudents(); });
$('#stuPayment').addEventListener('change', function(){ state.stu.payment = this.value; state.stu.page = 1; loadStudents(); });
$('#stuSort').addEventListener('change', function(){ state.stu.sort = this.value; state.stu.page = 1; loadStudents(); });
$('#stuMonth').addEventListener('change', function(){ state.stu.month = this.value || monthStr(); state.stu.page = 1; loadStudents(); });
$('#registerBtn').addEventListener('click', openRegisterModal);
$('#importCsvBtn').addEventListener('click', openImportModal);
$('#exportCsvBtn').addEventListener('click', exportCsv);
$$('#stuViewSwitch .view-btn').forEach(function(b){
  b.addEventListener('click', function(){
    state.stu.view = b.getAttribute('data-view');
    $$('#stuViewSwitch .view-btn').forEach(function(x){ x.classList.toggle('active', x === b); });
    loadStudents();
  });
});

/* ---------- Students: clear filters ---------- */
/* One tap puts the list back to how it started: no search, All types,
   all classes/statuses/payments, sorted by name, this month, page 1. */
function stuFiltersActive(){
  var s = state.stu;
  return !!(s.search || s.cls || s.status || s.payment !== 'all' || s.type || s.sort !== 'name' || s.month !== monthStr() || s.page !== 1);
}
function updateStuClearBtn(){
  var b = $('#stuClearFilters');
  if (b) b.hidden = !stuFiltersActive();
}
function clearStudentFilters(){
  var s = state.stu;
  s.search = ''; s.cls = ''; s.status = ''; s.payment = 'all';
  s.sort = 'name'; s.month = monthStr(); s.page = 1; s.type = '';
  $('#stuSearch').value = '';
  $('#stuClass').value = '';
  $('#stuStatus').value = '';
  $('#stuPayment').value = 'all';
  $('#stuSort').value = 'name';
  $('#stuMonth').value = s.month;
  syncStuSearchClear();
  loadStudents();
  toast('Filters cleared.');
}
$('#stuClearFilters').addEventListener('click', clearStudentFilters);

/* ---------- Student type toggle ---------- */
function renderTypeToggle(){
  var wrap = $('#stuTypeToggle');
  if (!wrap) return;
  var c = state.stu.typeCounts || {all:0, 'pre-shs':0, 'shs1':0, 'shs2-3':0, remedial:0, unset:0};
  var items = [{value:'', label:'All students', count:c.all || 0}];
  STUDENT_TYPES.forEach(function(t){
    items.push({value:t.value, label:t.label, count:c[t.value] || 0});
  });
  wrap.innerHTML = items.map(function(it){
    var active = state.stu.type === it.value;
    return '<button type="button" class="type-btn' + (active ? ' active' : '') + '" data-type="' + esc(it.value) + '">' +
      esc(it.label) + ' <span class="count">' + (it.count || 0) + '</span></button>';
  }).join('');
  wrap.querySelectorAll('.type-btn').forEach(function(b){
    b.addEventListener('click', function(){
      state.stu.type = b.getAttribute('data-type');
      state.stu.page = 1;
      loadStudents();
    });
  });
}

function studentById(id){
  for (var i = 0; i < state.stu.rows.length; i++){
    if (String(state.stu.rows[i].id) === String(id)) return state.stu.rows[i];
  }
  return null;
}

function pagerHtml(s){
  return '<div class="pager"><span>' + s.total + ' student' + (s.total === 1 ? '' : 's') +
    ' &middot; Page ' + s.page + ' of ' + s.totalPages + '</span>' +
    '<button class="btn secondary small" id="prevPage" ' + (s.page <= 1 ? 'disabled' : '') + '>&larr; Prev</button>' +
    '<button class="btn secondary small" id="nextPage" ' + (s.page >= s.totalPages ? 'disabled' : '') + '>Next &rarr;</button></div>';
}

/* Cards are the default list: one large glass rectangle per student,
   name big and first, then just a little information. */
function renderStudentCards(){
  var s = state.stu;
  var html = '<div class="stu-grid">' + s.rows.map(function(st){
    return '<article class="stu-card" data-id="' + esc(st.id) + '" tabindex="0" role="button" aria-label="Open ' + esc(st.name) + '">' +
      '<div class="stu-top"><div class="avatar stu-avatar">' + avatarSvg(st.id) + '</div>' +
      '<div class="stu-head"><div class="stu-name">' + esc(st.name) + '</div>' +
      '<div class="stu-id">' + esc(st.id) + (st.class ? ' &middot; ' + esc(st.class) : '') + '</div></div></div>' +
      '<div class="stu-pills">' + typePill(st.studentType) + ' ' + pillFor(st.paymentStatus) + ' ' +
      ((st.status || '').toLowerCase() === 'inactive'
        ? '<span class="pill inactive">Inactive</span>'
        : '<span class="pill active">Active</span>') + '</div>' +
      '<div class="stu-facts">' +
      '<div><div class="f-label">Phone</div><div class="f-val">' + esc(st.phone || '—') + '</div></div>' +
      '<div><div class="f-label">Admitted</div><div class="f-val">' + esc(prettyDate(st.admissionDate)) + '</div></div>' +
      '<div><div class="f-label">Balance</div><div class="f-val' + (Number(st.balance) > 0 ? ' owes' : '') + '">' + money(st.balance) + '</div></div>' +
      '</div>' +
      '<div class="stu-actions">' +
      '<button class="btn small" data-act="view" data-id="' + esc(st.id) + '">View</button>' +
      '<button class="btn secondary small" data-act="edit" data-id="' + esc(st.id) + '">Edit</button>' +
      ((st.paymentStatus || '').toLowerCase() === 'paid'
        ? '<span class="paid-tag">\u2713 Paid</span>'
        : (Number(st.feePerMonth) > 0
          ? '<button class="btn mark-paid small" data-act="markpaid" data-id="' + esc(st.id) + '">\u2713 Mark as paid</button>'
          : '')) +
      '<button class="btn secondary small" data-act="pay" data-id="' + esc(st.id) + '">Record payment</button>' +
      '</div></article>';
  }).join('') + '</div>';
  return html + pagerHtml(s);
}

/* The old spreadsheet table, kept behind the Table switch. */
function renderStudentTable(){
  var s = state.stu;
  var html = '<div class="card"><div class="table-wrap"><table><thead><tr>' +
    '<th>ID</th><th>Name</th><th>Phone</th><th>Class</th><th>Type</th><th>Subjects</th>' +
    '<th>Admission date</th><th>Payment</th><th class="num">Balance</th><th>Status</th>' +
    '</tr></thead><tbody>';
  s.rows.forEach(function(st){
    html += '<tr data-id="' + esc(st.id) + '">' +
      '<td>' + esc(st.id) + '</td>' +
      '<td><span class="avatar stu-avatar-sm">' + avatarSvg(st.id) + '</span><strong>' + esc(st.name) + '</strong></td>' +
      '<td>' + esc(st.phone || '—') + '</td>' +
      '<td>' + esc(st.class || '—') + '</td>' +
      '<td>' + typePill(st.studentType) + '</td>' +
      '<td>' + esc((st.subjects || []).join(', ') || '—') + '</td>' +
      '<td>' + esc(prettyDate(st.admissionDate)) + '</td>' +
      '<td>' + pillFor(st.paymentStatus) + '</td>' +
      '<td class="num">' + money(st.balance) + '</td>' +
      '<td>' + ((st.status || '').toLowerCase() === 'inactive'
          ? '<span class="pill inactive">Inactive</span>'
          : '<span class="pill active">Active</span>') + '</td>' +
      '</tr>';
  });
  html += '</tbody></table></div>' + pagerHtml(s) + '</div>';
  return html;
}

function loadStudents(){
  var box = $('#stuContent'), errBox = $('#stuError');
  errBox.innerHTML = '';
  box.innerHTML = '<p class="loading">Loading students…</p>';
  var s = state.stu;
  var q = '/students?search=' + encodeURIComponent(s.search) +
    '&class=' + encodeURIComponent(s.cls) +
    '&status=' + encodeURIComponent(s.status) +
    '&payment=' + encodeURIComponent(s.payment) +
    '&type=' + encodeURIComponent(s.type) +
    '&sort=' + encodeURIComponent(s.sort) +
    '&page=' + s.page + '&per_page=25&month=' + encodeURIComponent(s.month);
  api(q).then(function(d){
    s.rows = d.students || [];
    s.total = d.total || 0;
    s.page = d.page || 1;
    s.totalPages = d.totalPages || 1;
    s.typeCounts = d.typeCounts || null;
    renderTypeToggle();
    if (!s.rows.length){
      var hasFilters = !!(s.search || s.cls || s.status || s.payment !== 'all' || s.type);
      box.innerHTML = '<div class="card"><p class="empty">' +
        (hasFilters
          ? 'No students match these filters. Try different filters, or clear them to see everyone.'
          : 'No students registered yet. Tap "Register student" to add the first one.') +
        '</p>' +
        (hasFilters ? '<div style="text-align:center;padding-bottom:18px"><button class="btn secondary small" id="stuClearEmpty">Clear filters</button></div>' : '') +
        '</div>';
      var ce = $('#stuClearEmpty');
      if (ce) ce.addEventListener('click', clearStudentFilters);
      updateStuClearBtn();
      return;
    }
    box.innerHTML = (s.view === 'table') ? renderStudentTable() : renderStudentCards();
    if (s.view === 'table'){
      box.querySelectorAll('tbody tr').forEach(function(tr){
        tr.addEventListener('click', function(){ openProfile(tr.getAttribute('data-id')); });
      });
    } else {
      box.querySelectorAll('.stu-card').forEach(function(card){
        card.addEventListener('click', function(){ openProfile(card.getAttribute('data-id')); });
        card.addEventListener('keydown', function(e){
          if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openProfile(card.getAttribute('data-id')); }
        });
      });
      box.querySelectorAll('[data-act]').forEach(function(b){
        b.addEventListener('click', function(e){
          e.stopPropagation();
          var id = b.getAttribute('data-id'), act = b.getAttribute('data-act');
          if (act === 'view') openProfile(id);
          else if (act === 'edit'){ var st = studentById(id); if (st) openEditModal(st); }
          else if (act === 'pay') openPaymentModal(id, s.month);
          else if (act === 'markpaid') markAsPaid(id, s.month, function(){ loadStudents(); });
        });
      });
    }
    var prev = $('#prevPage'), next = $('#nextPage');
    if (prev) prev.addEventListener('click', function(){ if (s.page > 1){ s.page--; loadStudents(); } });
    if (next) next.addEventListener('click', function(){ if (s.page < s.totalPages){ s.page++; loadStudents(); } });
    updateStuClearBtn();
  }).catch(function(err){
    if (err && err.message === 'unauthorised') return;
    errBox.innerHTML = '<div class="page-error">Could not load students — check your connection and try again.</div>';
    box.innerHTML = '';
    updateStuClearBtn();
  });
}

function exportCsv(){
  var rows = state.stu.rows;
  if (!rows.length){ toast('Nothing to export yet.', true); return; }
  var head = ['ID','Name','Phone','Class','Student type','Subjects','Admission date','Payment status','Balance (GH\u20B5)','Status'];
  function cell(v){
    v = v === null || v === undefined ? '' : String(v);
    return '"' + v.replace(/"/g, '""') + '"';
  }
  var lines = [head.map(cell).join(',')];
  rows.forEach(function(st){
    lines.push([
      st.id, st.name, st.phone || '', st.class || '',
      st.studentType ? typeLabel(st.studentType) : '', (st.subjects || []).join('; '), st.admissionDate || '',
      st.paymentStatus || '', Number(st.balance) || 0, st.status || ''
    ].map(cell).join(','));
  });
  var blob = new Blob(['\ufeff' + lines.join('\r\n')], {type:'text/csv;charset=utf-8'});
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'students-' + state.stu.month + '.csv';
  document.body.appendChild(a);
  a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast('CSV downloaded.');
}

/* ---------- Bulk CSV import ---------- */
/* Add many students at once from a CSV file or pasted rows. The headmaster
   checks every row in a preview first — nothing bad slips in silently. */
var IMPORT_HEADER = 'Name,Phone,Class,Type,Subjects,Admission date,Fee per month (GH\u20B5)';
var IMPORT_COLS = [
  {key:'name', labels:['name','fullname','studentname','student']},
  {key:'phone', labels:['phone','phonenumber','tel','telephone']},
  {key:'class', labels:['class']},
  {key:'type', labels:['type','studenttype']},
  {key:'subjects', labels:['subjects','subject']},
  {key:'admissionDate', labels:['admissiondate','admission','date']},
  {key:'fee', labels:['feepermonth','feepermonthgh','fee','monthlyfee']}
];
var IMPORT_ORDER = ['name','phone','class','type','subjects','admissionDate','fee'];
var imp = {rows:[], existingKeys:null, sourceText:'', importBtn:null};

/* Small CSV parser: handles quoted fields, commas inside quotes, CRLF and
   blank lines — the things a spreadsheet export actually produces. */
function parseCsv(text){
  var rows = [], row = [], cur = '', inQ = false;
  text = String(text || '').replace(/^\ufeff/, '');
  for (var i = 0; i < text.length; i++){
    var c = text[i];
    if (inQ){
      if (c === '"'){
        if (text[i+1] === '"'){ cur += '"'; i++; }
        else inQ = false;
      } else cur += c;
    } else if (c === '"'){ inQ = true; }
    else if (c === ','){ row.push(cur); cur = ''; }
    else if (c === '\n'){ row.push(cur); cur = ''; rows.push(row); row = []; }
    else if (c === '\r'){ /* part of CRLF, the \n closes the row */ }
    else cur += c;
  }
  if (cur !== '' || row.length){ row.push(cur); rows.push(row); }
  return rows.filter(function(r){
    return r.some(function(cell){ return String(cell).trim() !== ''; });
  });
}
function headerNorm(h){
  return String(h || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}
/* Map the header row to columns by name; if the first row is not a
   header at all, fall back to the fixed column order. */
function detectImportColumns(firstRow){
  var idx = {}, found = 0;
  firstRow.forEach(function(cell, i){
    var h = headerNorm(cell);
    if (!h) return;
    IMPORT_COLS.forEach(function(col){
      if (idx[col.key] === undefined && col.labels.indexOf(h) !== -1){
        idx[col.key] = i; found++;
      }
    });
  });
  if (found >= 2 && idx.name !== undefined) return {idx:idx, isHeader:true};
  var positional = {};
  IMPORT_ORDER.forEach(function(key, i){ positional[key] = i; });
  return {idx:positional, isHeader:false};
}
var IMPORT_MONTHS = {jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11,
  january:0,february:1,march:2,april:3,june:5,july:6,august:7,september:8,october:9,november:10,december:11};
function validIsoDate(y, mo, d){
  var dt = new Date(Date.UTC(y, mo, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo || dt.getUTCDate() !== d) return null;
  return y + '-' + String(mo+1).padStart(2,'0') + '-' + String(d).padStart(2,'0');
}
/* Dates the way people actually write them: 2026-12-02, 02/12/2026
   (day first, as in Ghana), 02 Dec 2026, Dec 2, 2026. Returns ISO or null. */
function parseImportDate(raw){
  var s = String(raw || '').trim();
  if (!s) return null;
  var m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) return validIsoDate(+m[1], +m[2]-1, +m[3]);
  if ((m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(s))) return validIsoDate(+m[3], +m[2]-1, +m[1]);
  if ((m = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/.exec(s))){
    var mi = IMPORT_MONTHS[m[2].toLowerCase()];
    if (mi === undefined) return null;
    return validIsoDate(+m[3], mi, +m[1]);
  }
  if ((m = /^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/.exec(s))){
    var mi2 = IMPORT_MONTHS[m[1].toLowerCase()];
    if (mi2 === undefined) return null;
    return validIsoDate(+m[3], mi2, +m[2]);
  }
  return null;
}
/* Fee: blank means no fee. "GH₵200", "200.00" and "200" all work. */
function parseImportFee(raw){
  var s = String(raw == null ? '' : raw).trim();
  if (!s) return {value:0, ok:true};
  s = s.replace(/GH\u20B5|GH|\u20B5/gi, '').replace(/,/g, '').trim();
  if (!/^\d+(\.\d+)?$/.test(s)) return {value:null, ok:false};
  var n = Math.round(Number(s) * 100) / 100;
  return {value:n, ok:Number.isFinite(n) && n >= 0};
}
/* Type, forgiving about case, spaces and wording: "shs1", "SHS 1",
   "SHS 2", "SHS 3" and "SHS 2 & 3" all land on the right group. */
function normaliseImportType(raw){
  var s = String(raw || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
  if (s === 'preshs' || s === 'pre') return 'pre-shs';
  if (s === 'shs1' || s === 'shsone') return 'shs1';
  if (s === 'shs2' || s === 'shs3' || s === 'shs23' || s === 'shs2and3') return 'shs2-3';
  if (s === 'remedial') return 'remedial';
  return null;
}
function parseSubjectsCell(raw){
  return String(raw || '').split(';').map(function(x){ return x.trim(); }).filter(function(x){ return x !== ''; });
}
function dupKey(name, phone){
  return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ') + '|' + String(phone || '').replace(/\D/g, '');
}
function buildImportRows(text){
  var parsed = parseCsv(text);
  if (!parsed.length) return {rows:[], error:'Nothing to read — the file or pasted text is empty.'};
  var map = detectImportColumns(parsed[0]);
  var start = map.isHeader ? 1 : 0;
  var rows = [];
  if (parsed.length - start > 500) return {rows:[], error:'More than 500 rows — split the file and import it in two goes.'};
  for (var i = start; i < parsed.length; i++){
    var cells = parsed[i];
    var get = function(key){
      var ix = map.idx[key];
      if (ix === undefined || ix >= cells.length) return '';
      return String(cells[ix] == null ? '' : cells[ix]).trim();
    };
    var dateRaw = get('admissionDate');
    var feeParsed = parseImportFee(get('fee'));
    rows.push({
      n: i + 1,
      name: get('name'),
      phone: get('phone'),
      class: get('class'),
      type: normaliseImportType(get('type')),
      typeRaw: get('type'),
      subjects: parseSubjectsCell(get('subjects')),
      subjectsRaw: get('subjects'),
      admissionDate: dateRaw ? parseImportDate(dateRaw) || '' : todayStr(),
      dateRaw: dateRaw,
      fee: feeParsed.value,
      feeRaw: get('fee'),
      feeError: !feeParsed.ok,
      errors: [], duplicate: false, include: false, includeTouched: false
    });
  }
  if (!rows.length) return {rows:[], error:'No student rows found — check the file has the columns above.'};
  return {rows:rows, error:null};
}
function validateImportRow(r, existingKeys, fileSeen){
  var errs = [];
  if (!r.name) errs.push('Name is missing');
  if (!r.class) errs.push('Class is missing');
  if (!r.type) errs.push('Type is not recognised — use Pre-SHS, SHS 1, SHS 2 & 3 or Remedial');
  if (!r.admissionDate) errs.push('Date is not recognised — use e.g. 02 Dec 2026');
  if (r.feeError) errs.push('Fee is not a number');
  var key = dupKey(r.name, r.phone);
  var dup = false;
  if (r.name && existingKeys && existingKeys.has(key)) dup = true;
  if (r.name && fileSeen){
    if (fileSeen.has(key)) dup = true;
    fileSeen.add(key);
  }
  r.errors = errs;
  r.duplicate = dup;
  if (errs.length){ r.include = false; }
  else if (!r.includeTouched){ r.include = !dup; }
  return r;
}
function validateAllImportRows(){
  var fileSeen = new Set();
  imp.rows.forEach(function(r){ validateImportRow(r, imp.existingKeys, fileSeen); });
}
/* Every student already in the school, so the preview can flag
   duplicates before anything is imported. */
function fetchAllStudentKeys(){
  var keys = new Set(), page = 1;
  function next(){
    return api('/students?page=' + page + '&per_page=100').then(function(d){
      (d.students || []).forEach(function(s){ keys.add(dupKey(s.name, s.phone)); });
      if (page < (d.totalPages || 1) && page < 20){ page++; return next(); }
      return keys;
    });
  }
  return next();
}
function downloadImportTemplate(){
  var lines = [IMPORT_HEADER,
    'Ama Serwaa,0240000000,SHS 1,SHS 1,English; Maths; Science,02 Dec 2026,200'];
  var blob = new Blob(['\ufeff' + lines.join('\r\n') + '\r\n'], {type:'text/csv;charset=utf-8'});
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'students-import-template.csv';
  document.body.appendChild(a);
  a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast('Template downloaded.');
}
function importCounts(){
  var ready = 0, bad = 0, skipped = 0;
  imp.rows.forEach(function(r){
    if (r.errors.length) bad++;
    else if (r.include) ready++;
    else skipped++;
  });
  return {ready:ready, bad:bad, skipped:skipped};
}
function importStatusHtml(r){
  if (r.errors.length) return '<span class="imp-status bad">' + esc(r.errors.join('; ')) + '</span>';
  if (r.duplicate) return '<span class="imp-status dup">' + (r.include ? 'Duplicate — will import anyway' : 'Duplicate — already exists') + '</span>';
  return '<span class="imp-status ok">Ready</span>';
}
function refreshImportPreview(){
  validateAllImportRows();
  imp.rows.forEach(function(r, i){
    var st = document.querySelector('[data-imp-status="' + i + '"]');
    if (st) st.innerHTML = importStatusHtml(r);
    var cb = document.querySelector('[data-imp-include="' + i + '"]');
    if (cb){
      cb.checked = r.include;
      cb.disabled = r.errors.length > 0;
    }
  });
  var c = importCounts();
  var line = $('#impCounts');
  if (line) line.textContent = c.ready + ' ready to import · ' + c.bad + ' need fixing · ' + c.skipped + ' skipped';
  if (imp.importBtn){
    imp.importBtn.disabled = c.ready === 0;
    imp.importBtn.textContent = c.ready === 1 ? 'Import 1 student' : 'Import ' + c.ready + ' students';
  }
}
function renderImportPreview(){
  var modal = document.querySelector('.modal');
  if (modal) modal.classList.add('wide');
  var c = importCounts();
  var typeOpts = '<option value="">— choose —</option>' + STUDENT_TYPES.map(function(t){
    return '<option value="' + t.value + '">' + t.label + '</option>';
  }).join('');
  var rowsHtml = imp.rows.map(function(r, i){
    return '<tr data-imp-row="' + i + '">' +
      '<td><input type="checkbox" data-imp-include="' + i + '" data-imp-idx="' + i + '"' + (r.include ? ' checked' : '') + (r.errors.length ? ' disabled' : '') + ' aria-label="Include this row"></td>' +
      '<td>' + r.n + '</td>' +
      '<td><input type="text" data-imp-field="name" data-imp-idx="' + i + '" value="' + esc(r.name) + '"></td>' +
      '<td><input type="tel" data-imp-field="phone" data-imp-idx="' + i + '" value="' + esc(r.phone) + '"></td>' +
      '<td><input type="text" data-imp-field="class" data-imp-idx="' + i + '" value="' + esc(r.class) + '"></td>' +
      '<td><select data-imp-field="type" data-imp-idx="' + i + '">' + typeOpts.replace('value="' + r.type + '"', 'value="' + r.type + '" selected') + '</select></td>' +
      '<td><input type="text" data-imp-field="subjects" data-imp-idx="' + i + '" value="' + esc(r.subjectsRaw) + '"></td>' +
      '<td><input type="text" data-imp-field="date" data-imp-idx="' + i + '" value="' + esc(r.dateRaw) + '" placeholder="02 Dec 2026"></td>' +
      '<td><input type="text" inputmode="decimal" data-imp-field="fee" data-imp-idx="' + i + '" value="' + esc(r.feeRaw) + '" placeholder="200"></td>' +
      '<td data-imp-status="' + i + '">' + importStatusHtml(r) + '</td>' +
      '</tr>';
  }).join('');
  openModal('Check the rows',
    'Fix anything red below, or untick a row to leave it out. Only ticked rows that are ready will be imported.',
    '<p class="imp-counts" id="impCounts">' + c.ready + ' ready to import · ' + c.bad + ' need fixing · ' + c.skipped + ' skipped</p>' +
    '<div class="table-wrap imp-wrap"><table class="imp-table"><thead><tr>' +
    '<th></th><th>#</th><th>Name</th><th>Phone</th><th>Class</th><th>Type</th><th>Subjects</th><th>Admission date</th><th>Fee (GH\u20B5)</th><th>Status</th>' +
    '</tr></thead><tbody>' + rowsHtml + '</tbody></table></div>',
    [
      {label:'Back', kind:'secondary', onClick:function(){ openImportModal(); }},
      {label:'Import ' + c.ready + ' students', onClick:function(){ runImport(); }}
    ]);
  imp.importBtn = null;
  $$('#modalActions .btn').forEach(function(b){ if (!b.classList.contains('secondary')) imp.importBtn = b; });
  refreshImportPreview();
  var body = $('#modalBody');
  /* The modal body element persists between opens, so wire these delegated
     listeners once — re-opening the preview must not stack them up. */
  if (!body.dataset.impWired){
    body.dataset.impWired = '1';
    body.addEventListener('input', function(e){
    var t = e.target;
    var idx = t.getAttribute && t.getAttribute('data-imp-idx');
    if (idx === null || idx === undefined) return;
    var r = imp.rows[+idx];
    if (!r) return;
    var field = t.getAttribute('data-imp-field');
    if (field === 'name') r.name = t.value.trim();
    else if (field === 'phone') r.phone = t.value.trim();
    else if (field === 'class') r.class = t.value.trim();
    else if (field === 'subjects'){ r.subjectsRaw = t.value; r.subjects = parseSubjectsCell(t.value); }
    else if (field === 'date'){
      r.dateRaw = t.value.trim();
      r.admissionDate = r.dateRaw ? parseImportDate(r.dateRaw) || '' : todayStr();
    }
    else if (field === 'fee'){
      r.feeRaw = t.value.trim();
      var fp = parseImportFee(r.feeRaw);
      r.fee = fp.value; r.feeError = !fp.ok;
    }
    refreshImportPreview();
  });
  body.addEventListener('change', function(e){
    var t = e.target;
    var idx = t.getAttribute && t.getAttribute('data-imp-idx');
    if (idx === null || idx === undefined) return;
    var r = imp.rows[+idx];
    if (!r) return;
    if (t.getAttribute('data-imp-include') !== null){
      r.includeTouched = true;
      r.include = t.checked;
      refreshImportPreview();
      return;
    }
    var field = t.getAttribute('data-imp-field');
    if (field === 'type'){
      r.type = t.value || null;
      r.typeRaw = t.value ? typeLabel(t.value) : '';
      refreshImportPreview();
    }
  });
  }
}
function runImport(){
  var toSend = [];
  imp.rows.forEach(function(r){
    if (!r.include || r.errors.length) return;
    toSend.push({
      row: r.n, name: r.name, phone: r.phone, class: r.class,
      studentType: r.type, subjects: r.subjects,
      admissionDate: r.admissionDate, feePerMonth: r.fee,
      allowDuplicate: r.duplicate === true
    });
  });
  if (!toSend.length){ modalError('Tick at least one ready row to import.'); return; }
  if (imp.importBtn) imp.importBtn.disabled = true;
  api('/students/import', {method:'POST', body:{rows:toSend}}).then(function(d){
    var added = d.added || [], skipped = d.skipped || [];
    var html = '';
    if (d.error) html += '<p class="imp-note bad">' + esc(d.error) + '</p>';
    html += '<p class="imp-summary"><strong>' + added.length + ' student' + (added.length === 1 ? '' : 's') + ' added.</strong></p>';
    if (added.length){
      html += '<div class="imp-list">' + added.map(function(a){
        return '<div>' + esc(a.id) + ' — ' + esc(a.name) + '</div>';
      }).join('') + '</div>';
    }
    if (skipped.length){
      html += '<p class="imp-summary" style="margin-top:14px"><strong>' + skipped.length + ' row' + (skipped.length === 1 ? '' : 's') + ' skipped:</strong></p>' +
        '<div class="imp-list">' + skipped.map(function(s){
          return '<div>Row ' + esc(s.row) + (s.name ? ' — ' + esc(s.name) : '') + ': ' + esc(s.reason) + '</div>';
        }).join('') + '</div>';
    }
    openModal('Import finished', '', html, [
      {label:'Done', onClick:function(){
        closeModal();
        state.catalog = null;
        loadCatalog().then(function(){ loadStudents(); });
        if (state.view === 'dashboard') loadDashboard();
        toast(added.length + ' student' + (added.length === 1 ? '' : 's') + ' added.');
      }}
    ]);
  }).catch(function(err){
    if (imp.importBtn) imp.importBtn.disabled = false;
    modalError(err.message || 'Could not import the students.');
  });
}
function openImportModal(){
  var modal = document.querySelector('.modal');
  if (modal) modal.classList.add('wide');
  openModal('Import students',
    'Add many students at once from a CSV file or pasted rows. You will check every row before anything is saved.',
    '<div class="imp-cols"><strong>Columns, in this order:</strong><br><code>' + esc(IMPORT_HEADER) + '</code>' +
    '<br>Type must be Pre-SHS, SHS 1, SHS 2 &amp; 3 or Remedial. Subjects are separated by ; — e.g. English; Maths; Science. ' +
    'Dates can be 02 Dec 2026, 2026-12-02 or 02/12/2026. Leave Phone or Fee blank if there is none.</div>' +
    '<div class="field"><label for="impFile">CSV file</label><input type="file" id="impFile" accept=".csv,text/csv"></div>' +
    '<div class="field"><label for="impPaste">Or paste rows</label>' +
    '<textarea id="impPaste" rows="6" placeholder="' + esc(IMPORT_HEADER) + '&#10;Ama Serwaa,0240000000,SHS 1,SHS 1,English; Maths; Science,02 Dec 2026,200">' + esc(imp.sourceText) + '</textarea></div>' +
    '<button type="button" class="btn ghost" id="impTemplateBtn">Download a template CSV</button>',
    [
      {label:'Cancel', kind:'secondary', onClick:closeModal},
      {label:'Check rows', onClick:function(){
        var fileInput = $('#impFile');
        var pasted = ($('#impPaste').value || '').trim();
        if (fileInput && fileInput.files && fileInput.files.length){
          var reader = new FileReader();
          reader.onload = function(){
            imp.sourceText = String(reader.result || '');
            startImportPreview();
          };
          reader.onerror = function(){ modalError('Could not read that file. Try again or paste the rows.'); };
          reader.readAsText(fileInput.files[0]);
        } else if (pasted){
          imp.sourceText = pasted;
          startImportPreview();
        } else {
          modalError('Choose a CSV file or paste the rows first.');
        }
      }}
    ]);
  var tpl = $('#impTemplateBtn');
  if (tpl) tpl.addEventListener('click', downloadImportTemplate);
}
function startImportPreview(){
  var built = buildImportRows(imp.sourceText);
  if (built.error){ modalError(built.error); return; }
  imp.rows = built.rows;
  imp.existingKeys = null;
  fetchAllStudentKeys().then(function(keys){
    imp.existingKeys = keys;
    validateAllImportRows();
    renderImportPreview();
  }).catch(function(){
    imp.existingKeys = new Set();
    validateAllImportRows();
    renderImportPreview();
  });
}

/* ---------- Register student ---------- */
function openRegisterModal(){
  loadCatalog().then(function(cat){
    var classes = cat.classes || [], subjects = cat.subjects || [];
    var classOpts = classes.length
      ? classes.map(function(c){ return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('')
      : '<option value="">—</option>';
    var subjChecks = subjects.length
      ? subjects.map(function(s){
          return '<label class="check"><input type="checkbox" name="subjects" value="' + esc(s) + '"> ' + esc(s) + '</label>';
        }).join('')
      : '<p class="help">No subjects in the list yet.</p>';
    openModal('Register student', 'Add a new student. The student ID is made for you.',
      '<div class="field"><label for="rgName">Full name <span class="req">*</span></label>' +
        '<input type="text" id="rgName" placeholder="e.g. Ama Mensah"></div>' +
      '<div class="form-row">' +
        '<div class="field"><label for="rgPhone">Phone</label><input type="tel" id="rgPhone" placeholder="e.g. 024 000 0000"></div>' +
        '<div class="field"><label for="rgClass">Class</label><select id="rgClass">' + classOpts + '</select></div>' +
      '</div>' +
      typeFieldHtml(state.stu.type) +
      '<div class="field"><label>Subjects</label><div class="checks">' + subjChecks + '</div></div>' +
      '<div class="form-row">' +
        '<div class="field"><label for="rgDate">Admission date</label><input type="date" id="rgDate" value="' + todayStr() + '"></div>' +
        '<div class="field"><label for="rgFee">Fee per month (GH\u20B5)</label><input type="number" id="rgFee" min="0" step="0.01" value="0"><p class="help">May be 0 if no fee is charged.</p></div>' +
      '</div>',
      [
        {label:'Cancel', kind:'secondary', onClick:closeModal},
        {label:'Register', onClick:function(){
          var name = $('#rgName').value.trim();
          if (!name){ modalError('Please type the student\'s name.'); $('#rgName').focus(); return; }
          var typeChecked = $$('#modalBody input[name="studentType"]:checked')[0];
          if (!typeChecked){ modalError('Choose the student type.'); return; }
          var subjectsSel = $$('#modalBody input[name="subjects"]:checked').map(function(c){ return c.value; });
          var body = {
            name: name,
            phone: $('#rgPhone').value.trim(),
            class: $('#rgClass').value,
            studentType: typeChecked.value,
            subjects: subjectsSel,
            admissionDate: $('#rgDate').value || todayStr(),
            feePerMonth: Number($('#rgFee').value) || 0
          };
          api('/students', {method:'POST', body:body}).then(function(d){
            closeModal();
            toast('Student registered' + (d.student && d.student.id ? ' — ' + d.student.id : '') + '.');
            if (state.view === 'students') loadStudents();
            if (state.view === 'dashboard') loadDashboard();
          }).catch(function(err){
            modalError(err.message || 'Could not register the student.');
          });
        }}
      ]);
    setTimeout(function(){ var f = $('#rgName'); if (f) f.focus(); }, 50);
  });
}

/* ---------- Student profile ---------- */
$('#backToStudents').addEventListener('click', function(){ showView('students'); });

function openProfile(id){
  state.profileId = id;
  state.profileYear = new Date().getFullYear();
  showView('profile');
  loadProfile();
}

function loadProfile(){
  var box = $('#profileContent'), errBox = $('#profileError');
  errBox.innerHTML = '';
  box.innerHTML = '<p class="loading">Loading student…</p>';
  api('/students/' + encodeURIComponent(state.profileId) + '?year=' + state.profileYear + '&month=' + encodeURIComponent(monthStr())).then(function(d){
    var st = d.student;
    if (!st){ box.innerHTML = '<p class="empty">Student not found.</p>'; return; }
    var payments = d.payments || [], att = d.attendance || [], results = d.results || [], grid = d.grid || [];
    var attPct = (d.attendancePct === null || d.attendancePct === undefined) ? null : d.attendancePct;

    var html = '';
    // Header card
    html += '<div class="card"><div class="profile-head">' +
      '<div class="avatar">' + avatarSvg(st.id) + '</div>' +
      '<div><div class="p-name">' + esc(st.name) + '</div>' +
      '<div class="p-meta">' + esc(st.id) + (st.studentType ? ' &middot; ' + esc(typeLabel(st.studentType)) : '') + (st.class ? ' &middot; ' + esc(st.class) : '') + (st.phone ? ' &middot; ' + esc(st.phone) : '') + '</div>' +
      '<div style="margin-top:6px">' + ((st.status || '').toLowerCase() === 'inactive'
        ? '<span class="pill inactive">Inactive</span>' : '<span class="pill active">Active</span>') +
      ' ' + pillFor(st.paymentStatus) + '</div></div>' +
      '<div class="p-actions">' +
      ((st.paymentStatus || '').toLowerCase() === 'paid'
        ? '<span class="paid-tag">\u2713 Paid — ' + esc(monthName(st.statusMonth || monthStr())) + '</span>'
        : (Number(st.feePerMonth) > 0
          ? '<button class="btn mark-paid small" id="pfMarkPaid">\u2713 Mark as paid</button>'
          : '<span class="pill none">No fee set</span>')) +
      '<button class="btn secondary" id="pfEdit">Edit</button>' +
      '<button class="btn danger" id="pfDelete">Delete</button>' +
      '</div></div>' +
      (Number(st.feePerMonth) > 0 ? '' :
        '<p class="hint" style="margin-top:10px">No monthly fee set for this student yet — tap Edit and set the fee, then payments will count properly.</p>') +
      '<div class="kv">' +
      '<div><div class="k">Student type</div><div class="v">' + esc(typeLabel(st.studentType)) + '</div></div>' +
      '<div><div class="k">Admission date</div><div class="v">' + esc(prettyDate(st.admissionDate)) + '</div></div>' +
      '<div><div class="k">Fee per month</div><div class="v">' + money(st.feePerMonth) + '</div></div>' +
      '<div><div class="k">Subjects</div><div class="v">' + esc((st.subjects || []).join(', ') || '—') + '</div></div>' +
      '<div><div class="k">Outstanding</div><div class="v">' + money(d.outstanding) + '</div></div>' +
      '</div></div>';

    // Payment grid
    html += '<div class="card"><div class="card-head"><h2>Payments — ' + state.profileYear + '</h2>' +
      '<div style="display:flex;gap:8px;align-items:center">' +
      '<button class="btn secondary small" id="yrPrev">&larr;</button>' +
      '<button class="btn secondary small" id="yrNext">&rarr;</button>' +
      '<button class="btn small" id="pfPay">Record payment</button></div></div>' +
      '<p class="hint">Tap a month to record a payment for it. Expected is the monthly fee; paid is what came in.</p>';
    if (!grid.length){
      html += '<p class="empty">No payment months yet.</p>';
    } else {
      html += '<div class="pay-grid">' + grid.map(function(g){
        var cls = (g.status || 'unpaid').toLowerCase();
        return '<button class="pay-cell ' + cls + '" data-month="' + esc(g.month) + '">' +
          '<span class="m">' + esc(g.label || g.month) + '</span><br>' +
          '<span class="amt">Expected ' + money(g.expected) + '<br>Paid ' + money(g.paid) + '</span><br>' +
          pillFor(g.status) + '</button>';
      }).join('') + '</div>';
    }
    html += '</div>';

    // Payment history
    html += '<div class="card"><h2>Payment history</h2>';
    if (!payments.length){
      html += '<p class="empty">No payments yet.</p>';
    } else {
      html += '<ul class="list">' + payments.map(function(p){
        return '<li><span class="dot pay"></span><span class="grow"><strong>' + money(p.amount) + '</strong> &middot; ' + esc(p.month || '') +
          '<br><span class="meta">' + esc(p.method || '') + ' &middot; ' + esc(prettyDate(p.paidDate)) + (p.note ? ' &middot; ' + esc(p.note) : '') + '</span></span>' +
          '<a class="link-btn" href="/api/receipt/' + encodeURIComponent(p.id) + '" download>Receipt</a>' +
          '<button class="link-btn" data-del-payment="' + esc(p.id) + '" style="color:var(--red)">Delete</button></li>';
      }).join('') + '</ul>';
    }
    html += '</div>';

    // Attendance
    html += '<div class="card"><h2>Attendance</h2>' +
      '<p class="hint">Overall attendance: ' + (attPct === null ? 'no records yet' : attPct + '%') + '.</p>';
    if (!att.length){
      html += '<p class="empty">No attendance records yet.</p>';
    } else {
      var recent = att.slice(-12).reverse();
      html += '<ul class="list">' + recent.map(function(a){
        var s = (a.status || '').toLowerCase();
        return '<li><span class="grow">' + esc(prettyDate(a.date)) + '</span>' +
          '<span class="pill ' + s + '">' + esc(a.status) + '</span></li>';
      }).join('') + '</ul>';
    }
    html += '</div>';

    // Results
    html += '<div class="card"><div class="card-head"><h2>Results</h2>' +
      '<button class="btn small" id="pfAddResult">+ Add result</button></div>';
    if (!results.length){
      html += '<p class="empty">No results yet.</p>';
    } else {
      html += '<div class="table-wrap"><table><thead><tr><th>Subject</th><th>Exam</th><th>Date</th><th class="num">Score</th><th></th></tr></thead><tbody>';
      results.forEach(function(r){
        var pctTxt = r.maxScore ? Math.round((r.score / r.maxScore) * 100) + '%' : '';
        html += '<tr><td><strong>' + esc(r.subject) + '</strong>' + (r.comment ? '<br><span class="sub">' + esc(r.comment) + '</span>' : '') + '</td>' +
          '<td>' + esc(r.examType || '—') + '</td>' +
          '<td>' + esc(prettyDate(r.examDate)) + '</td>' +
          '<td class="num">' + esc(String(r.score)) + ' / ' + esc(String(r.maxScore)) + (pctTxt ? ' (' + pctTxt + ')' : '') + '</td>' +
          '<td><button class="link-btn" data-del-result="' + esc(r.id) + '" style="color:var(--red)">Delete</button></td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</div>';

    box.innerHTML = html;

    $('#pfEdit').addEventListener('click', function(){ openEditModal(st); });
    var pfMark = $('#pfMarkPaid');
    if (pfMark) pfMark.addEventListener('click', function(){
      pfMark.disabled = true;
      markAsPaid(st.id, st.statusMonth || monthStr(), function(){ loadProfile(); });
    });
    $('#pfDelete').addEventListener('click', function(){
      confirmModal('Delete student?', 'This will delete ' + st.name + ' and all their payments, attendance and results. This cannot be undone.', 'Delete', function(){
        api('/students/' + encodeURIComponent(st.id), {method:'DELETE'}).then(function(){
          toast('Student deleted.');
          showView('students');
        }).catch(function(err){ toast(err.message || 'Could not delete.', true); });
      });
    });
    $('#yrPrev').addEventListener('click', function(){ state.profileYear--; loadProfile(); });
    $('#yrNext').addEventListener('click', function(){ state.profileYear++; loadProfile(); });
    $('#pfPay').addEventListener('click', function(){ openPaymentModal(st.id); });
    box.querySelectorAll('.pay-cell').forEach(function(c){
      c.addEventListener('click', function(){ openPaymentModal(st.id, c.getAttribute('data-month')); });
    });
    $('#pfAddResult').addEventListener('click', function(){ openResultModal(st); });
    box.querySelectorAll('[data-del-payment]').forEach(function(b){
      b.addEventListener('click', function(){
        confirmModal('Delete payment?', 'This payment record will be removed.', 'Delete', function(){
          api('/payments/' + encodeURIComponent(b.getAttribute('data-del-payment')), {method:'DELETE'}).then(function(){
            toast('Payment deleted.'); loadProfile();
          }).catch(function(err){ toast(err.message || 'Could not delete.', true); });
        });
      });
    });
    box.querySelectorAll('[data-del-result]').forEach(function(b){
      b.addEventListener('click', function(){
        confirmModal('Delete result?', 'This result will be removed.', 'Delete', function(){
          api('/results/' + encodeURIComponent(b.getAttribute('data-del-result')), {method:'DELETE'}).then(function(){
            toast('Result deleted.'); loadProfile();
          }).catch(function(err){ toast(err.message || 'Could not delete.', true); });
        });
      });
    });
  }).catch(function(err){
    if (err && err.message === 'unauthorised') return;
    errBox.innerHTML = '<div class="page-error">Could not load this student — check your connection and try again.</div>';
    box.innerHTML = '';
  });
}

/* ---------- Edit student ---------- */
function openEditModal(st){
  loadCatalog().then(function(cat){
    var classes = cat.classes || [], subjects = cat.subjects || [];
    var classOpts = classes.map(function(c){
      return '<option value="' + esc(c) + '"' + (c === st.class ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    if (!classes.length) classOpts = '<option value="' + esc(st.class || '') + '">' + esc(st.class || '—') + '</option>';
    var subjChecks = subjects.map(function(s){
      var on = (st.subjects || []).indexOf(s) !== -1;
      return '<label class="check"><input type="checkbox" name="subjects" value="' + esc(s) + '"' + (on ? ' checked' : '') + '> ' + esc(s) + '</label>';
    }).join('') || '<p class="help">No subjects in the list yet.</p>';
    openModal('Edit student', st.name,
      '<div class="field"><label for="edName">Full name <span class="req">*</span></label>' +
        '<input type="text" id="edName" value="' + esc(st.name) + '"></div>' +
      '<div class="form-row">' +
        '<div class="field"><label for="edPhone">Phone</label><input type="tel" id="edPhone" value="' + esc(st.phone || '') + '"></div>' +
        '<div class="field"><label for="edClass">Class</label><select id="edClass">' + classOpts + '</select></div>' +
      '</div>' +
      typeFieldHtml(st.studentType || '') +
      '<div class="field"><label>Subjects</label><div class="checks">' + subjChecks + '</div></div>' +
      '<div class="form-row">' +
        '<div class="field"><label for="edDate">Admission date</label><input type="date" id="edDate" value="' + esc(st.admissionDate || '') + '"></div>' +
        '<div class="field"><label for="edFee">Fee per month (GH\u20B5)</label><input type="number" id="edFee" min="0" step="0.01" value="' + esc(st.feePerMonth || 0) + '"></div>' +
      '</div>' +
      '<div class="field"><label for="edStatus">Status</label><select id="edStatus">' +
        '<option value="active"' + ((st.status || 'active').toLowerCase() === 'active' ? ' selected' : '') + '>Active</option>' +
        '<option value="inactive"' + ((st.status || '').toLowerCase() === 'inactive' ? ' selected' : '') + '>Inactive</option>' +
      '</select><p class="help">Inactive students do not show on the attendance sheet.</p></div>',
      [
        {label:'Cancel', kind:'secondary', onClick:closeModal},
        {label:'Save changes', onClick:function(){
          var name = $('#edName').value.trim();
          if (!name){ modalError('Please type the student\'s name.'); return; }
          var typeChecked = $$('#modalBody input[name="studentType"]:checked')[0];
          var body = {
            name: name,
            phone: $('#edPhone').value.trim(),
            class: $('#edClass').value,
            studentType: typeChecked ? typeChecked.value : (st.studentType || ''),
            subjects: $$('#modalBody input[name="subjects"]:checked').map(function(c){ return c.value; }),
            admissionDate: $('#edDate').value,
            feePerMonth: Number($('#edFee').value) || 0,
            status: $('#edStatus').value
          };
          api('/students/' + encodeURIComponent(st.id), {method:'PATCH', body:body}).then(function(){
            closeModal(); toast('Student updated.'); loadProfile();
          }).catch(function(err){ modalError(err.message || 'Could not save.'); });
        }}
      ]);
    setTimeout(function(){ var f = $('#edName'); if (f) f.focus(); }, 50);
  });
}

/* ---------- Record payment ---------- */
function openPaymentModal(studentId, month){
  month = month || monthStr();
  /* Prefill: what is still owed for the chosen month, so a full payment is
     one tap on Save. pmRemaining is what the Save button and the live hint
     read. pmToken stops a slow reply for an old student/month overwriting
     the current one. */
  var pmRemaining = null, pmToken = 0;
  function updateOwedHint(){
    var owedEl = $('#pmOwed'), amtEl = $('#pmAmount');
    if (!owedEl || !amtEl || pmRemaining === null) return;
    var typed = Number(amtEl.value);
    if (!typed || typed <= 0) return;
    if (typed + 0.01 >= pmRemaining){
      owedEl.textContent = 'That covers the full fee — this will show as Paid \u2713.';
      owedEl.classList.add('ok');
    } else {
      owedEl.textContent = 'Still owed after this payment: ' + money(Math.round((pmRemaining - typed) * 100) / 100) + '.';
      owedEl.classList.remove('ok');
    }
  }
  function refreshPaymentPrefill(){
    var owedEl = $('#pmOwed'), amtEl = $('#pmAmount'), selEl = $('#pmStudent'), monEl = $('#pmMonth');
    if (!owedEl || !amtEl || !selEl) return;
    var sid = selEl.value, mon = (monEl && monEl.value) || month;
    if (!sid || !mon){ owedEl.textContent = ''; pmRemaining = null; return; }
    var my = ++pmToken;
    api('/students/' + encodeURIComponent(sid) + '?year=' + mon.slice(0, 4) + '&month=' + encodeURIComponent(mon)).then(function(d){
      if (my !== pmToken) return;
      var st = d.student || {}, grid = d.grid || [], cell = null;
      for (var i = 0; i < grid.length; i++){ if (grid[i].month === mon){ cell = grid[i]; break; } }
      var fee = Number(st.feePerMonth) || 0;
      var paid = cell ? (Number(cell.paid) || 0) : 0;
      var remaining = Math.max(0, Math.round((fee - paid) * 100) / 100);
      if (remaining <= 0.01) remaining = 0;
      var methodEl = $('#pmMethod');
      var lastMethod = (d.payments && d.payments[0] && d.payments[0].method) || '';
      if (methodEl && lastMethod) methodEl.value = lastMethod;
      pmRemaining = remaining;
      if (fee <= 0){
        owedEl.textContent = 'No monthly fee set for this student — set it in Edit student, or type any amount.';
        owedEl.classList.remove('ok');
        return;
      }
      if (remaining === 0){
        owedEl.textContent = 'Already paid in full for ' + monthName(mon) + ' \u2713 — nothing is owed.';
        owedEl.classList.add('ok');
        amtEl.value = '';
        amtEl.placeholder = '0.00';
      } else {
        owedEl.textContent = 'Still owed for ' + monthName(mon) + ': ' + money(remaining) +
          (paid > 0 ? ' (already paid ' + money(paid) + ')' : '') + ' — the amount is filled in for you.';
        owedEl.classList.remove('ok');
        amtEl.value = remaining.toFixed(2);
      }
    }).catch(function(){ /* leave the amount blank; the teacher can type it */ });
  }
  var bodyHtml =
    '<div class="field"><label for="pmStudent">Student</label>' +
      '<select id="pmStudent"><option value="">Loading students…</option></select></div>' +
    '<div class="form-row">' +
      '<div class="field"><label for="pmMonth">Month</label><input type="month" id="pmMonth" value="' + esc(month) + '"></div>' +
      '<div class="field"><label for="pmAmount">Amount (GH\u20B5) <span class="req">*</span></label><input type="number" id="pmAmount" min="0" step="0.01" placeholder="0.00"></div>' +
    '</div>' +
    '<p class="help pm-owed" id="pmOwed"></p>' +
    '<div class="form-row">' +
      '<div class="field"><label for="pmMethod">Method</label><select id="pmMethod">' +
        '<option>Cash</option><option>MoMo</option><option>Bank transfer</option></select></div>' +
      '<div class="field"><label for="pmDate">Date paid</label><input type="date" id="pmDate" value="' + todayStr() + '"></div>' +
    '</div>' +
    '<div class="field"><label for="pmNote">Note (optional)</label><input type="text" id="pmNote" placeholder="e.g. Part payment"></div>';
  openModal('Record payment', 'Add a payment for a student.', bodyHtml, [
    {label:'Cancel', kind:'secondary', onClick:closeModal},
    {label:'Save payment', onClick:function(){
      var sid = $('#pmStudent').value;
      var amount = Number($('#pmAmount').value);
      if (!sid){ modalError('Please pick a student.'); return; }
      if (!amount || amount <= 0){
        if (pmRemaining === 0){ modalError('Already paid in full for this month — nothing is owed.'); }
        else { modalError('Please type an amount more than 0.'); $('#pmAmount').focus(); }
        return;
      }
      api('/payments', {method:'POST', body:{
        studentId: sid,
        month: $('#pmMonth').value || monthStr(),
        amount: amount,
        method: $('#pmMethod').value,
        paidDate: $('#pmDate').value || todayStr(),
        note: $('#pmNote').value.trim()
      }}).then(function(){
        closeModal(); toast('Payment saved.');
        if (state.view === 'profile') loadProfile();
        if (state.view === 'dashboard') loadDashboard();
        if (state.view === 'students') loadStudents();
      }).catch(function(err){ modalError(err.message || 'Could not save the payment.'); });
    }}
  ]);
  // Fill the student list (active students, first page of 100).
  api('/students?status=active&sort=name&page=1&per_page=100&month=' + encodeURIComponent(monthStr())).then(function(d){
    var sel = $('#pmStudent');
    if (!sel) return;
    var rows = d.students || [];
    if (!rows.length){ sel.innerHTML = '<option value="">No active students yet</option>'; return; }
    sel.innerHTML = rows.map(function(s){
      return '<option value="' + esc(s.id) + '"' + (studentId && s.id === studentId ? ' selected' : '') + '>' +
        esc(s.name) + ' (' + esc(s.id) + ')</option>';
    }).join('');
    if (!studentId && rows.length) sel.value = rows[0].id;
    refreshPaymentPrefill();
  }).catch(function(){
    var sel = $('#pmStudent');
    if (sel) sel.innerHTML = '<option value="">Could not load students</option>';
  });
  var pmSel = $('#pmStudent'), pmMon = $('#pmMonth'), pmAmt = $('#pmAmount');
  if (pmSel) pmSel.addEventListener('change', refreshPaymentPrefill);
  if (pmMon) pmMon.addEventListener('change', refreshPaymentPrefill);
  if (pmAmt) pmAmt.addEventListener('input', updateOwedHint);
  setTimeout(function(){ var f = $('#pmAmount'); if (f) f.focus(); }, 50);
}

/* ---------- Add result ---------- */
function openResultModal(st){
  loadCatalog().then(function(cat){
    var subjects = cat.subjects || [];
    var opts = subjects.map(function(s){ return '<option value="' + esc(s) + '">' + esc(s) + '</option>'; }).join('');
    openModal('Add result', 'Add an exam result for ' + st.name + '.',
      '<div class="form-row">' +
        '<div class="field"><label for="rsSubject">Subject</label><select id="rsSubject">' + opts + '</select></div>' +
        '<div class="field"><label for="rsType">Exam type</label><input type="text" id="rsType" placeholder="e.g. Mid-term, Final, Mock"></div>' +
      '</div>' +
      '<div class="form-row">' +
        '<div class="field"><label for="rsDate">Exam date</label><input type="date" id="rsDate" value="' + todayStr() + '"></div>' +
        '<div class="field"><label for="rsMax">Maximum score</label><input type="number" id="rsMax" min="1" step="1" value="100"></div>' +
      '</div>' +
      '<div class="field"><label for="rsScore">Score <span class="req">*</span></label><input type="number" id="rsScore" min="0" step="0.01" placeholder="e.g. 78"></div>' +
      '<div class="field"><label for="rsComment">Comment (optional)</label><input type="text" id="rsComment" placeholder="e.g. Good work"></div>',
      [
        {label:'Cancel', kind:'secondary', onClick:closeModal},
        {label:'Save result', onClick:function(){
          var score = Number($('#rsScore').value);
          var max = Number($('#rsMax').value);
          if (isNaN(score) || score < 0){ modalError('Please type a score of 0 or more.'); return; }
          if (!max || max <= 0){ modalError('Please type a maximum score more than 0.'); return; }
          api('/results', {method:'POST', body:{
            studentId: st.id,
            subject: $('#rsSubject').value,
            examType: $('#rsType').value.trim(),
            examDate: $('#rsDate').value || todayStr(),
            score: score,
            maxScore: max,
            comment: $('#rsComment').value.trim()
          }}).then(function(){
            closeModal(); toast('Result saved.'); loadProfile();
          }).catch(function(err){ modalError(err.message || 'Could not save the result.'); });
        }}
      ]);
    setTimeout(function(){ var f = $('#rsScore'); if (f) f.focus(); }, 50);
  });
}

/* ---------- Admissions ---------- */
function loadAdmissions(){
  var box = $('#admContent'), errBox = $('#admError');
  errBox.innerHTML = '';
  box.innerHTML = '<p class="loading">Loading admissions…</p>';
  /* WhatsApp number comes from the school record in the database, so a
     number change in SchoolOS flows through here automatically. Falls back
     to the current number if the school record cannot be read. */
  Promise.all([
    api('/admissions'),
    api('/school').catch(function(){ return null; })
  ]).then(function(res){
    var d = res[0], school = res[1] || {};
    var wa = String(school.whatsapp || '233244653758').replace(/[^0-9]/g, '');
    var waDisplay = wa.replace(/^233/, '0');
    var recent = d.recent || [];
    var html = '';
    html += '<div class="card wa-card"><h2>New admissions come through WhatsApp</h2>' +
      '<p>Parents message the school on WhatsApp to ask about classes. Answer them there, take the student\'s details, then register the student from the Students page.</p>' +
      '<div class="wa-num">WhatsApp: ' + esc(waDisplay) + '</div>' +
      '<a class="wa-btn" href="https://wa.me/' + esc(wa) + '" target="_blank" rel="noopener">Open WhatsApp &#8599;</a> ' +
      '<button class="wa-btn" id="admRegister">+ Register student</button></div>';

    html += '<div class="grid stats">' +
      stat('Admissions this month', d.thisMonth ?? 0, '') +
      stat('Total students', d.total ?? 0, '') +
      '</div>';

    html += '<div class="card"><h2>How to admit a student</h2>' +
      '<ol style="margin:8px 0 0 20px;line-height:1.9;font-size:14.5px">' +
      '<li>Open WhatsApp and read the parent\'s message.</li>' +
      '<li>Ask for the student\'s full name, phone number, class and subjects.</li>' +
      '<li>Go to <strong>Students</strong> and tap <strong>Register student</strong>, then pick the student type (Pre-SHS, SHS 1, SHS 2 &amp; 3 or Remedial).</li>' +
      '<li>Type the details and save. The student gets an ID like WWC-001.</li>' +
      '</ol></div>';

    html += '<div class="card"><h2>Recent registrations</h2>';
    if (!recent.length){
      html += '<p class="empty">No students registered yet.</p>';
    } else {
      html += '<ul class="list">' + recent.map(function(r){
        return '<li><span class="dot reg"></span><span class="grow"><strong>' + esc(r.name) + '</strong><br>' +
          '<span class="meta">' + esc(r.id) + (r.studentType ? ' &middot; ' + esc(typeLabel(r.studentType)) : '') + (r.class ? ' &middot; ' + esc(r.class) : '') + (r.phone ? ' &middot; ' + esc(r.phone) : '') + '</span></span>' +
          '<span class="meta">' + esc(prettyDate(r.admissionDate)) + '</span>' +
          '<button class="link-btn" data-open-student="' + esc(r.id) + '">Open</button></li>';
      }).join('') + '</ul>';
    }
    html += '</div>';
    box.innerHTML = html;
    var admReg = $('#admRegister');
    if (admReg) admReg.addEventListener('click', openRegisterModal);
    box.querySelectorAll('[data-open-student]').forEach(function(b){
      b.addEventListener('click', function(){ openProfile(b.getAttribute('data-open-student')); });
    });
  }).catch(function(err){
    if (err && err.message === 'unauthorised') return;
    errBox.innerHTML = '<div class="page-error">Could not load admissions — check your connection and try again.</div>';
    box.innerHTML = '';
  });
}

/* ---------- Timetable ---------- */
/* The week's class slots. Starts EMPTY — the headmaster adds each class.
   Days Monday–Saturday, classes 4:00–7:00 PM. Nothing is invented here. */
var TT_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function fmtTime(hhmm){
  var parts = String(hhmm || '').split(':');
  var h = Number(parts[0]), m = parts[1] || '00';
  if (!isFinite(h)) return hhmm;
  var ap = h >= 12 ? 'PM' : 'AM';
  var h12 = h % 12; if (h12 === 0) h12 = 12;
  return h12 + ':' + m + ' ' + ap;
}
function ttProgrammeOptions(selected){
  return STUDENT_TYPES.map(function(t){
    return '<option value="' + esc(t.label) + '"' + (selected === t.label ? ' selected' : '') + '>' + t.label + '</option>';
  }).join('');
}
function loadTimetable(){
  var box = $('#ttContent'), errBox = $('#ttError');
  errBox.innerHTML = '';
  box.innerHTML = '<p class="loading">Loading timetable…</p>';
  api('/timetable').then(function(d){
    state.tt.entries = d.entries || [];
    state.tt.setup = d.setup !== false;
    return api('/timetable/file').catch(function(){ return {file: null, setup: state.tt.setup}; });
  }).then(function(f){
    state.tt.file = (f && f.file) || null;
    if (f && f.setup === false) state.tt.setup = false;
    renderTimetable();
  }).catch(function(err){
    if (err && err.message === 'unauthorised') return;
    errBox.innerHTML = '<div class="page-error">Could not load the timetable — check your connection and try again.</div>';
    box.innerHTML = '';
  });
}
function renderTimetable(){
  var box = $('#ttContent'), errBox = $('#ttError');
  var addBtn = $('#addTimetableBtn');
  errBox.innerHTML = '';
  if (!state.tt.setup){
    if (addBtn) addBtn.disabled = true;
    box.innerHTML = '<div class="card"><h2>The timetable isn\'t set up yet</h2>' +
      '<p>The database update for the timetable still needs to be run. Ask Muse to apply it, then come back here to add the classes.</p></div>';
    return;
  }
  if (addBtn) addBtn.disabled = false;
  var entries = state.tt.entries;
  var file = state.tt.file;
  var html = '';
  /* Softcopy card first: a photo or PDF of the printed timetable. */
  html += '<div class="card"><div class="card-head"><h2>Timetable softcopy</h2></div>' +
    '<p class="hint">A photo or PDF of the printed timetable. It shows on the website, above the classes you type in. Uploading a new one replaces the old one.</p>';
  if (file){
    html += '<p style="font-size:14.5px">Softcopy: ' + (file.kind === 'pdf' ? 'a PDF' : 'a photo') +
      (file.uploadedAt ? ' &middot; uploaded ' + esc(String(file.uploadedAt).slice(0, 10)) : '') + '</p>';
    if (file.kind === 'image'){
      html += '<img src="data:' + esc(file.mime) + ';base64,' + file.data + '" alt="Timetable softcopy" style="max-width:260px;border-radius:11px;border:1px solid rgba(15,42,68,.14);margin-top:8px" onerror="this.style.display=\'none\'">';
    }
  } else {
    html += '<p class="empty">No softcopy uploaded yet.</p>';
  }
  html += '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">' +
    '<button class="btn secondary" id="ttUploadBtn">Upload timetable</button>' +
    (file ? '<button class="btn secondary" id="ttRemoveBtn">Remove softcopy</button>' : '') +
    '</div><input type="file" id="ttFileInput" accept="image/jpeg,image/png,application/pdf" hidden></div>';
  if (!entries.length){
    html += '<div class="card"><h2>No classes on the timetable yet</h2>' +
      '<p>Tap <strong>Add class</strong> to put the first one in. Classes run 4:00 PM – 7:00 PM, Monday to Saturday.</p></div>';
    box.innerHTML = html;
    wireTimetableFileButtons();
    return;
  }
  TT_DAYS.forEach(function(day){
    var dayRows = entries.filter(function(e){ return e.day === day; });
    if (!dayRows.length) return;
    html += '<div class="card"><div class="card-head"><h2>' + day + '</h2></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Time</th><th>Programme</th><th>Subject</th><th>Teacher</th><th></th></tr></thead><tbody>';
    dayRows.forEach(function(e){
      html += '<tr><td><strong>' + esc(fmtTime(e.startTime)) + ' – ' + esc(fmtTime(e.endTime)) + '</strong></td>' +
        '<td>' + esc(e.programme) + '</td>' +
        '<td>' + esc(e.subject) + '</td>' +
        '<td>' + esc(e.teacher || '—') + '</td>' +
        '<td style="white-space:nowrap"><button class="link-btn" data-edit-tt="' + esc(e.id) + '">Edit</button> ' +
        '<button class="link-btn" data-del-tt="' + esc(e.id) + '" style="color:var(--red)">Delete</button></td></tr>';
    });
    html += '</tbody></table></div></div>';
  });
  box.innerHTML = html;
  wireTimetableFileButtons();
  box.querySelectorAll('[data-edit-tt]').forEach(function(b){
    b.addEventListener('click', function(){
      var entry = null;
      state.tt.entries.forEach(function(e){ if (String(e.id) === b.getAttribute('data-edit-tt')) entry = e; });
      if (entry) openTimetableModal(entry);
    });
  });
  box.querySelectorAll('[data-del-tt]').forEach(function(b){
    b.addEventListener('click', function(){
      var entry = null;
      state.tt.entries.forEach(function(e){ if (String(e.id) === b.getAttribute('data-del-tt')) entry = e; });
      var label = entry ? (entry.day + ' ' + fmtTime(entry.startTime) + ' — ' + entry.subject) : 'this class';
      confirmModal('Delete class?', 'This will remove ' + label + ' from the timetable.', 'Delete', function(){
        api('/timetable/' + encodeURIComponent(b.getAttribute('data-del-tt')), {method:'DELETE'}).then(function(){
          toast('Class deleted.'); loadTimetable();
        }).catch(function(err){ toast(err.message || 'Could not delete.', true); });
      });
    });
  });
}
function wireTimetableFileButtons(){
  var upBtn = $('#ttUploadBtn');
  var fileInput = $('#ttFileInput');
  if (upBtn && fileInput){
    upBtn.addEventListener('click', function(){ fileInput.click(); });
    fileInput.addEventListener('change', function(){ handleTimetableFilePicked(fileInput); });
  }
  var rmBtn = $('#ttRemoveBtn');
  if (rmBtn){
    rmBtn.addEventListener('click', function(){
      confirmModal('Remove softcopy?', 'The photo or PDF of the timetable will be taken off the website.', 'Remove', function(){
        api('/timetable/file', {method:'DELETE'}).then(function(){
          toast('Softcopy removed.'); loadTimetable();
        }).catch(function(err){ toast(err.message || 'Could not remove it.', true); });
      });
    });
  }
}
function ttFileToBase64(blob){
  return new Promise(function(resolve, reject){
    var reader = new FileReader();
    reader.onload = function(){ resolve(String(reader.result || '')); };
    reader.onerror = function(){ reject(new Error('Could not read that file.')); };
    reader.readAsDataURL(blob);
  });
}
/* Photos are shrunk in the browser before sending: longest side 1200px,
   JPEG quality 80 — a phone photo of the printed timetable comes down to
   well under the 400 KB limit. PDFs cannot be shrunk, so they are checked
   as they are. */
function shrinkTimetableImage(file){
  return new Promise(function(resolve, reject){
    var img = new Image();
    var url = URL.createObjectURL(file);
    img.onload = function(){
      URL.revokeObjectURL(url);
      var w = img.naturalWidth, h = img.naturalHeight;
      var scale = Math.min(1, 1200 / Math.max(w, h));
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(function(blob){
        if (!blob) reject(new Error('Could not read that photo.'));
        else resolve(blob);
      }, 'image/jpeg', 0.8);
    };
    img.onerror = function(){ URL.revokeObjectURL(url); reject(new Error('That file is not a photo the browser can read.')); };
    img.src = url;
  });
}
function handleTimetableFilePicked(input){
  var file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  var isPdf = file.type === 'application/pdf';
  var isImg = file.type === 'image/jpeg' || file.type === 'image/png';
  if (!isPdf && !isImg){
    toast('That file is not a photo or a PDF. Please choose a JPG, PNG or PDF.', true);
    return;
  }
  var send = function(blob, mime, kind){
    if (blob.size > 400 * 1024){
      toast('That file is still too big after shrinking (over 400 KB). Please use a smaller photo or a smaller PDF.', true);
      return;
    }
    ttFileToBase64(blob).then(function(dataUrl){
      var b64 = String(dataUrl).split(',')[1] || '';
      return api('/timetable/file', {method:'POST', body:{kind: kind, mime: mime, data: b64}});
    }).then(function(){
      toast('Timetable softcopy saved. It now shows on the website.');
      loadTimetable();
    }).catch(function(err){ toast(err.message || 'Could not save the softcopy.', true); });
  };
  if (isPdf){
    if (file.size > 400 * 1024){
      toast('That PDF is over 400 KB. Please use a smaller PDF.', true);
      return;
    }
    send(file, 'application/pdf', 'pdf');
  } else {
    toast('Shrinking the photo…');
    shrinkTimetableImage(file).then(function(blob){
      send(blob, 'image/jpeg', 'image');
    }).catch(function(err){ toast(err.message || 'Could not read that photo.', true); });
  }
}
$('#addTimetableBtn').addEventListener('click', function(){ openTimetableModal(null); });
function openTimetableModal(entry){
  var isEdit = !!entry;
  openModal(isEdit ? 'Edit class' : 'Add class', isEdit ? 'Change this class on the timetable.' : 'Add one class to the timetable. Classes run 4:00 PM – 7:00 PM.',
    '<div class="form-row">' +
      '<div class="field"><label for="ttDay">Day <span class="req">*</span></label><select id="ttDay">' +
        TT_DAYS.map(function(d){
          return '<option value="' + d + '"' + (entry && entry.day === d ? ' selected' : '') + '>' + d + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label for="ttProgramme">Programme <span class="req">*</span></label><select id="ttProgramme">' +
        ttProgrammeOptions(entry ? entry.programme : '') + '</select></div>' +
    '</div>' +
    '<div class="form-row">' +
      '<div class="field"><label for="ttStart">Start time <span class="req">*</span></label><input type="time" id="ttStart" value="' + (entry ? esc(entry.startTime) : '16:00') + '"></div>' +
      '<div class="field"><label for="ttEnd">End time <span class="req">*</span></label><input type="time" id="ttEnd" value="' + (entry ? esc(entry.endTime) : '19:00') + '"></div>' +
    '</div>' +
    '<div class="field"><label for="ttSubject">Subject <span class="req">*</span></label><input type="text" id="ttSubject" placeholder="e.g. Mathematics" value="' + (entry ? esc(entry.subject) : '') + '"></div>' +
    '<div class="field"><label for="ttTeacher">Teacher</label><input type="text" id="ttTeacher" placeholder="Leave blank if not set yet" value="' + (entry ? esc(entry.teacher || '') : '') + '"><p class="help">Optional — leave it blank if no teacher is set for this class yet.</p></div>',
    [
      {label:'Cancel', kind:'secondary', onClick:closeModal},
      {label: isEdit ? 'Save changes' : 'Add class', onClick:function(){
        var start = $('#ttStart').value, end = $('#ttEnd').value;
        var subject = $('#ttSubject').value.trim();
        if (!start){ modalError('Pick a start time.'); return; }
        if (!end){ modalError('Pick an end time.'); return; }
        if (end <= start){ modalError('The end time must be after the start time.'); return; }
        if (!subject){ modalError('Enter the subject.'); $('#ttSubject').focus(); return; }
        var body = {
          day: $('#ttDay').value,
          startTime: start,
          endTime: end,
          programme: $('#ttProgramme').value,
          subject: subject,
          teacher: $('#ttTeacher').value.trim()
        };
        var req = isEdit
          ? api('/timetable/' + encodeURIComponent(entry.id), {method:'PATCH', body: body})
          : api('/timetable', {method:'POST', body: body});
        req.then(function(){
          closeModal();
          toast(isEdit ? 'Class updated.' : 'Class added to the timetable.');
          if (state.view === 'timetable') loadTimetable();
        }).catch(function(err){ modalError(err.message || 'Could not save the class.'); });
      }}
    ]);
  setTimeout(function(){ var f = $('#ttSubject'); if (f) f.focus(); }, 50);
}

/* ---------- Teachers + salaries ---------- */
/* Teachers and their monthly salaries. Starts EMPTY — the headmaster
   adds real teachers. Same rules as student fees: partial payments
   allowed, one status rule everywhere (Paid / Partial / Unpaid, or
   "No salary" when no monthly salary is set), one-tap Mark as paid. */
$('#teachMonth').value = state.teach.month;
$('#teachMonth').addEventListener('change', function(){
  state.teach.month = this.value || monthStr();
  loadTeachers();
});
$('#addTeacherBtn').addEventListener('click', function(){ openTeacherModal(null); });

/* Same pill as student fees, except "no fee" reads "No salary" here. */
function teacherPill(status){
  var s = (status || '').toLowerCase();
  if (s === 'none') return '<span class="pill none">No salary</span>';
  return pillFor(status);
}

function loadTeachers(){
  var box = $('#teachContent'), errBox = $('#teachError');
  errBox.innerHTML = '';
  box.innerHTML = '<p class="loading">Loading teachers…</p>';
  api('/teachers?month=' + encodeURIComponent(state.teach.month)).then(function(d){
    state.teach.teachers = d.teachers || [];
    state.teach.totals = d.totals || {totalDue:0, totalPaid:0, totalOwed:0};
    state.teach.counts = d.counts || {paid:0, partial:0, unpaid:0, noSalary:0};
    state.teach.setup = d.setup !== false;
    renderTeachers();
  }).catch(function(err){
    if (err && err.message === 'unauthorised') return;
    errBox.innerHTML = '<div class="page-error">Could not load teachers — check your connection and try again.</div>';
    box.innerHTML = '';
  });
}

function renderTeachers(){
  var box = $('#teachContent'), errBox = $('#teachError');
  var addBtn = $('#addTeacherBtn');
  errBox.innerHTML = '';
  if (!state.teach.setup){
    if (addBtn) addBtn.disabled = true;
    box.innerHTML = '<div class="card"><h2>Teachers aren\'t set up yet</h2>' +
      '<p>The database update for teachers still needs to be run. Ask Muse to apply it, then come back here to add the teachers.</p></div>';
    return;
  }
  if (addBtn) addBtn.disabled = false;
  var t = state.teach.totals, c = state.teach.counts;
  var teachers = state.teach.teachers;
  var html = '';
  html += '<div class="grid stats">' +
    stat('Salaries due — ' + monthName(state.teach.month), money(t.totalDue), '', true) +
    stat('Paid — ' + monthName(state.teach.month), money(t.totalPaid), '', true) +
    stat('Still owed — ' + monthName(state.teach.month), money(t.totalOwed), '', true) +
    '</div>';
  var owedCount = (c.unpaid || 0) + (c.partial || 0);
  html += '<p class="hint" style="margin:2px 0 14px">' +
    (teachers.length
      ? (owedCount
        ? owedCount + ' teacher' + (owedCount === 1 ? '' : 's') + ' still owed for ' + monthName(state.teach.month) + ' — ' + (c.paid || 0) + ' paid in full.'
        : 'Everybody is paid for ' + monthName(state.teach.month) + '.')
      : 'No teachers added yet.') +
    '</p>';
  if (!teachers.length){
    html += '<div class="card"><h2>No teachers added yet</h2>' +
      '<p>Tap <strong>Add teacher</strong> to put the first one in. Add the name, the subjects they teach, and their monthly salary.</p></div>';
    box.innerHTML = html;
    return;
  }
  teachers.forEach(function(te){
    html += '<div class="card"><div class="card-head"><h2>' + esc(te.name) + '</h2>' + teacherPill(te.status) + '</div>' +
      '<div class="kv">' +
      '<div><div class="k">Subjects</div><div class="v">' + esc((te.subjects || []).join(', ') || '—') + '</div></div>' +
      '<div><div class="k">Phone</div><div class="v">' + esc(te.phone || '—') + '</div></div>' +
      '<div><div class="k">Monthly salary</div><div class="v">' + money(te.monthlySalary) + '</div></div>' +
      '<div><div class="k">Paid — ' + esc(monthName(state.teach.month)) + '</div><div class="v">' + money(te.paid) + '</div></div>' +
      '<div><div class="k">Still owed</div><div class="v">' + money(te.owed) + '</div></div>' +
      '</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">' +
      (te.monthlySalary > 0 && te.status !== 'paid'
        ? '<button class="btn mark-paid small" data-mark-teacher="' + esc(te.id) + '">\u2713 Mark as paid</button>' : '') +
      '<button class="btn small" data-pay-teacher="' + esc(te.id) + '">Record payment</button>' +
      '<button class="btn secondary small" data-hist-teacher="' + esc(te.id) + '">History</button>' +
      '<button class="btn secondary small" data-edit-teacher="' + esc(te.id) + '">Edit</button>' +
      '<button class="btn danger small" data-del-teacher="' + esc(te.id) + '">Delete</button>' +
      '</div></div>';
  });
  box.innerHTML = html;
  function findTeacher(id){
    var found = null;
    state.teach.teachers.forEach(function(te){ if (String(te.id) === String(id)) found = te; });
    return found;
  }
  box.querySelectorAll('[data-mark-teacher]').forEach(function(b){
    b.addEventListener('click', function(){
      var te = findTeacher(b.getAttribute('data-mark-teacher'));
      if (!te) return;
      b.disabled = true;
      markTeacherPaid(te.id, state.teach.month, function(){ loadTeachers(); });
    });
  });
  box.querySelectorAll('[data-pay-teacher]').forEach(function(b){
    b.addEventListener('click', function(){
      var te = findTeacher(b.getAttribute('data-pay-teacher'));
      if (te) openTeacherPaymentModal(te, state.teach.month);
    });
  });
  box.querySelectorAll('[data-hist-teacher]').forEach(function(b){
    b.addEventListener('click', function(){
      var te = findTeacher(b.getAttribute('data-hist-teacher'));
      if (te) openTeacherHistoryModal(te);
    });
  });
  box.querySelectorAll('[data-edit-teacher]').forEach(function(b){
    b.addEventListener('click', function(){
      var te = findTeacher(b.getAttribute('data-edit-teacher'));
      if (te) openTeacherModal(te);
    });
  });
  box.querySelectorAll('[data-del-teacher]').forEach(function(b){
    b.addEventListener('click', function(){
      var te = findTeacher(b.getAttribute('data-del-teacher'));
      if (!te) return;
      confirmModal('Delete teacher?', 'This will delete ' + te.name + ' and all their salary payments. This cannot be undone.', 'Delete', function(){
        api('/teachers/' + encodeURIComponent(te.id), {method:'DELETE'}).then(function(){
          toast('Teacher deleted.'); loadTeachers();
        }).catch(function(err){ toast(err.message || 'Could not delete.', true); });
      });
    });
  });
}

/* One tap, no typing: mark a whole month's salary paid. The server works
   out the amount from the teacher's monthly salary, so it can never
   double-pay. */
function markTeacherPaid(teacherId, month, onDone){
  api('/teacher-payments/mark-paid', {method:'POST', body:{teacherId: teacherId, month: month}}).then(function(d){
    if (d.alreadyPaid){
      toast('Already paid for ' + monthName(month) + ' — nothing was paid twice.');
    } else {
      toast('Marked as paid — ' + money(d.paid) + ' for ' + monthName(month) +
        ' (' + ((d.payment && d.payment.method) || 'Cash') + ').');
    }
    if (typeof onDone === 'function') onDone(d);
  }).catch(function(err){
    toast(err.message || 'Could not mark as paid.', true);
  });
}

function openTeacherModal(teacher){
  var isEdit = !!teacher;
  openModal(isEdit ? 'Edit teacher' : 'Add teacher',
    isEdit ? 'Change this teacher\'s details.' : 'Add a teacher. No salary is paid until you record it.',
    '<div class="field"><label for="tcName">Full name <span class="req">*</span></label>' +
      '<input type="text" id="tcName" placeholder="e.g. Kwame Mensah" value="' + (teacher ? esc(teacher.name) : '') + '"></div>' +
    '<div class="form-row">' +
      '<div class="field"><label for="tcPhone">Phone</label><input type="tel" id="tcPhone" placeholder="e.g. 024 000 0000" value="' + (teacher ? esc(teacher.phone || '') : '') + '"></div>' +
      '<div class="field"><label for="tcSalary">Monthly salary (GH\u20B5)</label><input type="number" id="tcSalary" min="0" step="0.01" value="' + (teacher ? teacher.monthlySalary : 0) + '"><p class="help">May be 0 if no salary is set yet.</p></div>' +
    '</div>' +
    '<div class="field"><label for="tcSubjects">Subjects they teach</label><input type="text" id="tcSubjects" placeholder="e.g. Mathematics, Physics" value="' + (teacher ? esc((teacher.subjects || []).join(', ')) : '') + '"><p class="help">Separate subjects with commas.</p></div>',
    [
      {label:'Cancel', kind:'secondary', onClick:closeModal},
      {label: isEdit ? 'Save changes' : 'Add teacher', onClick:function(){
        var name = $('#tcName').value.trim();
        if (!name){ modalError('Please type the teacher\'s name.'); $('#tcName').focus(); return; }
        var salary = Number($('#tcSalary').value);
        if (!Number.isFinite(salary) || salary < 0){ modalError('Enter a salary of 0 or more.'); $('#tcSalary').focus(); return; }
        var subjects = $('#tcSubjects').value.split(',').map(function(s){ return s.trim(); }).filter(function(s){ return s; });
        var body = {name: name, phone: $('#tcPhone').value.trim(), monthlySalary: salary, subjects: subjects};
        var req = isEdit
          ? api('/teachers/' + encodeURIComponent(teacher.id), {method:'PATCH', body: body})
          : api('/teachers', {method:'POST', body: body});
        req.then(function(){
          closeModal();
          toast(isEdit ? 'Teacher updated.' : 'Teacher added.');
          if (state.view === 'teachers') loadTeachers();
        }).catch(function(err){ modalError(err.message || 'Could not save the teacher.'); });
      }}
    ]);
  setTimeout(function(){ var f = $('#tcName'); if (f) f.focus(); }, 50);
}

function openTeacherPaymentModal(teacher, month){
  month = month || state.teach.month;
  /* Prefill: what is still owed for the chosen month, so a full payment is
     one tap on Save. tpRemaining is what the Save button and the live hint
     read. Changing the month re-reads the teacher's paid-so-far for it. */
  var tpRemaining = null;
  function setOwedHint(found, mon){
    var owedEl = $('#tpOwed'), amtEl = $('#tpAmount');
    if (!owedEl || !amtEl) return;
    var rem = Math.max(0, Math.round(((Number(found.monthlySalary) || 0) - (Number(found.paid) || 0)) * 100) / 100);
    if (rem <= 0.01) rem = 0;
    tpRemaining = rem;
    if (found.monthlySalary <= 0){
      owedEl.textContent = 'No monthly salary set for this teacher — set it in Edit, or type any amount.';
      owedEl.classList.remove('ok');
      return;
    }
    if (rem === 0){
      owedEl.textContent = 'Already paid in full for ' + monthName(mon) + ' \u2713 — nothing is owed.';
      owedEl.classList.add('ok');
      amtEl.value = '';
      amtEl.placeholder = '0.00';
    } else {
      owedEl.textContent = 'Still owed for ' + monthName(mon) + ': ' + money(rem) +
        (found.paid > 0 ? ' (already paid ' + money(found.paid) + ')' : '') + ' — the amount is filled in for you.';
      owedEl.classList.remove('ok');
      amtEl.value = rem.toFixed(2);
    }
  }
  function updateOwedHint(){
    var owedEl = $('#tpOwed'), amtEl = $('#tpAmount');
    if (!owedEl || !amtEl || tpRemaining === null) return;
    var typed = Number(amtEl.value);
    if (!typed || typed <= 0) return;
    if (typed + 0.01 >= tpRemaining){
      owedEl.textContent = 'That covers the full salary — this will show as Paid \u2713.';
      owedEl.classList.add('ok');
    } else {
      owedEl.textContent = 'Still owed after this payment: ' + money(Math.round((tpRemaining - typed) * 100) / 100) + '.';
      owedEl.classList.remove('ok');
    }
  }
  var bodyHtml =
    '<div class="field"><label>Teacher</label><p style="font-size:15px;font-weight:600">' + esc(teacher.name) + '</p></div>' +
    '<div class="form-row">' +
      '<div class="field"><label for="tpMonth">Month</label><input type="month" id="tpMonth" value="' + esc(month) + '"></div>' +
      '<div class="field"><label for="tpAmount">Amount (GH\u20B5) <span class="req">*</span></label><input type="number" id="tpAmount" min="0" step="0.01" placeholder="0.00"></div>' +
    '</div>' +
    '<p class="help pm-owed" id="tpOwed"></p>' +
    '<div class="form-row">' +
      '<div class="field"><label for="tpMethod">Method</label><select id="tpMethod">' +
        '<option>Cash</option><option>MoMo</option><option>Bank transfer</option></select></div>' +
      '<div class="field"><label for="tpDate">Date paid</label><input type="date" id="tpDate" value="' + todayStr() + '"></div>' +
    '</div>' +
    '<div class="field"><label for="tpNote">Note (optional)</label><input type="text" id="tpNote" placeholder="e.g. Part payment"></div>';
  openModal('Record salary payment', 'Add a salary payment for ' + teacher.name + '.', bodyHtml, [
    {label:'Cancel', kind:'secondary', onClick:closeModal},
    {label:'Save payment', onClick:function(){
      var amount = Number($('#tpAmount').value);
      if (!amount || amount <= 0){
        if (tpRemaining === 0){ modalError('Already paid in full for this month — nothing is owed.'); }
        else { modalError('Please type an amount more than 0.'); $('#tpAmount').focus(); }
        return;
      }
      api('/teacher-payments', {method:'POST', body:{
        teacherId: teacher.id,
        month: $('#tpMonth').value || month,
        amount: amount,
        method: $('#tpMethod').value,
        datePaid: $('#tpDate').value || todayStr(),
        note: $('#tpNote').value.trim()
      }}).then(function(){
        closeModal(); toast('Salary payment saved.');
        if (state.view === 'teachers') loadTeachers();
      }).catch(function(err){ modalError(err.message || 'Could not save the payment.'); });
    }}
  ]);
  setOwedHint(teacher, month);
  // Last-used method, so the teacher rarely has to change it.
  api('/teacher-payments?teacher_id=' + encodeURIComponent(teacher.id)).then(function(d){
    var m = $('#tpMethod');
    if (m && d.payments && d.payments[0] && d.payments[0].method) m.value = d.payments[0].method;
  }).catch(function(){});
  var tpMon = $('#tpMonth'), tpAmt = $('#tpAmount');
  if (tpMon) tpMon.addEventListener('change', function(){
    var mon = tpMon.value || month;
    api('/teachers?month=' + encodeURIComponent(mon)).then(function(d){
      var found = null;
      (d.teachers || []).forEach(function(t){ if (String(t.id) === String(teacher.id)) found = t; });
      if (found) setOwedHint(found, mon);
    }).catch(function(){});
  });
  if (tpAmt) tpAmt.addEventListener('input', updateOwedHint);
  setTimeout(function(){ var f = $('#tpAmount'); if (f) f.focus(); }, 50);
}

function openTeacherHistoryModal(teacher){
  openModal('Salary history — ' + teacher.name, 'Every salary payment recorded for this teacher.', '<p class="loading">Loading…</p>', [
    {label:'Close', kind:'secondary', onClick:closeModal}
  ]);
  api('/teacher-payments?teacher_id=' + encodeURIComponent(teacher.id)).then(function(d){
    var rows = d.payments || [];
    var html = '';
    if (!rows.length){
      html = '<p class="empty">No salary payments yet for ' + esc(teacher.name) + '.</p>';
    } else {
      html = '<ul class="list">' + rows.map(function(p){
        return '<li><span class="dot pay"></span><span class="grow"><strong>' + money(p.amount) + '</strong> &middot; ' + esc(monthName(p.month)) +
          '<br><span class="meta">' + esc(p.method || '') + ' &middot; ' + esc(prettyDate(p.datePaid)) + (p.note ? ' &middot; ' + esc(p.note) : '') + '</span></span>' +
          '<button class="link-btn" data-del-tpay="' + esc(p.id) + '" style="color:var(--red)">Delete</button></li>';
      }).join('') + '</ul>';
    }
    $('#modalBody').innerHTML = html;
    $$('#modalBody [data-del-tpay]').forEach(function(b){
      b.addEventListener('click', function(){
        confirmModal('Delete payment?', 'This salary payment record will be removed.', 'Delete', function(){
          api('/teacher-payments/' + encodeURIComponent(b.getAttribute('data-del-tpay')), {method:'DELETE'}).then(function(){
            toast('Payment deleted.');
            closeModal();
            if (state.view === 'teachers') loadTeachers();
          }).catch(function(err){ toast(err.message || 'Could not delete.', true); });
        });
      });
    });
  }).catch(function(){
    $('#modalBody').innerHTML = '<p class="page-error">Could not load the history — check your connection and try again.</p>';
  });
}

/* ---------- Expenses ---------- */
$('#expMonth').value = state.expMonth;
$('#expMonth').addEventListener('change', function(){
  state.expMonth = this.value || monthStr();
  loadExpenses();
});

function loadExpenses(){
  var box = $('#expContent'), errBox = $('#expError');
  errBox.innerHTML = '';
  box.innerHTML = '<p class="loading">Loading expenses…</p>';
  api('/expenses?month=' + encodeURIComponent(state.expMonth)).then(function(d){
    var rows = d.expenses || [];
    var html = '';
    html += '<div class="grid stats">' +
      stat('Total spent — ' + monthName(state.expMonth), money(d.total), '', true) +
      '</div>';
    html += '<div class="card"><div class="card-head"><h2>Expenses — ' + esc(monthName(state.expMonth)) + '</h2>' +
      '<button class="btn" id="addExpenseBtn">+ Add expense</button></div>';
    if (!rows.length){
      html += '<p class="empty">No expenses this month.</p>';
    } else {
      html += '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Category</th><th>Description</th><th class="num">Amount</th><th></th></tr></thead><tbody>';
      rows.forEach(function(e){
        html += '<tr><td>' + esc(prettyDate(e.date)) + '</td><td>' + esc(e.category) + '</td>' +
          '<td>' + esc(e.description || '—') + '</td><td class="num">' + money(e.amount) + '</td>' +
          '<td><button class="link-btn" data-del-expense="' + esc(e.id) + '" style="color:var(--red)">Delete</button></td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</div>';
    box.innerHTML = html;
    $('#addExpenseBtn').addEventListener('click', openExpenseModal);
    box.querySelectorAll('[data-del-expense]').forEach(function(b){
      b.addEventListener('click', function(){
        confirmModal('Delete expense?', 'This expense will be removed.', 'Delete', function(){
          api('/expenses/' + encodeURIComponent(b.getAttribute('data-del-expense')), {method:'DELETE'}).then(function(){
            toast('Expense deleted.'); loadExpenses();
          }).catch(function(err){ toast(err.message || 'Could not delete.', true); });
        });
      });
    });
  }).catch(function(err){
    if (err && err.message === 'unauthorised') return;
    errBox.innerHTML = '<div class="page-error">Could not load expenses — check your connection and try again.</div>';
    box.innerHTML = '';
  });
}

function openExpenseModal(){
  openModal('Add expense', 'Record money the school spent.',
    '<div class="form-row">' +
      '<div class="field"><label for="exCat">Category</label><select id="exCat">' +
        ['Salaries','Utilities','Rent','Materials','Maintenance','Other'].map(function(c){
          return '<option value="' + c + '">' + c + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label for="exAmount">Amount (GH\u20B5) <span class="req">*</span></label><input type="number" id="exAmount" min="0" step="0.01" placeholder="0.00"></div>' +
    '</div>' +
    '<div class="field"><label for="exDesc">Description</label><input type="text" id="exDesc" placeholder="e.g. Teacher salary for May"></div>' +
    '<div class="field"><label for="exDate">Date</label><input type="date" id="exDate" value="' + todayStr() + '"></div>',
    [
      {label:'Cancel', kind:'secondary', onClick:closeModal},
      {label:'Save expense', onClick:function(){
        var amount = Number($('#exAmount').value);
        if (!amount || amount <= 0){ modalError('Please type an amount more than 0.'); $('#exAmount').focus(); return; }
        api('/expenses', {method:'POST', body:{
          category: $('#exCat').value,
          description: $('#exDesc').value.trim(),
          amount: amount,
          date: $('#exDate').value || todayStr()
        }}).then(function(){
          closeModal(); toast('Expense saved.');
          if (state.view === 'expenses') loadExpenses();
          if (state.view === 'dashboard') loadDashboard();
        }).catch(function(err){ modalError(err.message || 'Could not save the expense.'); });
      }}
    ]);
  setTimeout(function(){ var f = $('#exAmount'); if (f) f.focus(); }, 50);
}

/* ---------- Attendance ---------- */
$('#attDate').value = state.attDate;
$('#attDate').addEventListener('change', function(){
  state.attDate = this.value || todayStr();
  state.attLoaded = false;
  loadAttendance();
});

function loadAttendance(){
  var box = $('#attContent'), errBox = $('#attError');
  errBox.innerHTML = '';
  box.innerHTML = '<p class="loading">Loading attendance…</p>';
  api('/attendance?date=' + encodeURIComponent(state.attDate)).then(function(d){
    var rows = d.rows || [];
    state.attMarks = {};
    rows.forEach(function(r){ state.attMarks[r.studentId] = r.status || ''; });
    state.attLoaded = true;
    renderAttendance(rows);
  }).catch(function(err){
    if (err && err.message === 'unauthorised') return;
    errBox.innerHTML = '<div class="page-error">Could not load attendance — check your connection and try again.</div>';
    box.innerHTML = '';
  });
}

function renderAttendance(rows){
  var box = $('#attContent');
  if (!rows.length){
    box.innerHTML = '<div class="card"><p class="empty">No active students yet. Register a student first.</p></div>';
    return;
  }
  function markedCount(){
    return Object.keys(state.attMarks).filter(function(k){ return state.attMarks[k]; }).length;
  }
  var html = '<div class="card">' +
    '<div class="att-summary"><span><b id="attMarked">' + markedCount() + '</b> of ' + rows.length + ' marked</span>' +
    '<span>Tap Present, Absent or Late for each student, then tap Save.</span></div>' +
    '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Class</th><th>Mark</th></tr></thead><tbody>';
  rows.forEach(function(r){
    var cur = state.attMarks[r.studentId] || '';
    html += '<tr><td><strong>' + esc(r.name) + '</strong></td><td>' + esc(r.class || '—') + '</td><td>' +
      '<span class="mark-group" data-student="' + esc(r.studentId) + '">' +
      '<button class="mark-btn' + (cur === 'present' ? ' on-present' : '') + '" data-mark="present">Present</button>' +
      '<button class="mark-btn' + (cur === 'absent' ? ' on-absent' : '') + '" data-mark="absent">Absent</button>' +
      '<button class="mark-btn' + (cur === 'late' ? ' on-late' : '') + '" data-mark="late">Late</button>' +
      '</span></td></tr>';
  });
  html += '</tbody></table></div>' +
    '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap">' +
    '<button class="btn secondary" id="attAllPresent">Mark all present</button>' +
    '<button class="btn" id="attSave">Save attendance</button></div></div>';
  box.innerHTML = html;

  box.querySelectorAll('.mark-group').forEach(function(g){
    g.addEventListener('click', function(e){
      var btn = e.target.closest('.mark-btn');
      if (!btn) return;
      var sid = g.getAttribute('data-student');
      state.attMarks[sid] = btn.getAttribute('data-mark');
      g.querySelectorAll('.mark-btn').forEach(function(b){
        b.classList.remove('on-present','on-absent','on-late');
      });
      btn.classList.add('on-' + btn.getAttribute('data-mark'));
      var m = $('#attMarked');
      if (m) m.textContent = markedCount();
    });
  });
  $('#attAllPresent').addEventListener('click', function(){
    rows.forEach(function(r){ state.attMarks[r.studentId] = 'present'; });
    renderAttendance(rows);
  });
  $('#attSave').addEventListener('click', function(){
    // Only send students the headmaster actually marked. Unmarked students
    // stay unmarked — they must never be recorded as absent by accident.
    var records = rows.filter(function(r){ return !!state.attMarks[r.studentId]; }).map(function(r){
      return {studentId: r.studentId, status: state.attMarks[r.studentId]};
    });
    if (!records.length) { toast('Mark at least one student first.', true); return; }
    var btn = $('#attSave');
    btn.disabled = true; btn.textContent = 'Saving…';
    api('/attendance', {method:'POST', body:{date: state.attDate, records: records}}).then(function(){
      toast('Attendance saved for ' + prettyDate(state.attDate) + '.');
      loadAttendance();
    }).catch(function(err){
      toast(err.message || 'Could not save attendance.', true);
      btn.disabled = false; btn.textContent = 'Save attendance';
    });
  });
}

/* ---------- Init ---------- */
loadCatalog();
loadDashboard();
})();
