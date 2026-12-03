-- Winning Way College / SchoolOS — migration 0003
-- Adds the timetable: one row per class slot (day, time, programme, subject, teacher).
-- The timetable starts EMPTY — the headmaster fills it in from SchoolOS
-- (Timetable section). Nothing here invents days, subjects or teachers:
-- the only known fact is that classes run 4:00 PM – 7:00 PM.
-- Apply once to the live database, e.g. in the Cloudflare dashboard
-- (D1 → winning-way-college-db → Console) or:
--   wrangler d1 migrations apply winning-way-college-db
-- Until it is applied, the public timetable shows its empty state and
-- SchoolOS shows "The timetable isn't set up yet" — nothing breaks.
-- No password or secret appears anywhere in this file.

CREATE TABLE IF NOT EXISTS timetable (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL CHECK (day IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  programme TEXT NOT NULL,
  subject TEXT NOT NULL,
  teacher TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_timetable_day_time ON timetable(day, start_time);

-- One softcopy of the timetable at a time (a photo or a PDF of the printed
-- timetable), stored as base64 text. Only ever one row (id = 1): uploading
-- a new softcopy replaces the old one. Files are shrunk in the browser
-- before sending (photos to max 1200px, JPEG quality 80) and must be under
-- 400 KB — anything bigger is refused, so the row stays small.
CREATE TABLE IF NOT EXISTS timetable_files (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  kind TEXT NOT NULL CHECK (kind IN ('image', 'pdf')),
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  uploaded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
