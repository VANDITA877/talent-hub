import { pool } from "../db.js";
import { hashPassword } from "./password.js";
import type { Role, SessionUser } from "./sessions.js";

export async function findUserForLogin(email: string) {
  const { rows } = await pool.query<SessionUser & { passwordHash: string }>(
    `SELECT id, email, name, role, password_hash AS "passwordHash" FROM users WHERE lower(email) = lower($1)`,
    [email],
  );
  return rows[0];
}

// Creates the user, or updates name, role and password if the email already exists.
export async function upsertUser(input: { email: string; name: string; role: Role; password: string }) {
  const passwordHash = await hashPassword(input.password);
  const { rows } = await pool.query<SessionUser & { created: boolean }>(
    `INSERT INTO users (email, name, role, password_hash) VALUES (lower($1), $2, $3, $4)
     ON CONFLICT (lower(email)) DO UPDATE
       SET name = EXCLUDED.name, role = EXCLUDED.role, password_hash = EXCLUDED.password_hash
     RETURNING id, email, name, role, (xmax = 0) AS created`,
    [input.email, input.name, input.role, passwordHash],
  );
  // A changed password or role must not leave old sessions alive with old rights.
  if (!rows[0].created) await pool.query("DELETE FROM sessions WHERE user_id = $1", [rows[0].id]);
  return rows[0];
}
