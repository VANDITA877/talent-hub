// Where the saved logins live (gitignored: they contain session cookies).
export const ADMIN_STATE = ".auth/admin.json";
export const VIEWER_STATE = ".auth/viewer.json";

// The e2e database from stack.env. Seeding wipes employees, so never point this at real data.
export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? "postgres://talenthub:talenthub@localhost:5433/talenthub";

// Created by `pnpm seed` in the api package.
export const USERS = {
  admin: { email: "admin@talenthub.dev", password: "talenthub-admin", name: "Admin User" },
  viewer: { email: "viewer@talenthub.dev", password: "talenthub-viewer", name: "Viewer User" },
} as const;

// A logged-out browser.
export const NO_LOGIN = { cookies: [], origins: [] };
