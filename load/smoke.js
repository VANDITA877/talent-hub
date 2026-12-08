// Smoke test: one user, a few rounds of everything. Run it first (and after every deploy):
// if this fails, the API is broken and a load test would only measure errors.
import { sleep } from "k6";
import { browse, deleteDepartment, editCycle, health, login } from "./lib.js";

export const options = {
  vus: 1,
  iterations: 10,
  thresholds: {
    checks: ["rate==1"], // every check passes
    http_req_failed: ["rate==0"], // no 4xx/5xx at all
    http_req_duration: ["p(95)<500"],
  },
};

export function setup() {
  return { admin: login("admin"), viewer: login("viewer"), department: `K6 smoke ${Date.now()}` };
}

export default function ({ admin, viewer, department }) {
  health();
  browse(viewer);
  editCycle(admin, department);
  sleep(0.5);
}

export function teardown({ admin, department }) {
  deleteDepartment(admin, department);
}
