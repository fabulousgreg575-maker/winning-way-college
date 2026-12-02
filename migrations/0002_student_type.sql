-- Winning Way College / SchoolOS — migration 0002
-- Adds the student type to students: Pre-SHS, SHS 1, SHS 2 & 3, Remedial.
-- Existing students keep an empty type, shown as "—" / "Type not set yet"
-- until the headmaster sets one from the student profile.
-- Apply once to the live database, e.g. in the Cloudflare dashboard
-- (D1 → winning-way-college-db → Console) or:
--   wrangler d1 migrations apply winning-way-college-db
-- No password or secret appears anywhere in this file.

ALTER TABLE students ADD COLUMN student_type TEXT NOT NULL DEFAULT '' CHECK (student_type IN ('', 'pre-shs', 'shs1', 'shs2-3', 'remedial'));
CREATE INDEX IF NOT EXISTS idx_students_type ON students(student_type);
