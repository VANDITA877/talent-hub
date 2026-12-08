# TalentHub

[![CI](https://github.com/VANDITA877/talent-hub/actions/workflows/ci.yml/badge.svg)](https://github.com/VANDITA877/talent-hub/actions/workflows/ci.yml)

An employee directory (React + Node + Postgres) built as a **test automation portfolio project**. The app is small on purpose; the point is the testing around it: browser tests, API tests, accessibility scans and load tests, all running in CI against a real stack in Docker.

![Employee list](docs/employees.png)

## Test suites

| Suite | Tool | What it covers | Size |
|---|---|---|---|
| End-to-end | Playwright + TypeScript | User flows in a real browser: login, search, sort, paging, create, edit, delete, roles, error and offline states, phone layout, keyboard use | 65 tests |
| Accessibility | axe-core in Playwright | WCAG 2.2 A/AA scan of every screen, including error states and dialogs | 11 of the 65 |
| API | RestAssured + TestNG (Java) | Status codes, error bodies, JSON Schema contracts, auth and session security, validation, pagination, search | 79 tests |
| Performance | k6 | Smoke (1 user, zero errors) and load (20 readers + steady writes) with per-endpoint p95 targets | 2 scripts |

All suites run against the same isolated Docker stack (API on `:4100`, Postgres on `:5433`), so they never touch development data. CI runs everything except the full load test on every push and pull request.

### How the tests are built

- **Page Object Model** for Playwright (`e2e/pages/`), with locators by role and label, the way a user or screen reader finds things, so CSS changes don't break tests.
- **Test data through the API, not the UI.** Tests create what they need with API calls, in their own department (`E2E <id>`, `API <id>`, `K6 <id>`), and delete it afterwards. Suites and parallel workers never see each other's data.
- **Saved logins** (Playwright `storageState`): log in once, every test starts logged in.
- **JSON Schemas** (`api-tests/src/test/resources/schemas/`) describe every response. A leaked field such as a password hash fails the tests.
- **Data-driven tests** (TestNG `@DataProvider`) for validation: one method, one row per bad input.
- **Failure simulation**: Playwright intercepts API calls to test server errors, a proxy failure and a dropped connection.
- **Tests that can fail.** Each suite was broken on purpose (wrong expectation, sabotaged page, frozen database) to prove it catches the problem.

### What the security tests check

- Wrong password and unknown email return the identical 401, so attackers can't find out which emails exist
- Session cookie is `HttpOnly`, `SameSite=Lax`, `Secure` in production, 8-hour expiry
- Logout ends the session on the server: a copied cookie stops working
- Logging in replaces any existing token (session fixation)
- 10 failed logins lock that account for 15 minutes (`429` + `Retry-After`)
- Viewers get `403` on every write; anonymous users get `401` everywhere except `/health`
- SQL injection attempts in search and ids are harmless; `%` and `_` are searched as plain text

## Running it

Needs Docker, Node 22 with pnpm, and Java 21+ for the API tests.

### The app

```bash
docker compose up -d --build            # API on :4000 (runs migrations), Postgres on :5432
cd api && pnpm install && pnpm seed     # 50 employees + 2 demo users
cd ../web && pnpm install && pnpm dev   # http://localhost:5173
```

Demo logins: `admin@talenthub.dev` / `talenthub-admin` (can edit), `viewer@talenthub.dev` / `talenthub-viewer` (read-only).

### The tests

Start the separate test stack once:

```bash
cd e2e && pnpm install
pnpm stack:up                           # API :4100 + Postgres :5433
```

Then any suite:

```bash
# Playwright (seeds the database itself)
cd e2e && pnpm exec playwright install chromium   # first time only
pnpm test                                         # report: pnpm report

# RestAssured (seed first if Playwright hasn't run)
cd api && DATABASE_URL=postgres://talenthub:talenthub@localhost:5433/talenthub NODE_ENV=test pnpm seed
cd ../api-tests && ./mvnw test          # report: target/surefire-reports/index.html

# k6 (runs from Docker, nothing to install)
./load/k6 smoke.js
./load/k6 load.js                       # ~2 min; -e DURATION=short for ~35s
```

Stop it with `cd e2e && pnpm stack:down`.

## CI

`.github/workflows/ci.yml`, on every push to `main` and every pull request:

```
 api: typecheck + build ──┬──> e2e: Playwright + axe
 web: typecheck + build ──┘
 api ─────────────────────────> api-tests: RestAssured + k6 smoke
```

Reports (Playwright HTML, Surefire, k6 summary) are uploaded as artifacts on every run. Traces, screenshots and server logs are added when something fails.

## The app

| Layer | Stack |
|---|---|
| Web | React 19, TypeScript, Vite, React Router, TanStack Query |
| API | Node 22, Express 5, TypeScript, Zod validation, `pg` |
| Database | Postgres 17, plain SQL migrations with checksums |
| Auth | Server-side sessions in Postgres, scrypt password hashes, admin and viewer roles |

![Form validation](docs/add-employee-errors.png)

API endpoints:

| Method | Path | Who |
|---|---|---|
| GET | `/health` | anyone |
| POST | `/auth/login`, `/auth/logout` | anyone |
| GET | `/auth/me` | logged in |
| GET | `/employees?q=&department=&status=&sort=&order=&limit=&offset=` | logged in |
| GET | `/employees/:id`, `/departments` | logged in |
| POST, PATCH, DELETE | `/employees`, `/employees/:id` | admin |

Every error has the same shape: `{ "error": { "code", "message", "details"? } }`.

## Project layout

```
api/         Express API, migrations, seed script
web/         React app
e2e/         Playwright tests, page objects, fixtures
api-tests/   RestAssured + TestNG tests, JSON Schemas
load/        k6 smoke and load scripts
docs/        screenshots
```
