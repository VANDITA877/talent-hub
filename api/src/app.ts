import express from "express";
import { loadSession, requireAuth } from "./auth/middleware.js";
import { authRouter } from "./auth/router.js";
import { cors, parseOrigins } from "./cors.js";
import { pool } from "./db.js";
import { departmentsRouter, employeesRouter } from "./employees/router.js";
import { errorHandler, notFound } from "./errors.js";

export const app = express();
app.disable("x-powered-by"); // don't advertise the framework to attackers
// Behind a proxy (Render, Vercel) every request seems to come from the proxy. Trusting exactly
// that many hops makes req.ip the real visitor (used by the login rate limit). Too high a
// number would let anyone fake their IP with an X-Forwarded-For header, so the default is 0.
app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS ?? 0));
app.use(cors(parseOrigins(process.env.CORS_ORIGIN)));
app.use(express.json({ limit: "10kb" })); // an employee record is well under 1kb
app.use(loadSession);

// Used by Docker, CI and the tests to know the API is up and can reach the database.
app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "up" });
  } catch {
    res.status(503).json({ status: "error", db: "down" });
  }
});

app.use("/auth", authRouter);
app.use("/employees", requireAuth, employeesRouter);
app.use("/departments", requireAuth, departmentsRouter);

app.use(notFound);
app.use(errorHandler);
