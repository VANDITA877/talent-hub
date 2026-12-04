import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../errors.js";
import { requireAuth } from "./middleware.js";
import { burnPasswordCheck, verifyPassword } from "./password.js";
import { accountLimiter, ipLimiter } from "./rate-limit.js";
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  readSessionToken,
  setSessionCookie,
} from "./sessions.js";
import { findUserForLogin } from "./users.js";

export const authRouter = Router();

const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Must be a valid email")),
  // Max length: hashing a 1MB "password" would waste CPU on purpose.
  password: z.string().min(1, "Required").max(128),
});

// Same message for "no such email" and "wrong password", so the response does not reveal
// which emails have accounts.
const invalidCredentials = () => new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");

authRouter.post("/login", async (req, res) => {
  if (!req.is("application/json")) {
    throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json");
  }
  const { email, password } = loginSchema.parse(req.body);

  const ip = req.ip ?? "unknown";
  const accountKey = `${email}|${ip}`;
  const wait = Math.max(accountLimiter.retryAfter(accountKey), ipLimiter.retryAfter(ip));
  if (wait > 0) {
    res.setHeader("Retry-After", String(wait));
    throw new HttpError(429, "TOO_MANY_ATTEMPTS", "Too many failed attempts. Try again later.");
  }

  const user = await findUserForLogin(email);
  const ok = user ? await verifyPassword(password, user.passwordHash) : (await burnPasswordCheck(password), false);
  if (!user || !ok) {
    accountLimiter.recordFailure(accountKey);
    ipLimiter.recordFailure(ip);
    throw invalidCredentials();
  }
  accountLimiter.reset(accountKey);

  // A fresh token on every login. If the browser already had one (maybe planted by someone
  // else: "session fixation"), it is thrown away.
  const oldToken = readSessionToken(req);
  if (oldToken) await deleteSession(oldToken);

  setSessionCookie(res, await createSession(user.id));
  res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

// Deleting the row ends the session on the server, not just in this browser:
// a copied cookie stops working too.
authRouter.post("/logout", async (req, res) => {
  const token = readSessionToken(req);
  if (token) await deleteSession(token);
  clearSessionCookie(res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});
