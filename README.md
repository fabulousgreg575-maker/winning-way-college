# Winning Way College — Website + SchoolOS (one site)

One public Cloudflare site for Winning Way College, Aflao, Ghana: the school
website in front, and SchoolOS — the school management system — behind the
Admin button.

- Public site: vacation & remedial classes, 4:00 PM – 7:00 PM, Aflao RC Basic
  School (Ghana School), diagonally opposite Ketu South Municipal Hospital,
  Aflao. Enrolment by WhatsApp (0205226074) or phone (Sr. Herman 0244653758).
  No fees are listed anywhere on the public site — ask on WhatsApp.
- SchoolOS: Dashboard, Students, Admissions only. Student records, fee
  payments, expenses, attendance and results — all saved in a Cloudflare D1
  database. The database starts EMPTY; the headmaster registers real students.
- Admin gate: click **Admin** at the bottom of the website, type the admin
  password, and go straight to the SchoolOS dashboard. The password is checked
  on the server (Pages Function), any capitalisation works, leading/trailing
  spaces are ignored. There is no login inside SchoolOS — the password gate is
  the only gate.

## How it is built

| Piece | Where |
|---|---|
| Storefront | `index.html` (+ `assets/hero.jpg`, `assets/programme-*.jpg`) |
| Admin gate page | `admin.html` |
| SchoolOS app | `os.html` + `assets/os.css` + `assets/os.js` |
| API (auth + students + payments + expenses + attendance + results) | `functions/api/[[route]].js` |
| Database schema | `migrations/0001_init.sql` |
| Cloudflare config | `wrangler.toml` |

Stack: Cloudflare Pages (static files) + Pages Functions (server) + D1
(SQLite database). Free tier covers this easily. No build step, no framework,
no npm dependencies in the repo.

## Security

- The admin password is NEVER in this repo — not in code, not in SQL, not in
  docs, not in comments. The server reads it only from the `ADMIN_PASSWORD`
  environment variable. The session cookie is signed (HMAC-SHA256) with the
  `SESSION_SECRET` environment variable.
- `.dev.vars` (local secrets) is git-ignored. Never commit it.
- Every `/api/*` route except login/status requires the signed session cookie.
- Receipts download as text files; there is no `window.print()` anywhere.

## API routes (all under `/api`, JSON unless stated)

- `POST /api/auth/login` `{password}` → sets the signed session cookie
- `GET /api/auth/status` → `{authenticated}`
- `POST /api/auth/logout` → clears the cookie
- `GET /api/dashboard?month=YYYY-MM` — stats, finance, attendance, academics, recent activity, unpaid students, recent payments
- `GET /api/catalog` — classes + subjects
- `GET /api/students?...` — search / class / status / payment filters, sort, pagination
- `GET /api/students/search?q=`
- `POST /api/students` — auto ID `WWC-001`, `WWC-002`, …
- `GET /api/students/:id?year=YYYY` — profile, 12-month payment grid, payments, attendance, results, outstanding
- `PATCH /api/students/:id`, `DELETE /api/students/:id`
- `POST /api/payments`, `DELETE /api/payments/:id`, `GET /api/payments?month=`
- `GET /api/receipt/:id` — downloads a text receipt
- `GET /api/expenses?month=`, `POST /api/expenses`, `DELETE /api/expenses/:id`
- `GET /api/attendance?date=YYYY-MM-DD`, `POST /api/attendance`
- `POST /api/results`, `DELETE /api/results/:id`
- `GET /api/admissions`, `GET /api/school`, `PATCH /api/school`

## Cloudflare setup — do these in order

### 1. Create the GitHub repo (done when this file is in it)
Repo: `fabulousgreg575-maker/winning-way-college`, branch `main`, no build
command, output directory `.` (the site files sit at the repo root).

### 2. Create the D1 database
In the Cloudflare dashboard: Workers & Pages → D1 → Create database.
Name: `winning-way-college-db`. Copy the **database ID** it shows.

### 3. Create the Pages project
Workers & Pages → Create → Pages → Connect to Git → pick
`fabulousgreg575-maker/winning-way-college`.
- Framework preset: **None**
- Build command: (leave empty)
- Build output directory: `.`
- Deploy. The first deploy will show the site, but the Admin gate and
  SchoolOS will answer "database not connected" until steps 4–6 are done.

### 4. Apply the database migration
In a terminal with Wrangler logged in (same Cloudflare account):

```bash
wrangler d1 migrations apply winning-way-college-db --remote
```

That creates the tables (students, payments, expenses, attendance, results,
school, meta). It seeds nothing — the database stays empty until the
headmaster registers students.

### 5. Bind the database to the Pages project
Workers & Pages → winning-way-college → Settings → Functions → D1 database
bindings → Add binding:
- Variable name: `DB`
- D1 database: `winning-way-college-db`

### 6. Set the two environment variables
Workers & Pages → winning-way-college → Settings → Environment variables
(Production). Add both, then redeploy (Settings → Deployments → Retry, or push
any new commit):
- `ADMIN_PASSWORD` — the admin password Red gave (type it in the dashboard;
  it must never be written in the repo, chat logs or docs).
- `SESSION_SECRET` — a long random string (e.g. 48+ random letters/numbers).
  Anyone with this can forge admin sessions, so keep it secret and never reuse
  the admin password as the secret.

Also replace the placeholder in `wrangler.toml`
(`REPLACE_WITH_D1_DATABASE_ID`) with the real database ID from step 2, so
`wrangler pages dev` and CLI deploys work too.

### 7. Check it works
1. Open the live site, scroll to the bottom, click **Admin**.
2. Type the admin password (any capitalisation, spaces at the ends are fine).
3. You should land on the SchoolOS dashboard with all zeros — no students yet.
4. Register one test student, record a payment for them, then delete the test
   student again if it was only a test.

## Local development

```bash
cp .dev.vars.example .dev.vars   # then fill in ADMIN_PASSWORD + SESSION_SECRET
wrangler d1 migrations apply winning-way-college-db --local
wrangler pages dev .             # serves the site + Functions at http://localhost:8788
```

`.dev.vars` is git-ignored and must never be committed. Use throwaway test
values locally, never the real admin password.

## Notes

- Student photos on the public site are illustrations until the school sends
  real photos (the footer says so).
- The old Muse-hosted site and the Muse-only SchoolOS app are separate things
  and stay as they are; this repo is the one public system.
- Cloudflare Pages serves `/admin.html` as `/admin` (clean-URL redirect) —
  that is normal, the Admin button link still works.
