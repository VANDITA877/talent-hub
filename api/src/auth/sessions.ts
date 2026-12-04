import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { pool } from "../db.js";

export const ROLES = ["admin", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export const COOKIE_NAME = "th_session";
const SESSION_HOURS = 8; // a working day; after that, log in again
const SESSION_MS = SESSION_HOURS * 60 * 60 * 1000;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export async function createSession(userId: string): Promise<string> {
  // 32 random bytes: impossible to guess. The browser gets the token, the database only its hash.
  const token = randomBytes(32).toString("base64url");
  await pool.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)", [
    sha256(token),
    userId,
    new Date(Date.now() + SESSION_MS),
  ]);
  // Housekeeping: expired rows are useless. Cheap with the expires_at index.
  await pool.query("DELETE FROM sessions WHERE expires_at < now()");
  return token;
}

export async function findSessionUser(token: string): Promise<SessionUser | undefined> {
  const { rows } = await pool.query<SessionUser>(
    `SELECT u.id, u.email, u.name, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return rows[0];
}

export async function deleteSession(token: string): Promise<void> {
  await pool.query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
}

// Minimal cookie header parser: "a=1; th_session=xyz" -> "xyz".
export function readSessionToken(req: Request): string | undefined {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE_NAME) return rest.join("=") || undefined;
  }
  return undefined;
}

const cookieOptions = () => ({
  httpOnly: true, // JavaScript in the page cannot read it, so an injected script cannot steal it
  sameSite: "lax" as const, // not sent on requests started by other sites: blocks CSRF
  secure: process.env.NODE_ENV === "production", // HTTPS only (browsers allow http://localhost too)
  path: "/",
});

export function setSessionCookie(res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SESSION_MS });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}
