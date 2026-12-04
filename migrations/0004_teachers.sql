-- Winning Way College / SchoolOS — migration 0004
-- Adds teachers and their monthly salaries: one row per teacher (name,
-- phone, subjects they teach, monthly salary) and one row per salary
-- payment (month, amount, method, date paid). Teachers start EMPTY —
-- no teacher, salary or payment is seeded here: the headmaster adds
-- real teachers from SchoolOS (Teachers section).
-- Apply once to the live database, e.g. in the Cloudflare dashboard
-- (D1 → winning-way-college-db → Console) or:
--   wrangler d1 migrations apply winning-way-college-db
-- Until it is applied, the Teachers section shows "not set up yet" —
-- nothing breaks.
-- No password or secret appears anywhere in this file.

CREATE TABLE IF NOT EXISTS teachers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  subjects TEXT NOT NULL DEFAULT '[]',
  monthly_salary REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_teachers_name ON teachers(name);

CREATE TABLE IF NOT EXISTS teacher_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  teacher_id INTEGER NOT NULL REFERENCES teachers(id),
  month TEXT NOT NULL,
  amount REAL NOT NULL,
  method TEXT NOT NULL DEFAULT 'Cash' CHECK (method IN ('Cash', 'MoMo', 'Bank transfer')),
  date_paid TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_teacher_payments_teacher ON teacher_payments(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_payments_month ON teacher_payments(month);
