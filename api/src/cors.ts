import type { RequestHandler } from "express";

// Browsers block a page on one origin (the web app) from reading responses from another (this API)
// unless the API says that origin is allowed. Only origins listed in CORS_ORIGIN are allowed;
// "*" is never used, so a random website cannot call the API from a visitor's browser.
export function cors(allowedOrigins: string[]): RequestHandler {
  return (req, res, next) => {
    // Responses differ per Origin, so caches must not reuse one origin's response for another.
    res.vary("Origin");
    const origin = req.headers.origin;
    if (!origin || !allowedOrigins.includes(origin)) return next();

    res.setHeader("Access-Control-Allow-Origin", origin);
    // Lets the browser send the session cookie on cross-origin calls from allowed origins.
    res.setHeader("Access-Control-Allow-Credentials", "true");
    // Preflight: before a POST/PATCH/DELETE with a JSON body, the browser asks "may I?" with OPTIONS.
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Max-Age", "600"); // browser may skip the preflight for 10 minutes
      res.status(204).end();
      return;
    }
    next();
  };
}

export const parseOrigins = (value: string | undefined) =>
  (value ?? "").split(",").map((s) => s.trim()).filter(Boolean);
