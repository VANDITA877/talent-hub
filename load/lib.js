// Shared by smoke.js and load.js: where the API is, logging in, and the requests a user makes.
import http from "k6/http";
import { check, fail } from "k6";

export const BASE_URL = __ENV.BASE_URL || "http://localhost:4100";

const USERS = {
  admin: { email: __ENV.ADMIN_EMAIL || "admin@talenthub.dev", password: __ENV.ADMIN_PASSWORD || "talenthub-admin" },
  viewer: { email: __ENV.VIEWER_EMAIL || "viewer@talenthub.dev", password: __ENV.VIEWER_PASSWORD || "talenthub-viewer" },
};

// Searches a real user might type: seed last names, part of a name, nothing found.
const SEARCHES = ["sharma", "iyer", "kumar", "an", "dsouza", "nobody"];
const SORTS = ["lastName", "firstName", "hireDate", "department"];

const JSON_HEADERS = { "Content-Type": "application/json" };

// Called once in setup(). Every virtual user then shares the session, like many tabs of one
// login. Logging in on every iteration would mostly measure password hashing (scrypt is slow
// on purpose) and would trip the login rate limit.
//
// Each login gets its own empty cookie jar. With the shared jar, the viewer login would send the
// admin cookie along, and the API (correctly) ends that session: it replaces any token the
// client already had, to stop session fixation.
export function login(role) {
  const res = http.post(`${BASE_URL}/auth/login`, JSON.stringify(USERS[role]), {
    headers: JSON_HEADERS,
    jar: new http.CookieJar(),
    tags: { name: "POST /auth/login" },
  });
  if (res.status !== 200) fail(`login as ${role} failed: ${res.status} ${res.body}`);
  return res.cookies.th_session[0].value;
}

// The cookie is sent by hand: k6's cookie jar would drop it, because it is marked Secure and
// the local stack is plain http.
const params = (token, name, extra = {}) => ({
  headers: { Cookie: `th_session=${token}`, ...extra },
  // URLs with ids or query strings are grouped under one name, so the summary shows one line
  // per endpoint instead of one per id.
  tags: { name },
});

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function health() {
  const res = http.get(`${BASE_URL}/health`, { tags: { name: "GET /health" } });
  check(res, { "health 200": (r) => r.status === 200 });
}

// What a viewer does: open the list, search, sort, page, open one person.
export function browse(token) {
  const list = http.get(
    `${BASE_URL}/employees?sort=${pick(SORTS)}&order=${pick(["asc", "desc"])}&offset=${pick([0, 20, 40])}`,
    params(token, "GET /employees"),
  );
  check(list, { "list 200": (r) => r.status === 200, "list has data": (r) => Array.isArray(r.json("data")) });

  const search = http.get(`${BASE_URL}/employees?q=${pick(SEARCHES)}`, params(token, "GET /employees?q"));
  check(search, { "search 200": (r) => r.status === 200 });

  const ids = list.json("data.#.id") || [];
  if (ids.length) {
    const one = http.get(`${BASE_URL}/employees/${pick(ids)}`, params(token, "GET /employees/:id"));
    check(one, { "get one 200": (r) => r.status === 200 });
  }

  const departments = http.get(`${BASE_URL}/departments`, params(token, "GET /departments"));
  check(departments, { "departments 200": (r) => r.status === 200 });
}

// What an admin does: add someone, fix a field, remove them. Leaves no data behind.
export function editCycle(token, department) {
  const id = `${__VU}-${__ITER}-${Date.now()}`;
  const body = {
    firstName: "Load",
    lastName: `Zz${id}`,
    email: `k6.${id}@k6.test`,
    department,
    jobTitle: "QA Engineer",
    hireDate: "2020-01-01",
  };

  const created = http.post(`${BASE_URL}/employees`, JSON.stringify(body), params(token, "POST /employees", JSON_HEADERS));
  if (!check(created, { "create 201": (r) => r.status === 201 })) return;
  const url = `${BASE_URL}/employees/${created.json("id")}`;

  const patched = http.patch(url, JSON.stringify({ jobTitle: "Senior QA Engineer" }), params(token, "PATCH /employees/:id", JSON_HEADERS));
  check(patched, { "patch 200": (r) => r.status === 200 });

  const deleted = http.del(url, null, params(token, "DELETE /employees/:id"));
  check(deleted, { "delete 204": (r) => r.status === 204 });
}

// Safety net for teardown(): removes anything editCycle left behind (an iteration cut off when the
// test stopped, or one whose patch failed).
export function deleteDepartment(token, department) {
  const q = `department=${encodeURIComponent(department)}&limit=100`;
  for (let round = 0; round < 50; round++) {
    const ids = http.get(`${BASE_URL}/employees?${q}`, params(token, "teardown")).json("data.#.id") || [];
    if (!ids.length) return;
    for (const id of ids) http.del(`${BASE_URL}/employees/${id}`, null, params(token, "teardown"));
  }
}
