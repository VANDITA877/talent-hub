// Load test: the traffic of a normal busy day, to check response times stay within targets.
//   readers: viewers browsing, ramping up to 20 at once, each pausing 1-3s like a person reading
//   editors: an admin adding, editing and removing someone, 1 cycle per second throughout
// Targets are the thresholds below. If one is crossed, k6 exits non-zero (CI fails).
import { sleep } from "k6";
import { browse, deleteDepartment, editCycle, login } from "./lib.js";

// Shorter for CI: k6 run -e DURATION=short load.js
const short = __ENV.DURATION === "short";

export const options = {
  scenarios: {
    readers: {
      executor: "ramping-vus",
      exec: "reader",
      startVUs: 0,
      stages: short
        ? [{ duration: "10s", target: 10 }, { duration: "20s", target: 10 }, { duration: "5s", target: 0 }]
        : [{ duration: "30s", target: 20 }, { duration: "1m", target: 20 }, { duration: "15s", target: 0 }],
    },
    editors: {
      // Arrival rate: starts 1 cycle per second whatever the response time. A slow API then
      // shows up as a queue of work, the way real users keep coming.
      executor: "constant-arrival-rate",
      exec: "editor",
      rate: 1,
      timeUnit: "1s",
      duration: short ? "35s" : "1m45s",
      preAllocatedVUs: 2,
      maxVUs: 10,
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"], // under 1% errors
    checks: ["rate>0.99"],
    // Reads should feel instant; writes may take a little longer.
    "http_req_duration{name:GET /employees}": ["p(95)<300"],
    "http_req_duration{name:GET /employees?q}": ["p(95)<300"],
    "http_req_duration{name:GET /employees/:id}": ["p(95)<200"],
    "http_req_duration{name:GET /departments}": ["p(95)<200"],
    "http_req_duration{name:POST /employees}": ["p(95)<500"],
    "http_req_duration{name:PATCH /employees/:id}": ["p(95)<500"],
    "http_req_duration{name:DELETE /employees/:id}": ["p(95)<500"],
  },
};

export function setup() {
  return { admin: login("admin"), viewer: login("viewer"), department: `K6 load ${Date.now()}` };
}

export function reader({ viewer }) {
  browse(viewer);
  sleep(1 + Math.random() * 2);
}

export function editor({ admin, department }) {
  editCycle(admin, department);
}

export function teardown({ admin, department }) {
  deleteDepartment(admin, department);
}
