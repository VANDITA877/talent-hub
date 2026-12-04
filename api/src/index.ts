import { app } from "./app.js";
import { pool } from "./db.js";

const port = Number(process.env.PORT ?? 4000);

const server = app.listen(port, () => {
  console.log(`TalentHub API listening on http://localhost:${port}`);
});

// Hosts (Docker, Render) send SIGTERM before stopping the app. Stop taking new requests,
// let in-flight ones finish, then close the database pool, instead of cutting users off mid-request.
let shuttingDown = false;
function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down`);

  // If something hangs, exit anyway before the host kills us (Docker waits 10s).
  setTimeout(() => {
    console.error("Shutdown timed out, forcing exit");
    process.exit(1);
  }, 8000).unref();

  server.close(async (err) => {
    await pool.end();
    console.log("Shutdown complete");
    process.exit(err ? 1 : 0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
