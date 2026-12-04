// Winning Way College — SchoolOS API (Cloudflare Pages Functions + D1).
// One catch-all route: functions/api/[[route]].js handles every /api/* call.
// The admin password is NEVER in this file. It is read only from
// env.ADMIN_PASSWORD, and the session cookie is signed with env.SESSION_SECRET.

const COOKIE_NAME = 'wwc_session';
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours inside the token
const DEFAULT_CLASSES = [
  'SHS Vacation Classes',
  'JHS Classes',
  'SHS Remedial Classes',
  'JHS Remedial Classes',
];
const DEFAULT_SUBJECTS = [
  'English Language',
  'Mathematics',
  'Integrated Science',
  'Social Studies',
  'Physics',
  'Chemistry',
  'Biology',
  'Elective Mathematics',
  'Economics',
  'Geography',
  'Government',
  'Literature in English',
  'French',
  'ICT',
  'Business Management',
  'Financial Accounting',
  'Christian Religious Studies',
];
const PAYMENT_METHODS = ['Cash', 'MoMo', 'Bank transfer'];
const STUDENT_TYPES = ['pre-shs', 'shs1', 'shs2-3', 'remedial'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_ORDER = { Monday: 0, Tuesday: 1, Wednesday: 2, Thursday: 3, Friday: 4, Saturday: 5 };
const STUDENT_TYPE_LABELS = {
  'pre-shs': 'Pre-SHS',
  'shs1': 'SHS 1',
  'shs2-3': 'SHS 2 & 3',
  remedial: 'Remedial',
};
const EXPENSE_CATEGORIES = ['Salaries', 'Utilities', 'Rent', 'Materials', 'Maintenance', 'Other'];
const ATTENDANCE_STATUSES = ['present', 'absent', 'late'];

// ---------- small helpers ----------
function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extraHeaders },
  });
}
function err(status, message) {
  return json({ error: message }, status);
}
function normPassword(value) {
  return String(value || '').trim().toLowerCase();
}
function constantTimeEqual(a, b) {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  if (ea.length !== eb.length) return false;
  let diff = 0;
  for (let i = 0; i < ea.length; i++) diff |= ea[i] ^ eb[i];
  return diff === 0;
}
function b64url(bytes) {
  let s = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function randomHex(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return [...a].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function hmacHex(secret, data) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return [...new Uint8Array(sig)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function makeSessionToken(env) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const data = `${exp}.${randomHex(16)}`;
  const sig = await hmacHex(env.SESSION_SECRET, data);
  return `${data}.${sig}`;
}
async function verifySessionToken(env, token) {
  if (!token || !env.SESSION_SECRET) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return false;
  const expected = await hmacHex(env.SESSION_SECRET, `${expStr}.${nonce}`);
  return constantTimeEqual(sig, expected);
}
function getCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}
function sessionCookieHeader(request, token, maxAgeSeconds = null) {
  const secure = new URL(request.url).protocol === 'https:';
  let c = `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax`;
  if (secure) c += '; Secure';
  if (maxAgeSeconds === 0) c += '; Max-Age=0';
  return c;
}
async function isAuthed(request, env) {
  return verifySessionToken(env, getCookie(request, COOKIE_NAME));
}
async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? body : null;
  } catch {
    return null;
  }
}
function monthNow() {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
function isMonth(s) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(s || ''));
}
function isDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
function monthLabel(ym) {
  const [, m] = ym.split('-').map(Number);
  return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];
}
function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}
// What is still owed for a month. One pesewa of slack: 199.99 against a
// 200 fee is a full payment, not a rounding argument. Amounts are rounded
// to pesewas first, so 199.995 never sneaks in as "still owed".
function remainingDue(fee, paid) {
  const rem = round2((Number(fee) || 0) - (Number(paid) || 0));
  return rem <= 0.01 ? 0 : rem;
}
// The one rule for every status pill in the app — list, cards, profile,
// grid, dashboard. Paid means the month's fee is covered (or overpaid).
// No fee set yet: money in counts as paid, nothing in means "no fee".
function paymentStatusFor(fee, paid) {
  fee = round2(fee);
  paid = round2(paid);
  if (fee <= 0) return paid > 0 ? 'paid' : 'none';
  if (remainingDue(fee, paid) === 0) return 'paid';
  if (paid > 0) return 'partial';
  return 'unpaid';
}
function parseSubjects(raw) {
  try {
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
function studentRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    phone: row.phone || '',
    class: row.class,
    subjects: parseSubjects(row.subjects),
    admissionDate: row.admission_date,
    feePerMonth: Number(row.fee_per_month) || 0,
    status: row.status,
    studentType: row.student_type || '',
    createdAt: row.created_at,
  };
}

// The student_type column comes from migration 0002. Until that migration
// is run on the live D1 database, the column may not exist yet — so every
// read/write that touches it checks first and degrades gracefully (type is
// treated as "not set") instead of crashing the whole request.
let studentTypeColCache = { checkedAt: 0, exists: false };
async function hasStudentTypeColumn(env) {
  const now = Date.now();
  if (now - studentTypeColCache.checkedAt < 30000) return studentTypeColCache.exists;
  let exists = false;
  try {
    const row = await env.DB.prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'students'",
    ).first();
    exists = !!(row && row.sql && String(row.sql).includes('student_type'));
  } catch {
    exists = false;
  }
  studentTypeColCache = { checkedAt: now, exists };
  return exists;
}
function validStudentType(v) {
  return STUDENT_TYPES.includes(String(v || '')) ? String(v) : '';
}

// ---------- auth ----------
async function handleLogin(request, env) {
  const body = await readJson(request);
  if (!body || typeof body.password !== 'string') return err(400, 'Enter the password.');
  const configured = String(env.ADMIN_PASSWORD || '');
  if (!configured) return err(500, 'The admin password is not set up yet.');
  const ok = constantTimeEqual(normPassword(body.password), normPassword(configured));
  if (!ok) return json({ ok: false, error: 'Wrong password. Please try again.' }, 401);
  const token = await makeSessionToken(env);
  return json(
    { ok: true },
    200,
    { 'set-cookie': sessionCookieHeader(request, token) },
  );
}
async function handleLogout(request) {
  return json({ ok: true }, 200, { 'set-cookie': sessionCookieHeader(request, '', 0) });
}

// ---------- school + catalog ----------
async function getSchool(env) {
  const row = await env.DB.prepare('SELECT * FROM school WHERE id = 1').first();
  return {
    name: row?.name || 'Winning Way College',
    whatsapp: row?.whatsapp || '233244653758',
    phone: row?.phone || '233244653758',
    currency: row?.currency || 'GH₵',
  };
}
async function handleCatalog(env) {
  const classes = new Set(DEFAULT_CLASSES);
  const subjects = new Set(DEFAULT_SUBJECTS);
  const rows = await env.DB.prepare('SELECT DISTINCT class, subjects FROM students').all();
  for (const r of rows.results || []) {
    if (r.class) classes.add(r.class);
    for (const s of parseSubjects(r.subjects)) subjects.add(s);
  }
  return json({ classes: [...classes], subjects: [...subjects] });
}

// ---------- students ----------
async function paidByStudentForMonth(env, month) {
  const rows = await env.DB.prepare(
    'SELECT student_id, COALESCE(SUM(amount), 0) AS paid FROM payments WHERE month = ? GROUP BY student_id',
  )
    .bind(month)
    .all();
  const map = new Map();
  for (const r of rows.results || []) map.set(r.student_id, Number(r.paid) || 0);
  return map;
}
async function handleListStudents(request, env) {
  const url = new URL(request.url);
  const search = (url.searchParams.get('search') || '').trim();
  const klass = (url.searchParams.get('class') || '').trim();
  const status = (url.searchParams.get('status') || '').trim();
  const payment = (url.searchParams.get('payment') || 'all').trim();
  const sort = (url.searchParams.get('sort') || 'name').trim();
  const typeFilter = validStudentType((url.searchParams.get('type') || '').trim());
  const month = isMonth(url.searchParams.get('month')) ? url.searchParams.get('month') : monthNow();
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
  const perPage = Math.min(100, Math.max(1, Number(url.searchParams.get('per_page')) || 25));

  let sql = 'SELECT * FROM students WHERE 1 = 1';
  const binds = [];
  if (search) {
    sql += ' AND (name LIKE ? OR id LIKE ? OR phone LIKE ?)';
    const q = `%${search}%`;
    binds.push(q, q, q);
  }
  if (klass) {
    sql += ' AND class = ?';
    binds.push(klass);
  }
  if (status === 'active' || status === 'inactive') {
    sql += ' AND status = ?';
    binds.push(status);
  }
  sql += ' ORDER BY name COLLATE NOCASE ASC';
  const rows = await env.DB.prepare(sql).bind(...binds).all();
  const paidMap = await paidByStudentForMonth(env, month);
  let list = (rows.results || []).map((r) => {
    const s = studentRow(r);
    const paid = paidMap.get(s.id) || 0;
    const balance = remainingDue(s.feePerMonth, paid);
    return { ...s, paymentStatus: paymentStatusFor(s.feePerMonth, paid), balance };
  });
  if (payment !== 'all') {
    list = list.filter((s) => s.paymentStatus === payment);
  }
  // Counts per student type, counted within the current filters (search /
  // class / status / payment) so the toggle pills always show real numbers.
  const typeCounts = { all: list.length, 'pre-shs': 0, 'shs1': 0, 'shs2-3': 0, remedial: 0, unset: 0 };
  for (const s of list) {
    if (STUDENT_TYPES.includes(s.studentType)) typeCounts[s.studentType]++;
    else typeCounts.unset++;
  }
  if (typeFilter) {
    list = list.filter((s) => s.studentType === typeFilter);
  }
  if (sort === 'newest') {
    list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  } else if (sort === 'balance') {
    list.sort((a, b) => b.balance - a.balance);
  } else {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = list.slice((safePage - 1) * perPage, safePage * perPage);
  return json({ students: pageRows, total, page: safePage, perPage, totalPages, typeCounts });
}
async function handleSearchStudents(request, env) {
  const q = (new URL(request.url).searchParams.get('q') || '').trim();
  if (!q) return json([]);
  const like = `%${q}%`;
  const rows = await env.DB.prepare(
    'SELECT * FROM students WHERE name LIKE ? OR id LIKE ? OR phone LIKE ? ORDER BY name COLLATE NOCASE ASC LIMIT 8',
  )
    .bind(like, like, like)
    .all();
  return json(
    (rows.results || []).map((r) => ({ id: r.id, name: r.name, phone: r.phone || '', class: r.class, studentType: r.student_type || '' })),
  );
}
async function handleCreateStudent(request, env) {
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const name = String(body.name || '').trim();
  const klass = String(body.class || '').trim();
  const phone = String(body.phone || '').trim();
  const admissionDate = String(body.admissionDate || '').trim();
  const fee = Number(body.feePerMonth);
  const subjects = Array.isArray(body.subjects) ? body.subjects.filter((x) => typeof x === 'string') : [];
  const studentType = validStudentType(body.studentType);
  if (!name) return err(400, 'Enter the student name.');
  if (!klass) return err(400, 'Choose a class.');
  if (!isDate(admissionDate)) return err(400, 'Enter a valid admission date.');
  if (!Number.isFinite(fee) || fee < 0) return err(400, 'Enter a valid fee per month.');
  const meta = await env.DB.prepare("SELECT value FROM meta WHERE key = 'next_student_seq'").first();
  const seq = Number(meta?.value) || 1;
  const id = `WWC-${String(seq).padStart(3, '0')}`;
  const hasTypeCol = await hasStudentTypeColumn(env);
  await env.DB.batch([
    env.DB.prepare(
      hasTypeCol
        ? 'INSERT INTO students (id, name, phone, class, subjects, admission_date, fee_per_month, status, student_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        : 'INSERT INTO students (id, name, phone, class, subjects, admission_date, fee_per_month, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(id, name, phone, klass, JSON.stringify(subjects), admissionDate, fee, 'active', ...(hasTypeCol ? [studentType] : [])),
    env.DB.prepare("UPDATE meta SET value = ? WHERE key = 'next_student_seq'").bind(String(seq + 1)),
  ]);
  const row = await env.DB.prepare('SELECT * FROM students WHERE id = ?').bind(id).first();
  return json({ student: studentRow(row) }, 201);
}
// ---------- bulk CSV import ----------
// One request imports many students at once, through the same rules as
// registering one student by hand: name and class required, type must be
// one of the four groups, admission date a real date, fee a number >= 0.
// Duplicates (same name + phone) are skipped unless the row was explicitly
// allowed through. Inserts run in small batches so a long list never
// blows the D1 batch limit, and the student-ID counter moves forward with
// each batch, so IDs stay sequential (WWC-001, WWC-002, …) exactly as
// if the students had been registered one by one. Every row is validated
// again here — the browser's preview check is a kindness, this is the rule.
function dupKey(name, phone) {
  return (
    String(name || '').trim().toLowerCase().replace(/\s+/g, ' ') +
    '|' +
    String(phone || '').replace(/\D/g, '')
  );
}
async function handleImportStudents(request, env) {
  const body = await readJson(request);
  if (!body || !Array.isArray(body.rows)) return err(400, 'Send the rows to import.');
  const rows = body.rows.slice(0, 500);
  if (!rows.length) return err(400, 'Nothing to import.');
  const hasTypeCol = await hasStudentTypeColumn(env);
  const existing = await env.DB.prepare('SELECT name, phone FROM students').all();
  const seen = new Set();
  for (const r of existing.results || []) seen.add(dupKey(r.name, r.phone));
  const meta = await env.DB.prepare("SELECT value FROM meta WHERE key = 'next_student_seq'").first();
  let seq = Number(meta?.value) || 1;
  const added = [];
  const skipped = [];
  const fileSeen = new Set();
  const CHUNK = 50;
  let chunk = [];
  let pending = [];
  async function flushChunk() {
    if (!chunk.length) return;
    chunk.push(
      env.DB.prepare("UPDATE meta SET value = ? WHERE key = 'next_student_seq'").bind(String(seq)),
    );
    await env.DB.batch(chunk);
    for (const p of pending) added.push(p);
    chunk = [];
    pending = [];
  }
  try {
    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i] && typeof rows[i] === 'object' ? rows[i] : {};
      const rowNo = Number(raw.row) || i + 1;
      const name = String(raw.name || '').trim();
      const klass = String(raw.class || '').trim();
      const phone = String(raw.phone || '').trim();
      const type = validStudentType(raw.studentType);
      const admissionDate = String(raw.admissionDate || '').trim();
      const fee = Number(raw.feePerMonth);
      const subjects = Array.isArray(raw.subjects)
        ? raw.subjects.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim())
        : [];
      if (!name) { skipped.push({ row: rowNo, name: '', reason: 'Name is missing.' }); continue; }
      if (!klass) { skipped.push({ row: rowNo, name, reason: 'Class is missing.' }); continue; }
      if (!type) { skipped.push({ row: rowNo, name, reason: 'Student type is missing or not recognised.' }); continue; }
      if (!isDate(admissionDate)) { skipped.push({ row: rowNo, name, reason: 'Admission date is not a valid date.' }); continue; }
      if (!Number.isFinite(fee) || fee < 0) { skipped.push({ row: rowNo, name, reason: 'Fee per month is not a valid amount.' }); continue; }
      const key = dupKey(name, phone);
      if (raw.allowDuplicate !== true && (seen.has(key) || fileSeen.has(key))) {
        skipped.push({ row: rowNo, name, reason: 'A student with the same name and phone already exists.' });
        continue;
      }
      const id = `WWC-${String(seq).padStart(3, '0')}`;
      seq++;
      chunk.push(
        env.DB.prepare(
          hasTypeCol
            ? 'INSERT INTO students (id, name, phone, class, subjects, admission_date, fee_per_month, status, student_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            : 'INSERT INTO students (id, name, phone, class, subjects, admission_date, fee_per_month, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        ).bind(id, name, phone, klass, JSON.stringify(subjects), admissionDate, fee, 'active', ...(hasTypeCol ? [type] : [])),
      );
      seen.add(key);
      fileSeen.add(key);
      pending.push({ id, name, class: klass, studentType: type });
      if (chunk.length >= CHUNK) await flushChunk();
    }
    await flushChunk();
  } catch (e) {
    return json({
      added,
      skipped,
      error: `Import stopped part-way (${e?.message || 'database error'}). The students listed as added are in; the rest were not imported.`,
    });
  }
  return json({ added, skipped });
}
// ---------- timetable ----------
// One row per class slot. The timetable starts EMPTY — the headmaster
// fills it in from SchoolOS. The public website reads it without a login,
// so GET /api/timetable is public; adding, editing and deleting need a
// session. Until migration 0003 is applied, the table does not exist:
// the public read then answers with an empty list (the website shows its
// empty state) and the admin calls answer with a plain "not set up yet"
// instead of crashing.
function isTime(s) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || ''));
}
function timetableRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    day: row.day,
    startTime: row.start_time,
    endTime: row.end_time,
    programme: row.programme,
    subject: row.subject,
    teacher: row.teacher || '',
    createdAt: row.created_at,
  };
}
function sortTimetable(rows) {
  return rows.sort((a, b) => {
    const d = (DAY_ORDER[a.day] ?? 99) - (DAY_ORDER[b.day] ?? 99);
    if (d !== 0) return d;
    return String(a.startTime).localeCompare(String(b.startTime));
  });
}
async function handleGetTimetable(env) {
  try {
    const res = await env.DB.prepare('SELECT * FROM timetable').all();
    return json({ entries: sortTimetable((res.results || []).map(timetableRow)), setup: true });
  } catch (e) {
    return json({ entries: [], setup: false });
  }
}
function validateTimetableBody(body) {
  const day = String(body.day || '').trim();
  const startTime = String(body.startTime || '').trim();
  const endTime = String(body.endTime || '').trim();
  const programme = String(body.programme || '').trim();
  const subject = String(body.subject || '').trim();
  const teacher = String(body.teacher || '').trim();
  if (!DAYS.includes(day)) return { error: 'Choose a day, Monday to Saturday.' };
  if (!isTime(startTime)) return { error: 'Enter a valid start time.' };
  if (!isTime(endTime)) return { error: 'Enter a valid end time.' };
  if (endTime <= startTime) return { error: 'The end time must be after the start time.' };
  if (!programme) return { error: 'Choose a programme.' };
  if (!subject) return { error: 'Enter the subject.' };
  return { day, startTime, endTime, programme, subject, teacher };
}
function timetableNotSetup() {
  return err(500, 'The timetable is not set up yet — the database update still needs to be run.');
}
async function handleCreateTimetable(request, env) {
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const v = validateTimetableBody(body);
  if (v.error) return err(400, v.error);
  try {
    const res = await env.DB.prepare(
      'INSERT INTO timetable (day, start_time, end_time, programme, subject, teacher) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind(v.day, v.startTime, v.endTime, v.programme, v.subject, v.teacher).run();
    const lastId = res.meta && res.meta.last_row_id != null ? res.meta.last_row_id : null;
    const row = lastId != null
      ? await env.DB.prepare('SELECT * FROM timetable WHERE id = ?').bind(lastId).first()
      : await env.DB.prepare('SELECT * FROM timetable ORDER BY id DESC LIMIT 1').first();
    return json({ entry: timetableRow(row) }, 201);
  } catch (e) {
    return timetableNotSetup();
  }
}
async function handleUpdateTimetable(request, env, id) {
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const v = validateTimetableBody(body);
  if (v.error) return err(400, v.error);
  try {
    const existing = await env.DB.prepare('SELECT * FROM timetable WHERE id = ?').bind(Number(id)).first();
    if (!existing) return err(404, 'That class is not on the timetable.');
    await env.DB.prepare(
      'UPDATE timetable SET day = ?, start_time = ?, end_time = ?, programme = ?, subject = ?, teacher = ? WHERE id = ?',
    ).bind(v.day, v.startTime, v.endTime, v.programme, v.subject, v.teacher, Number(id)).run();
    const row = await env.DB.prepare('SELECT * FROM timetable WHERE id = ?').bind(Number(id)).first();
    return json({ entry: timetableRow(row) });
  } catch (e) {
    return timetableNotSetup();
  }
}
async function handleDeleteTimetable(env, id) {
  try {
    const existing = await env.DB.prepare('SELECT * FROM timetable WHERE id = ?').bind(Number(id)).first();
    if (!existing) return err(404, 'That class is not on the timetable.');
    await env.DB.prepare('DELETE FROM timetable WHERE id = ?').bind(Number(id)).run();
    return json({ ok: true });
  } catch (e) {
    return timetableNotSetup();
  }
}
// ---------- timetable softcopy ----------
// A photo or PDF of the printed timetable, stored as base64 text in D1.
// Only ever one softcopy (id = 1): uploading a new one replaces the old.
// Photos are shrunk in the browser before sending (max 1200px, JPEG 80)
// and anything over 400 KB is refused here too, so the row stays small.
// GET is public (the website shows it); upload and delete need a session.
var TT_FILE_MAX_BYTES = 400 * 1024;
function timetableFileRow(row) {
  if (!row) return null;
  return { kind: row.kind, mime: row.mime, data: row.data, uploadedAt: row.uploaded_at };
}
async function handleGetTimetableFile(env) {
  try {
    const row = await env.DB.prepare('SELECT * FROM timetable_files WHERE id = 1').first();
    return json({ file: timetableFileRow(row), setup: true });
  } catch (e) {
    return json({ file: null, setup: false });
  }
}
function base64Bytes(b64) {
  var s = String(b64 || '').replace(/\s/g, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4 !== 0) return -1;
  var pad = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0;
  return Math.floor((s.length * 3) / 4) - pad;
}
async function handleUploadTimetableFile(request, env) {
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the file.');
  const kind = String(body.kind || '').trim();
  const mime = String(body.mime || '').trim();
  const data = String(body.data || '').replace(/\s/g, '');
  if (kind !== 'image' && kind !== 'pdf') return err(400, 'That file is not a photo or a PDF.');
  if (kind === 'image' && mime !== 'image/jpeg' && mime !== 'image/png') {
    return err(400, 'Photos must be JPG or PNG.');
  }
  if (kind === 'pdf' && mime !== 'application/pdf') return err(400, 'That file is not a PDF.');
  const bytes = base64Bytes(data);
  if (bytes < 0) return err(400, 'That file could not be read. Try uploading it again.');
  if (bytes > TT_FILE_MAX_BYTES) return err(400, 'That file is too big — it must be under 400 KB.');
  try {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM timetable_files'),
      env.DB.prepare('INSERT INTO timetable_files (id, kind, mime, data) VALUES (1, ?, ?, ?)').bind(kind, mime, data),
    ]);
    const row = await env.DB.prepare('SELECT * FROM timetable_files WHERE id = 1').first();
    return json({ file: timetableFileRow(row) }, 201);
  } catch (e) {
    return timetableNotSetup();
  }
}
async function handleDeleteTimetableFile(env) {
  try {
    await env.DB.prepare('DELETE FROM timetable_files').run();
    return json({ ok: true });
  } catch (e) {
    return timetableNotSetup();
  }
}
async function handleGetStudent(request, env, id, year) {
  const row = await env.DB.prepare('SELECT * FROM students WHERE id = ?').bind(id).first();
  if (!row) return err(404, 'Student not found.');
  const s = studentRow(row);
  // The profile header shows this month's payment pill, so the student
  // carries it — before this fix the field was never set and the header
  // always read "Unpaid" even after a full payment. The month comes from
  // the browser so it matches the month the teacher is looking at.
  const statusMonth = isMonth(new URL(request.url).searchParams.get('month'))
    ? new URL(request.url).searchParams.get('month')
    : monthNow();
  const paidThisMonthRow = await env.DB.prepare(
    'SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE student_id = ? AND month = ?',
  )
    .bind(id, statusMonth)
    .first();
  const paidThisMonth = Number(paidThisMonthRow?.paid) || 0;
  s.paymentStatus = paymentStatusFor(s.feePerMonth, paidThisMonth);
  s.paidThisMonth = round2(paidThisMonth);
  s.balanceThisMonth = remainingDue(s.feePerMonth, paidThisMonth);
  s.statusMonth = statusMonth;
  const y = /^\d{4}$/.test(String(year || '')) ? String(year) : String(new Date().getUTCFullYear());
  const payRows = await env.DB.prepare(
    'SELECT month, COALESCE(SUM(amount), 0) AS paid FROM payments WHERE student_id = ? AND substr(month, 1, 4) = ? GROUP BY month',
  )
    .bind(id, y)
    .all();
  const paidByMonth = new Map();
  for (const r of payRows.results || []) paidByMonth.set(r.month, Number(r.paid) || 0);
  const grid = [];
  for (let m = 1; m <= 12; m++) {
    const mm = `${y}-${String(m).padStart(2, '0')}`;
    const beforeAdmission = mm < s.admissionDate.slice(0, 7);
    const expected = beforeAdmission ? 0 : s.feePerMonth;
    const paid = paidByMonth.get(mm) || 0;
    grid.push({
      month: mm,
      label: monthLabel(mm),
      expected: round2(expected),
      paid: round2(paid),
      status: paymentStatusFor(expected, paid),
    });
  }
  const payments = await env.DB.prepare(
    'SELECT * FROM payments WHERE student_id = ? ORDER BY paid_date DESC, id DESC',
  )
    .bind(id)
    .all();
  const attendance = await env.DB.prepare(
    'SELECT date, status FROM attendance WHERE student_id = ? ORDER BY date DESC',
  )
    .bind(id)
    .all();
  const results = await env.DB.prepare(
    'SELECT * FROM results WHERE student_id = ? ORDER BY exam_date DESC, id DESC',
  )
    .bind(id)
    .all();
  const attRows = attendance.results || [];
  const present = attRows.filter((a) => a.status === 'present').length;
  const attendancePct = attRows.length ? Math.round((present / attRows.length) * 100) : null;
  // Outstanding across ALL months from admission to now (not just the
  // grid year): every month the student owes the fee, minus what was paid.
  const admYm = s.admissionDate.slice(0, 7);
  const nowYm = monthNow();
  let outstanding = 0;
  if (admYm <= nowYm) {
    const allPaid = await env.DB.prepare(
      'SELECT month, COALESCE(SUM(amount), 0) AS paid FROM payments WHERE student_id = ? AND month >= ? AND month <= ? GROUP BY month',
    )
      .bind(id, admYm, nowYm)
      .all();
    const paidMapAll = new Map(
      (allPaid.results || []).map((r) => [r.month, Number(r.paid) || 0]),
    );
    let [yy, mm] = admYm.split('-').map(Number);
    const [ny, nm] = nowYm.split('-').map(Number);
    while (yy < ny || (yy === ny && mm <= nm)) {
      const m = `${yy}-${String(mm).padStart(2, '0')}`;
      outstanding += remainingDue(s.feePerMonth, paidMapAll.get(m) || 0);
      mm++;
      if (mm > 12) {
        mm = 1;
        yy++;
      }
    }
  }
  return json({
    student: s,
    grid,
    payments: (payments.results || []).map((p) => ({
      id: p.id,
      month: p.month,
      amount: Number(p.amount),
      method: p.method,
      paidDate: p.paid_date,
      note: p.note || '',
    })),
    attendance: attRows.map((a) => ({ date: a.date, status: a.status })),
    attendancePct,
    results: (results.results || []).map((r) => ({
      id: r.id,
      subject: r.subject,
      examType: r.exam_type || '',
      examDate: r.exam_date,
      score: Number(r.score),
      maxScore: Number(r.max_score),
      comment: r.comment || '',
    })),
    outstanding: round2(outstanding),
  });
}
async function handleUpdateStudent(request, env, id) {
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const row = await env.DB.prepare('SELECT * FROM students WHERE id = ?').bind(id).first();
  if (!row) return err(404, 'Student not found.');
  const s = studentRow(row);
  const name = body.name !== undefined ? String(body.name || '').trim() : s.name;
  const klass = body.class !== undefined ? String(body.class || '').trim() : s.class;
  const phone = body.phone !== undefined ? String(body.phone || '').trim() : s.phone;
  const admissionDate = body.admissionDate !== undefined ? String(body.admissionDate || '').trim() : s.admissionDate;
  const fee = body.feePerMonth !== undefined ? Number(body.feePerMonth) : s.feePerMonth;
  const subjects = Array.isArray(body.subjects)
    ? body.subjects.filter((x) => typeof x === 'string')
    : s.subjects;
  const status = body.status === 'inactive' ? 'inactive' : body.status === 'active' ? 'active' : s.status;
  const studentType = body.studentType !== undefined ? validStudentType(body.studentType) : s.studentType;
  if (!name) return err(400, 'Enter the student name.');
  if (!klass) return err(400, 'Choose a class.');
  if (!isDate(admissionDate)) return err(400, 'Enter a valid admission date.');
  if (!Number.isFinite(fee) || fee < 0) return err(400, 'Enter a valid fee per month.');
  const hasTypeCol = await hasStudentTypeColumn(env);
  await env.DB.prepare(
    hasTypeCol
      ? 'UPDATE students SET name = ?, phone = ?, class = ?, subjects = ?, admission_date = ?, fee_per_month = ?, status = ?, student_type = ? WHERE id = ?'
      : 'UPDATE students SET name = ?, phone = ?, class = ?, subjects = ?, admission_date = ?, fee_per_month = ?, status = ? WHERE id = ?',
  )
    .bind(name, phone, klass, JSON.stringify(subjects), admissionDate, fee, status, ...(hasTypeCol ? [studentType, id] : [id]))
    .run();
  const updated = await env.DB.prepare('SELECT * FROM students WHERE id = ?').bind(id).first();
  return json({ student: studentRow(updated) });
}
async function handleDeleteStudent(env, id) {
  const row = await env.DB.prepare('SELECT id FROM students WHERE id = ?').bind(id).first();
  if (!row) return err(404, 'Student not found.');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM payments WHERE student_id = ?').bind(id),
    env.DB.prepare('DELETE FROM attendance WHERE student_id = ?').bind(id),
    env.DB.prepare('DELETE FROM results WHERE student_id = ?').bind(id),
    env.DB.prepare('DELETE FROM students WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
}

// ---------- dashboard ----------
async function handleDashboard(request, env) {
  const url = new URL(request.url);
  const month = isMonth(url.searchParams.get('month')) ? url.searchParams.get('month') : monthNow();
  const counts = await env.DB.prepare(
    "SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active, SUM(CASE WHEN status = 'inactive' THEN 1 ELSE 0 END) AS inactive FROM students",
  ).first();
  // Students by type — only when migration 0002 has been applied; until
  // then every student counts as "type not set yet".
  const byType = { preShs: 0, shs1: 0, shs2_3: 0, remedial: 0, unset: 0 };
  if (await hasStudentTypeColumn(env)) {
    const typeRows = await env.DB.prepare(
      'SELECT student_type, COUNT(*) AS n FROM students GROUP BY student_type',
    ).all();
    for (const r of typeRows.results || []) {
      const t = r.student_type || '';
      if (t === 'pre-shs') byType.preShs = Number(r.n);
      else if (t === 'shs1') byType.shs1 = Number(r.n);
      else if (t === 'shs2-3') byType.shs2_3 = Number(r.n);
      else if (t === 'remedial') byType.remedial = Number(r.n);
      else byType.unset += Number(r.n);
    }
  } else {
    byType.unset = Number(counts?.total) || 0;
  }
  const newRow = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM students WHERE substr(admission_date, 1, 7) = ?',
  )
    .bind(month)
    .first();
  const activeStudents = await env.DB.prepare(
    "SELECT id, name, phone, class, fee_per_month FROM students WHERE status = 'active'",
  ).all();
  const paidMap = await paidByStudentForMonth(env, month);
  let expected = 0;
  let collected = 0;
  const unpaid = [];
  for (const r of activeStudents.results || []) {
    const fee = Number(r.fee_per_month) || 0;
    const paid = paidMap.get(r.id) || 0;
    expected += fee;
    collected += paid;
    if (remainingDue(fee, paid) > 0) {
      unpaid.push({
        id: r.id,
        name: r.name,
        phone: r.phone || '',
        class: r.class,
        balance: remainingDue(fee, paid),
      });
    }
  }
  unpaid.sort((a, b) => b.balance - a.balance);
  const outstanding = round2(unpaid.reduce((sum, u) => sum + u.balance, 0));
  expected = round2(expected);
  collected = round2(collected);
  const expRow = await env.DB.prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE month = ?')
    .bind(month)
    .first();
  const expenses = round2(expRow?.total || 0);
  const attRows = await env.DB.prepare(
    "SELECT status, COUNT(*) AS n FROM attendance WHERE substr(date, 1, 7) = ? GROUP BY status",
  )
    .bind(month)
    .all();
  let present = 0;
  let absent = 0;
  let late = 0;
  for (const r of attRows.results || []) {
    if (r.status === 'present') present = Number(r.n);
    if (r.status === 'absent') absent = Number(r.n);
    if (r.status === 'late') late = Number(r.n);
  }
  const attTotal = present + absent + late;
  const academics = await env.DB.prepare(
    'SELECT subject, ROUND(AVG(score * 100.0 / NULLIF(max_score, 0)), 1) AS avg_pct, COUNT(*) AS n FROM results WHERE max_score > 0 GROUP BY subject ORDER BY n DESC LIMIT 8',
  ).all();
  const recentPayments = await env.DB.prepare(
    'SELECT p.id, p.student_id, p.amount, p.method, p.paid_date, p.month, s.name AS student_name FROM payments p LEFT JOIN students s ON s.id = p.student_id ORDER BY p.created_at DESC, p.id DESC LIMIT 8',
  ).all();
  const recentStudents = await env.DB.prepare(
    'SELECT id, name, class, created_at FROM students ORDER BY created_at DESC, id DESC LIMIT 5',
  ).all();
  const recentExpenses = await env.DB.prepare(
    'SELECT id, category, description, amount, expense_date FROM expenses ORDER BY created_at DESC, id DESC LIMIT 5',
  ).all();
  const recentActivity = [];
  for (const s of recentStudents.results || []) {
    recentActivity.push({ type: 'admission', text: `${s.name} joined ${s.class}.`, date: s.created_at });
  }
  for (const p of recentPayments.results || []) {
    recentActivity.push({
      type: 'payment',
      text: `${p.student_name || 'A student'} paid GH₵${Number(p.amount).toFixed(2)} (${p.method}).`,
      date: p.created_at || p.paid_date,
    });
  }
  for (const e of recentExpenses.results || []) {
    recentActivity.push({
      type: 'expense',
      text: `${e.category}: GH₵${Number(e.amount).toFixed(2)}${e.description ? ` — ${e.description}` : ''}.`,
      date: e.created_at || e.expense_date,
    });
  }
  recentActivity.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return json({
    month,
    students: {
      total: Number(counts?.total) || 0,
      active: Number(counts?.active) || 0,
      inactive: Number(counts?.inactive) || 0,
      newThisMonth: Number(newRow?.n) || 0,
      byType,
    },
    finance: {
      collected,
      expected,
      outstanding,
      expenses,
      netIncome: round2(collected - expenses),
      collectionPct: expected > 0 ? Math.round((collected / expected) * 100) : collected > 0 ? 100 : 0,
    },
    attendance: {
      pct: attTotal ? Math.round((present / attTotal) * 100) : null,
      present,
      absent,
      late,
      total: attTotal,
    },
    academics: (academics.results || []).map((a) => ({
      subject: a.subject,
      avgPct: Number(a.avg_pct),
      count: Number(a.n),
    })),
    recentActivity: recentActivity.slice(0, 10),
    unpaid: unpaid.slice(0, 20),
    recentPayments: (recentPayments.results || []).map((p) => ({
      id: p.id,
      studentId: p.student_id,
      studentName: p.student_name || '',
      amount: Number(p.amount),
      method: p.method,
      paidDate: p.paid_date,
      month: p.month,
    })),
  });
}

// ---------- payments + receipts ----------
async function handleRecordPayment(request, env) {
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const studentId = String(body.studentId || '').trim();
  const month = String(body.month || '').trim();
  const amount = Number(body.amount);
  const method = String(body.method || 'Cash').trim();
  const paidDate = String(body.paidDate || '').trim();
  const note = String(body.note || '').trim();
  if (!studentId) return err(400, 'Choose a student.');
  if (!isMonth(month)) return err(400, 'Choose a valid month.');
  if (!Number.isFinite(amount) || amount <= 0) return err(400, 'Enter an amount above 0.');
  if (!PAYMENT_METHODS.includes(method)) return err(400, 'Choose a payment method.');
  if (!isDate(paidDate)) return err(400, 'Enter a valid payment date.');
  const student = await env.DB.prepare('SELECT id FROM students WHERE id = ?').bind(studentId).first();
  if (!student) return err(404, 'Student not found.');
  const res = await env.DB.prepare(
    'INSERT INTO payments (student_id, month, amount, method, paid_date, note) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(studentId, month, amount, method, paidDate, note)
    .run();
  const payment = await env.DB.prepare('SELECT * FROM payments WHERE id = ?')
    .bind(res.meta.last_row_id)
    .first();
  return json(
    {
      payment: {
        id: payment.id,
        studentId: payment.student_id,
        month: payment.month,
        amount: Number(payment.amount),
        method: payment.method,
        paidDate: payment.paid_date,
        note: payment.note || '',
      },
    },
    201,
  );
}
// One tap, no typing: record the full monthly fee as paid for a month.
// The server works out the remaining balance itself, so the teacher never
// has to type 200 — and it can never double-charge: if the month is
// already fully paid it just says so and records nothing.
async function handleMarkPaid(request, env) {
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const studentId = String(body.studentId || '').trim();
  const month = String(body.month || '').trim();
  const method = String(body.method || '').trim();
  if (!studentId) return err(400, 'Choose a student.');
  if (!isMonth(month)) return err(400, 'Choose a valid month.');
  const student = await env.DB.prepare(
    'SELECT id, name, fee_per_month FROM students WHERE id = ?',
  )
    .bind(studentId)
    .first();
  if (!student) return err(404, 'Student not found.');
  const fee = Number(student.fee_per_month) || 0;
  if (fee <= 0) return err(400, 'Set the monthly fee for this student first.');
  const paidRow = await env.DB.prepare(
    'SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE student_id = ? AND month = ?',
  )
    .bind(studentId, month)
    .first();
  const paid = Number(paidRow?.paid) || 0;
  const remaining = remainingDue(fee, paid);
  if (remaining === 0) {
    return json({ alreadyPaid: true, status: 'paid', fee: round2(fee), paid: round2(paid), remaining: 0, month });
  }
  // Method: the one the teacher picked, else the student's last-used
  // method, else Cash — so the tap stays one tap.
  let useMethod = PAYMENT_METHODS.includes(method) ? method : '';
  if (!useMethod) {
    const last = await env.DB.prepare(
      'SELECT method FROM payments WHERE student_id = ? ORDER BY paid_date DESC, id DESC LIMIT 1',
    )
      .bind(studentId)
      .first();
    useMethod = last && PAYMENT_METHODS.includes(last.method) ? last.method : 'Cash';
  }
  const today = new Date().toISOString().slice(0, 10);
  const res = await env.DB.prepare(
    'INSERT INTO payments (student_id, month, amount, method, paid_date, note) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(studentId, month, remaining, useMethod, today, 'Full payment')
    .run();
  const payment = await env.DB.prepare('SELECT * FROM payments WHERE id = ?')
    .bind(res.meta.last_row_id)
    .first();
  return json(
    {
      alreadyPaid: false,
      status: 'paid',
      fee: round2(fee),
      paid: round2(paid + remaining),
      remaining: 0,
      month,
      payment: {
        id: payment.id,
        studentId: payment.student_id,
        month: payment.month,
        amount: Number(payment.amount),
        method: payment.method,
        paidDate: payment.paid_date,
        note: payment.note || '',
      },
    },
    201,
  );
}
async function handleDeletePayment(env, id) {
  const row = await env.DB.prepare('SELECT id FROM payments WHERE id = ?').bind(Number(id)).first();
  if (!row) return err(404, 'Payment not found.');
  await env.DB.prepare('DELETE FROM payments WHERE id = ?').bind(Number(id)).run();
  return json({ ok: true });
}
async function handleListPayments(request, env) {
  const month = new URL(request.url).searchParams.get('month') || '';
  let sql =
    'SELECT p.*, s.name AS student_name FROM payments p LEFT JOIN students s ON s.id = p.student_id';
  const binds = [];
  if (isMonth(month)) {
    sql += ' WHERE p.month = ?';
    binds.push(month);
  }
  sql += ' ORDER BY p.paid_date DESC, p.id DESC LIMIT 200';
  const rows = await env.DB.prepare(sql).bind(...binds).all();
  const list = (rows.results || []).map((p) => ({
    id: p.id,
    studentId: p.student_id,
    studentName: p.student_name || '',
    month: p.month,
    amount: Number(p.amount),
    method: p.method,
    paidDate: p.paid_date,
    note: p.note || '',
  }));
  return json({ payments: list, total: round2(list.reduce((s, p) => s + p.amount, 0)) });
}
async function handleReceipt(env, id) {
  const payment = await env.DB.prepare(
    'SELECT p.*, s.name AS student_name, s.id AS student_code, s.class AS student_class FROM payments p LEFT JOIN students s ON s.id = p.student_id WHERE p.id = ?',
  )
    .bind(Number(id))
    .first();
  if (!payment) return err(404, 'Payment not found.');
  const school = await getSchool(env);
  const receiptNo = `WWC-R-${String(payment.id).padStart(6, '0')}`;
  const lines = [
    school.name,
    'Vacation & Remedial Classes — Aflao',
    '----------------------------------------',
    `Receipt No: ${receiptNo}`,
    `Date: ${payment.paid_date}`,
    '',
    `Received from: ${payment.student_name || ''} (${payment.student_code || ''})`,
    `Class: ${payment.student_class || ''}`,
    `For the month of: ${payment.month}`,
    `Amount: ${school.currency}${Number(payment.amount).toFixed(2)}`,
    `Method: ${payment.method}`,
  ];
  if (payment.note) lines.push(`Note: ${payment.note}`);
  lines.push('', 'Thank you.', '', `${school.name} — ${school.phone}`);
  const text = lines.join('\n');
  return new Response(text, {
    status: 200,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'content-disposition': `attachment; filename="receipt-${receiptNo}.txt"`,
    },
  });
}

// ---------- teachers + salary payments ----------
// Teachers and their monthly salaries. Same shape as student fees:
// one monthly salary per teacher, partial payments allowed, and the
// same status rule (paymentStatusFor) — Paid / Partial / Unpaid, or
// "No salary" when no monthly salary is set.
function teacherRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    phone: row.phone || '',
    subjects: parseSubjects(row.subjects),
    monthlySalary: Number(row.monthly_salary) || 0,
    createdAt: row.created_at,
  };
}

// The teachers tables come from migration 0004. Until that migration is
// run, the tables may not exist — reads degrade to "not set up yet"
// (like the timetable) instead of crashing, and writes say so plainly.
let teachersTablesCache = { checkedAt: 0, exists: false };
async function hasTeachersTables(env) {
  const now = Date.now();
  if (now - teachersTablesCache.checkedAt < 30000) return teachersTablesCache.exists;
  let exists = false;
  try {
    const row = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'teachers'",
    ).first();
    exists = !!row;
  } catch {
    exists = false;
  }
  teachersTablesCache = { checkedAt: now, exists };
  return exists;
}
function teachersNotSetup() {
  return err(500, 'Teachers are not set up yet — the database update still needs to be run.');
}
function teacherTotalsZero() {
  return { totalDue: 0, totalPaid: 0, totalOwed: 0 };
}
function teacherCountsZero() {
  return { paid: 0, partial: 0, unpaid: 0, noSalary: 0 };
}

async function handleListTeachers(request, env) {
  if (!(await hasTeachersTables(env))) {
    return json({ setup: false, teachers: [], totals: teacherTotalsZero(), counts: teacherCountsZero() });
  }
  const url = new URL(request.url);
  const month = isMonth(url.searchParams.get('month')) ? url.searchParams.get('month') : monthNow();
  const rows = await env.DB.prepare('SELECT * FROM teachers ORDER BY name COLLATE NOCASE').all();
  const paidRows = await env.DB.prepare(
    'SELECT teacher_id, COALESCE(SUM(amount), 0) AS paid FROM teacher_payments WHERE month = ? GROUP BY teacher_id',
  )
    .bind(month)
    .all();
  const paidMap = new Map((paidRows.results || []).map((r) => [r.teacher_id, Number(r.paid) || 0]));
  const teachers = [];
  let totalDue = 0;
  let totalPaid = 0;
  let totalOwed = 0;
  const counts = teacherCountsZero();
  for (const r of rows.results || []) {
    const t = teacherRow(r);
    const paid = round2(paidMap.get(t.id) || 0);
    const owed = remainingDue(t.monthlySalary, paid);
    const status = paymentStatusFor(t.monthlySalary, paid);
    totalDue += t.monthlySalary;
    totalPaid += paid;
    totalOwed += owed;
    if (status === 'paid') counts.paid++;
    else if (status === 'partial') counts.partial++;
    else if (status === 'none') counts.noSalary++;
    else counts.unpaid++;
    teachers.push({ ...t, month, paid, owed, status });
  }
  return json({
    setup: true,
    month,
    teachers,
    totals: { totalDue: round2(totalDue), totalPaid: round2(totalPaid), totalOwed: round2(totalOwed) },
    counts,
  });
}

async function handleCreateTeacher(request, env) {
  if (!(await hasTeachersTables(env))) return teachersNotSetup();
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const name = String(body.name || '').trim();
  const phone = String(body.phone || '').trim();
  const salary = Number(body.monthlySalary);
  const subjects = Array.isArray(body.subjects)
    ? body.subjects.filter((x) => typeof x === 'string')
    : [];
  if (!name) return err(400, 'Enter the teacher name.');
  if (!Number.isFinite(salary) || salary < 0) return err(400, 'Enter a valid monthly salary.');
  const res = await env.DB.prepare(
    'INSERT INTO teachers (name, phone, subjects, monthly_salary) VALUES (?, ?, ?, ?)',
  )
    .bind(name, phone, JSON.stringify(subjects), salary)
    .run();
  const row = await env.DB.prepare('SELECT * FROM teachers WHERE id = ?')
    .bind(res.meta.last_row_id)
    .first();
  return json({ teacher: teacherRow(row) }, 201);
}

async function handleUpdateTeacher(request, env, id) {
  if (!(await hasTeachersTables(env))) return teachersNotSetup();
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const row = await env.DB.prepare('SELECT * FROM teachers WHERE id = ?').bind(Number(id)).first();
  if (!row) return err(404, 'Teacher not found.');
  const t = teacherRow(row);
  const name = body.name !== undefined ? String(body.name || '').trim() : t.name;
  const phone = body.phone !== undefined ? String(body.phone || '').trim() : t.phone;
  const salary = body.monthlySalary !== undefined ? Number(body.monthlySalary) : t.monthlySalary;
  const subjects = Array.isArray(body.subjects)
    ? body.subjects.filter((x) => typeof x === 'string')
    : t.subjects;
  if (!name) return err(400, 'Enter the teacher name.');
  if (!Number.isFinite(salary) || salary < 0) return err(400, 'Enter a valid monthly salary.');
  await env.DB.prepare(
    'UPDATE teachers SET name = ?, phone = ?, subjects = ?, monthly_salary = ? WHERE id = ?',
  )
    .bind(name, phone, JSON.stringify(subjects), salary, Number(id))
    .run();
  const updated = await env.DB.prepare('SELECT * FROM teachers WHERE id = ?').bind(Number(id)).first();
  return json({ teacher: teacherRow(updated) });
}

async function handleDeleteTeacher(env, id) {
  if (!(await hasTeachersTables(env))) return teachersNotSetup();
  const row = await env.DB.prepare('SELECT id FROM teachers WHERE id = ?').bind(Number(id)).first();
  if (!row) return err(404, 'Teacher not found.');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM teacher_payments WHERE teacher_id = ?').bind(Number(id)),
    env.DB.prepare('DELETE FROM teachers WHERE id = ?').bind(Number(id)),
  ]);
  return json({ ok: true });
}

async function handleListTeacherPayments(request, env) {
  if (!(await hasTeachersTables(env))) return json({ payments: [], total: 0 });
  const url = new URL(request.url);
  const teacherId = url.searchParams.get('teacher_id') || '';
  const month = url.searchParams.get('month') || '';
  let sql =
    'SELECT p.*, t.name AS teacher_name FROM teacher_payments p LEFT JOIN teachers t ON t.id = p.teacher_id';
  const conds = [];
  const binds = [];
  if (teacherId) {
    conds.push('p.teacher_id = ?');
    binds.push(Number(teacherId));
  }
  if (isMonth(month)) {
    conds.push('p.month = ?');
    binds.push(month);
  }
  if (conds.length) sql += ' WHERE ' + conds.join(' AND ');
  sql += ' ORDER BY p.date_paid DESC, p.id DESC LIMIT 200';
  const rows = await env.DB.prepare(sql).bind(...binds).all();
  const list = (rows.results || []).map((p) => ({
    id: p.id,
    teacherId: p.teacher_id,
    teacherName: p.teacher_name || '',
    month: p.month,
    amount: Number(p.amount),
    method: p.method,
    datePaid: p.date_paid,
    note: p.note || '',
  }));
  return json({ payments: list, total: round2(list.reduce((s, p) => s + p.amount, 0)) });
}

async function handleRecordTeacherPayment(request, env) {
  if (!(await hasTeachersTables(env))) return teachersNotSetup();
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const teacherId = Number(body.teacherId);
  const month = String(body.month || '').trim();
  const amount = Number(body.amount);
  const method = String(body.method || 'Cash').trim();
  const datePaid = String(body.datePaid || '').trim();
  const note = String(body.note || '').trim();
  if (!Number.isFinite(teacherId) || teacherId <= 0) return err(400, 'Choose a teacher.');
  if (!isMonth(month)) return err(400, 'Choose a valid month.');
  if (!Number.isFinite(amount) || amount <= 0) return err(400, 'Enter an amount above 0.');
  if (!PAYMENT_METHODS.includes(method)) return err(400, 'Choose a payment method.');
  if (!isDate(datePaid)) return err(400, 'Enter a valid payment date.');
  const teacher = await env.DB.prepare('SELECT id FROM teachers WHERE id = ?').bind(teacherId).first();
  if (!teacher) return err(404, 'Teacher not found.');
  const res = await env.DB.prepare(
    'INSERT INTO teacher_payments (teacher_id, month, amount, method, date_paid, note) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(teacherId, month, amount, method, datePaid, note)
    .run();
  const payment = await env.DB.prepare('SELECT * FROM teacher_payments WHERE id = ?')
    .bind(res.meta.last_row_id)
    .first();
  return json(
    {
      payment: {
        id: payment.id,
        teacherId: payment.teacher_id,
        month: payment.month,
        amount: Number(payment.amount),
        method: payment.method,
        datePaid: payment.date_paid,
        note: payment.note || '',
      },
    },
    201,
  );
}
// One tap, no typing: record a whole month's salary as paid for a
// teacher. The server works out the remaining balance itself, so it
// can never double-pay: if the month is already fully paid it just
// says so and records nothing.
async function handleMarkTeacherPaid(request, env) {
  if (!(await hasTeachersTables(env))) return teachersNotSetup();
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const teacherId = Number(body.teacherId);
  const month = String(body.month || '').trim();
  const method = String(body.method || '').trim();
  if (!Number.isFinite(teacherId) || teacherId <= 0) return err(400, 'Choose a teacher.');
  if (!isMonth(month)) return err(400, 'Choose a valid month.');
  const teacher = await env.DB.prepare(
    'SELECT id, name, monthly_salary FROM teachers WHERE id = ?',
  )
    .bind(teacherId)
    .first();
  if (!teacher) return err(404, 'Teacher not found.');
  const salary = Number(teacher.monthly_salary) || 0;
  if (salary <= 0) return err(400, 'Set the monthly salary for this teacher first.');
  const paidRow = await env.DB.prepare(
    'SELECT COALESCE(SUM(amount), 0) AS paid FROM teacher_payments WHERE teacher_id = ? AND month = ?',
  )
    .bind(teacherId, month)
    .first();
  const paid = Number(paidRow?.paid) || 0;
  const remaining = remainingDue(salary, paid);
  if (remaining === 0) {
    return json({ alreadyPaid: true, status: 'paid', salary: round2(salary), paid: round2(paid), remaining: 0, month });
  }
  // Method: the one the teacher picked, else the teacher's last-used
  // method, else Cash — so the tap stays one tap.
  let useMethod = PAYMENT_METHODS.includes(method) ? method : '';
  if (!useMethod) {
    const last = await env.DB.prepare(
      'SELECT method FROM teacher_payments WHERE teacher_id = ? ORDER BY date_paid DESC, id DESC LIMIT 1',
    )
      .bind(teacherId)
      .first();
    useMethod = last && PAYMENT_METHODS.includes(last.method) ? last.method : 'Cash';
  }
  const today = new Date().toISOString().slice(0, 10);
  const res = await env.DB.prepare(
    'INSERT INTO teacher_payments (teacher_id, month, amount, method, date_paid, note) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(teacherId, month, remaining, useMethod, today, 'Full payment')
    .run();
  const payment = await env.DB.prepare('SELECT * FROM teacher_payments WHERE id = ?')
    .bind(res.meta.last_row_id)
    .first();
  return json(
    {
      alreadyPaid: false,
      status: 'paid',
      salary: round2(salary),
      paid: round2(paid + remaining),
      remaining: 0,
      month,
      payment: {
        id: payment.id,
        teacherId: payment.teacher_id,
        month: payment.month,
        amount: Number(payment.amount),
        method: payment.method,
        datePaid: payment.date_paid,
        note: payment.note || '',
      },
    },
    201,
  );
}

async function handleDeleteTeacherPayment(env, id) {
  if (!(await hasTeachersTables(env))) return teachersNotSetup();
  const row = await env.DB.prepare('SELECT id FROM teacher_payments WHERE id = ?').bind(Number(id)).first();
  if (!row) return err(404, 'Payment not found.');
  await env.DB.prepare('DELETE FROM teacher_payments WHERE id = ?').bind(Number(id)).run();
  return json({ ok: true });
}

// ---------- expenses ----------
async function handleListExpenses(request, env) {
  const month = new URL(request.url).searchParams.get('month') || '';
  let sql = 'SELECT * FROM expenses';
  const binds = [];
  if (isMonth(month)) {
    sql += ' WHERE month = ?';
    binds.push(month);
  }
  sql += ' ORDER BY expense_date DESC, id DESC LIMIT 200';
  const rows = await env.DB.prepare(sql).bind(...binds).all();
  const list = (rows.results || []).map((e) => ({
    id: e.id,
    category: e.category,
    description: e.description || '',
    amount: Number(e.amount),
    date: e.expense_date,
  }));
  return json({ expenses: list, total: round2(list.reduce((s, e) => s + e.amount, 0)) });
}
async function handleCreateExpense(request, env) {
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const category = String(body.category || '').trim();
  const description = String(body.description || '').trim();
  const amount = Number(body.amount);
  const date = String(body.date || '').trim();
  if (!EXPENSE_CATEGORIES.includes(category)) return err(400, 'Choose an expense category.');
  if (!Number.isFinite(amount) || amount <= 0) return err(400, 'Enter an amount above 0.');
  if (!isDate(date)) return err(400, 'Enter a valid date.');
  const res = await env.DB.prepare(
    'INSERT INTO expenses (category, description, amount, expense_date, month) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(category, description, amount, date, date.slice(0, 7))
    .run();
  const expense = await env.DB.prepare('SELECT * FROM expenses WHERE id = ?')
    .bind(res.meta.last_row_id)
    .first();
  return json(
    {
      expense: {
        id: expense.id,
        category: expense.category,
        description: expense.description || '',
        amount: Number(expense.amount),
        date: expense.expense_date,
      },
    },
    201,
  );
}
async function handleDeleteExpense(env, id) {
  const row = await env.DB.prepare('SELECT id FROM expenses WHERE id = ?').bind(Number(id)).first();
  if (!row) return err(404, 'Expense not found.');
  await env.DB.prepare('DELETE FROM expenses WHERE id = ?').bind(Number(id)).run();
  return json({ ok: true });
}

// ---------- attendance ----------
async function handleGetAttendance(request, env) {
  const date = new URL(request.url).searchParams.get('date') || '';
  if (!isDate(date)) return err(400, 'Choose a valid date.');
  const students = await env.DB.prepare(
    "SELECT id, name, class FROM students WHERE status = 'active' ORDER BY name COLLATE NOCASE ASC",
  ).all();
  const marks = await env.DB.prepare('SELECT student_id, status FROM attendance WHERE date = ?')
    .bind(date)
    .all();
  const markMap = new Map();
  for (const m of marks.results || []) markMap.set(m.student_id, m.status);
  return json({
    date,
    rows: (students.results || []).map((s) => ({
      studentId: s.id,
      name: s.name,
      class: s.class,
      status: markMap.get(s.id) || null,
    })),
  });
}
async function handleMarkAttendance(request, env) {
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const date = String(body.date || '').trim();
  const records = Array.isArray(body.records) ? body.records : [];
  if (!isDate(date)) return err(400, 'Choose a valid date.');
  const statements = [];
  for (const r of records) {
    const sid = String(r?.studentId || '').trim();
    const status = String(r?.status || '').trim();
    if (!sid || !ATTENDANCE_STATUSES.includes(status)) continue;
    statements.push(
      env.DB.prepare(
        'INSERT INTO attendance (student_id, date, status) VALUES (?, ?, ?) ON CONFLICT(student_id, date) DO UPDATE SET status = excluded.status',
      ).bind(sid, date, status),
    );
  }
  if (statements.length) await env.DB.batch(statements);
  return json({ ok: true, saved: statements.length });
}

// ---------- results ----------
async function handleCreateResult(request, env) {
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const studentId = String(body.studentId || '').trim();
  const subject = String(body.subject || '').trim();
  const examType = String(body.examType || '').trim();
  const examDate = String(body.examDate || '').trim();
  const score = Number(body.score);
  const maxScore = Number(body.maxScore ?? 100);
  const comment = String(body.comment || '').trim();
  if (!studentId) return err(400, 'Choose a student.');
  if (!subject) return err(400, 'Enter a subject.');
  if (!isDate(examDate)) return err(400, 'Enter a valid exam date.');
  if (!Number.isFinite(score) || score < 0) return err(400, 'Enter a valid score.');
  if (!Number.isFinite(maxScore) || maxScore <= 0) return err(400, 'Enter a valid maximum score.');
  if (score > maxScore) return err(400, 'The score cannot be higher than the maximum.');
  const student = await env.DB.prepare('SELECT id FROM students WHERE id = ?').bind(studentId).first();
  if (!student) return err(404, 'Student not found.');
  const res = await env.DB.prepare(
    'INSERT INTO results (student_id, subject, exam_type, exam_date, score, max_score, comment) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(studentId, subject, examType, examDate, score, maxScore, comment)
    .run();
  const result = await env.DB.prepare('SELECT * FROM results WHERE id = ?')
    .bind(res.meta.last_row_id)
    .first();
  return json(
    {
      result: {
        id: result.id,
        subject: result.subject,
        examType: result.exam_type || '',
        examDate: result.exam_date,
        score: Number(result.score),
        maxScore: Number(result.max_score),
        comment: result.comment || '',
      },
    },
    201,
  );
}
async function handleDeleteResult(env, id) {
  const row = await env.DB.prepare('SELECT id FROM results WHERE id = ?').bind(Number(id)).first();
  if (!row) return err(404, 'Result not found.');
  await env.DB.prepare('DELETE FROM results WHERE id = ?').bind(Number(id)).run();
  return json({ ok: true });
}

// ---------- admissions + school ----------
async function handleAdmissions(env) {
  const school = await getSchool(env);
  const recent = await env.DB.prepare(
    'SELECT * FROM students ORDER BY created_at DESC, id DESC LIMIT 10',
  ).all();
  const thisMonth = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM students WHERE substr(admission_date, 1, 7) = ?',
  )
    .bind(monthNow())
    .first();
  const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM students').first();
  return json({
    recent: (recent.results || []).map((s) => ({
      id: s.id,
      name: s.name,
      phone: s.phone || '',
      class: s.class,
      studentType: s.student_type || '',
      admissionDate: s.admission_date,
    })),
    thisMonth: Number(thisMonth?.n) || 0,
    total: Number(total?.n) || 0,
    whatsapp: school.whatsapp,
  });
}
async function handleUpdateSchool(request, env) {
  const body = await readJson(request);
  if (!body) return err(400, 'Could not read the details.');
  const current = await getSchool(env);
  const name = body.name !== undefined ? String(body.name || '').trim() : current.name;
  const whatsapp = body.whatsapp !== undefined ? String(body.whatsapp || '').trim() : current.whatsapp;
  const phone = body.phone !== undefined ? String(body.phone || '').trim() : current.phone;
  const currency = body.currency !== undefined ? String(body.currency || '').trim() : current.currency;
  if (!name) return err(400, 'Enter the school name.');
  await env.DB.prepare('UPDATE school SET name = ?, whatsapp = ?, phone = ?, currency = ? WHERE id = 1')
    .bind(name, whatsapp, phone, currency || 'GH₵')
    .run();
  return json(await getSchool(env));
}

// ---------- start fresh (full reset) ----------
// Wipes every record SchoolOS holds — students, payments, attendance,
// results and expenses — and restarts student IDs at WWC-001. The school
// settings stay as they are. The client only calls this after the teacher
// typed RESET in the confirmation box, and the body must carry that same
// word: the endpoint refuses to run without it. Children are deleted
// before parents, and the batch runs as one transaction.
async function handleResetAll(request, env) {
  const body = await readJson(request);
  if (!body || body.confirm !== 'RESET') {
    return err(400, 'Type RESET to confirm.');
  }
  const counts = await env.DB.prepare(
    'SELECT (SELECT COUNT(*) FROM students) AS students, (SELECT COUNT(*) FROM payments) AS payments, (SELECT COUNT(*) FROM attendance) AS attendance, (SELECT COUNT(*) FROM results) AS results, (SELECT COUNT(*) FROM expenses) AS expenses',
  ).first();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM payments'),
    env.DB.prepare('DELETE FROM attendance'),
    env.DB.prepare('DELETE FROM results'),
    env.DB.prepare('DELETE FROM expenses'),
    env.DB.prepare('DELETE FROM students'),
    env.DB.prepare("UPDATE meta SET value = '1' WHERE key = 'next_student_seq'"),
  ]);
  return json({
    ok: true,
    deleted: {
      students: Number(counts?.students) || 0,
      payments: Number(counts?.payments) || 0,
      attendance: Number(counts?.attendance) || 0,
      results: Number(counts?.results) || 0,
      expenses: Number(counts?.expenses) || 0,
    },
  });
}

// ---------- router ----------
export async function onRequest(context) {
  const { request, env, params } = context;
  const segments = Array.isArray(params.route) ? params.route : params.route ? [params.route] : [];
  const method = request.method.toUpperCase();

  if (!env.DB) return err(500, 'The database is not connected yet.');
  if (!env.SESSION_SECRET) return err(500, 'The session secret is not set up yet.');

  // Public auth endpoints (no session needed).
  if (segments[0] === 'auth' && segments[1] === 'login' && method === 'POST') {
    return handleLogin(request, env);
  }
  if (segments[0] === 'auth' && segments[1] === 'status' && method === 'GET') {
    return json({ authenticated: await isAuthed(request, env) });
  }
  if (segments[0] === 'auth' && segments[1] === 'logout' && method === 'POST') {
    return handleLogout(request);
  }

  // Public timetable (no session needed — the public website reads it).
  if (segments[0] === 'timetable' && segments.length === 1 && method === 'GET') {
    return handleGetTimetable(env);
  }
  if (segments[0] === 'timetable' && segments[1] === 'file' && segments.length === 2 && method === 'GET') {
    return handleGetTimetableFile(env);
  }

  // Everything else needs a valid session.
  if (!(await isAuthed(request, env))) return err(401, 'Sign in again.');

  try {
    // Dashboard / catalog / admissions / school
    if (segments[0] === 'dashboard' && method === 'GET') return handleDashboard(request, env);
    if (segments[0] === 'catalog' && method === 'GET') return handleCatalog(env);
    if (segments[0] === 'admissions' && method === 'GET') return handleAdmissions(env);
    if (segments[0] === 'school' && method === 'GET') return json(await getSchool(env));
    if (segments[0] === 'school' && method === 'PATCH') return handleUpdateSchool(request, env);
    if (segments[0] === 'reset-all' && method === 'POST') return handleResetAll(request, env);

    // Students
    if (segments[0] === 'students' && segments.length === 1 && method === 'GET') {
      return handleListStudents(request, env);
    }
    if (segments[0] === 'students' && segments.length === 1 && method === 'POST') {
      return handleCreateStudent(request, env);
    }
    if (segments[0] === 'students' && segments[1] === 'import' && method === 'POST') {
      return handleImportStudents(request, env);
    }
    if (segments[0] === 'students' && segments[1] === 'search' && method === 'GET') {
      return handleSearchStudents(request, env);
    }
    if (segments[0] === 'students' && segments[1] && method === 'GET') {
      return handleGetStudent(request, env, segments[1], new URL(request.url).searchParams.get('year'));
    }
    if (segments[0] === 'students' && segments[1] && method === 'PATCH') {
      return handleUpdateStudent(request, env, segments[1]);
    }
    if (segments[0] === 'students' && segments[1] && method === 'DELETE') {
      return handleDeleteStudent(env, segments[1]);
    }

    // Payments + receipts
    if (segments[0] === 'payments' && segments.length === 1 && method === 'GET') {
      return handleListPayments(request, env);
    }
    if (segments[0] === 'payments' && segments.length === 1 && method === 'POST') {
      return handleRecordPayment(request, env);
    }
    if (segments[0] === 'payments' && segments[1] === 'mark-paid' && method === 'POST') {
      return handleMarkPaid(request, env);
    }
    if (segments[0] === 'payments' && segments[1] && method === 'DELETE') {
      return handleDeletePayment(env, segments[1]);
    }
    if (segments[0] === 'receipt' && segments[1] && method === 'GET') {
      return handleReceipt(env, segments[1]);
    }

    // Teachers + salary payments
    if (segments[0] === 'teachers' && segments.length === 1 && method === 'GET') {
      return handleListTeachers(request, env);
    }
    if (segments[0] === 'teachers' && segments.length === 1 && method === 'POST') {
      return handleCreateTeacher(request, env);
    }
    if (segments[0] === 'teachers' && segments[1] && method === 'PATCH') {
      return handleUpdateTeacher(request, env, segments[1]);
    }
    if (segments[0] === 'teachers' && segments[1] && method === 'DELETE') {
      return handleDeleteTeacher(env, segments[1]);
    }
    if (segments[0] === 'teacher-payments' && segments.length === 1 && method === 'GET') {
      return handleListTeacherPayments(request, env);
    }
    if (segments[0] === 'teacher-payments' && segments.length === 1 && method === 'POST') {
      return handleRecordTeacherPayment(request, env);
    }
    if (segments[0] === 'teacher-payments' && segments[1] === 'mark-paid' && method === 'POST') {
      return handleMarkTeacherPaid(request, env);
    }
    if (segments[0] === 'teacher-payments' && segments[1] && method === 'DELETE') {
      return handleDeleteTeacherPayment(env, segments[1]);
    }

    // Expenses
    if (segments[0] === 'expenses' && segments.length === 1 && method === 'GET') {
      return handleListExpenses(request, env);
    }
    if (segments[0] === 'expenses' && segments.length === 1 && method === 'POST') {
      return handleCreateExpense(request, env);
    }
    if (segments[0] === 'expenses' && segments[1] && method === 'DELETE') {
      return handleDeleteExpense(env, segments[1]);
    }

    // Attendance
    if (segments[0] === 'attendance' && method === 'GET') return handleGetAttendance(request, env);
    if (segments[0] === 'attendance' && method === 'POST') return handleMarkAttendance(request, env);

    // Timetable (admin: add / edit / delete; the public read is above)
    if (segments[0] === 'timetable' && segments.length === 1 && method === 'POST') {
      return handleCreateTimetable(request, env);
    }
    if (segments[0] === 'timetable' && segments[1] === 'file' && method === 'POST') {
      return handleUploadTimetableFile(request, env);
    }
    if (segments[0] === 'timetable' && segments[1] === 'file' && method === 'DELETE') {
      return handleDeleteTimetableFile(env);
    }
    if (segments[0] === 'timetable' && segments[1] && method === 'PATCH') {
      return handleUpdateTimetable(request, env, segments[1]);
    }
    if (segments[0] === 'timetable' && segments[1] && method === 'DELETE') {
      return handleDeleteTimetable(env, segments[1]);
    }

    // Results
    if (segments[0] === 'results' && method === 'POST') return handleCreateResult(request, env);
    if (segments[0] === 'results' && segments[1] && method === 'DELETE') {
      return handleDeleteResult(env, segments[1]);
    }

    return err(404, 'Not found.');
  } catch (e) {
    return err(500, `Something went wrong: ${e?.message || 'unknown error'}`);
  }
}
