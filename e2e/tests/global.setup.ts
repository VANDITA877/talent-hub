import { expect, test as setup } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { ADMIN_STATE, E2E_DATABASE_URL, USERS, VIEWER_STATE } from "../support/env";

// In order: the logins only exist after seeding.
setup.describe.configure({ mode: "serial" });

setup("seed the e2e database", () => {
  setup.skip(Boolean(process.env.E2E_SKIP_SEED), "E2E_SKIP_SEED set (e.g. a deployed environment)");
  // Same fixed 50 employees and 2 demo users every run, so tests know what to expect.
  execFileSync("pnpm", ["--dir", "../api", "seed"], {
    env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL, NODE_ENV: "test" },
    stdio: "inherit",
  });
});

// Log in through the API once and save the cookie. Every test then starts logged in,
// instead of spending seconds filling the login form each time.
for (const [role, path] of [["admin", ADMIN_STATE], ["viewer", VIEWER_STATE]] as const) {
  setup(`log in as ${role}`, async ({ request }) => {
    const res = await request.post("/api/auth/login", { data: { email: USERS[role].email, password: USERS[role].password } });
    expect(res.status()).toBe(200);
    await request.storageState({ path });
  });
}
