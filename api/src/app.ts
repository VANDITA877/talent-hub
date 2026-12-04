import express from "express";
import { cors, parseOrigins } from "./cors.js";
import { pool } from "./db.js";
import { departmentsRouter, employeesRouter } from "./employees/router.js";
import { errorHandler, notFound } from "./errors.js";

export const app = express();
app.disable("x-powered-by"); // don't advertise the framework to attackers
app.use(cors(parseOrigins(process.env.CORS_ORIGIN)));
app.use(express.json({ limit: "10kb" })); // an employee record is well under 1kb

// Used by Docker, CI and the tests to know the API is up and can reach the database.
app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "up" });
  } catch {
    res.status(503).json({ status: "error", db: "down" });
  }
});

app.use("/employees", employeesRouter);
app.use("/departments", departmentsRouter);

app.use(notFound);
app.use(errorHandler);
