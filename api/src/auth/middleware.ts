import type { RequestHandler } from "express";
import { HttpError } from "../errors.js";
import { findSessionUser, readSessionToken, type Role, type SessionUser } from "./sessions.js";

declare global {
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}

// Runs on every request: if the cookie holds a valid, unexpired session, attach the user.
// It never rejects; the route decides whether a user is required.
export const loadSession: RequestHandler = async (req, _res, next) => {
  const token = readSessionToken(req);
  if (token) req.user = await findSessionUser(token);
  next();
};

// 401 = "who are you?" (not logged in). 403 = "I know who you are, and you may not".
export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.user) throw new HttpError(401, "UNAUTHENTICATED", "Please log in");
  next();
};

export const requireRole =
  (role: Role): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) throw new HttpError(401, "UNAUTHENTICATED", "Please log in");
    if (req.user.role !== role) throw new HttpError(403, "FORBIDDEN", "You don't have permission to do this");
    next();
  };
