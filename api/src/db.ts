import pg from "pg";

export const pool = new pg.Pool({
  connectionString:
    process.env.DATABASE_URL ?? "postgres://talenthub:talenthub@localhost:5432/talenthub",
  // Fail fast instead of hanging when the database is unreachable.
  connectionTimeoutMillis: 5000,
});

// Without this, a dropped idle connection (e.g. the database restarts) crashes the whole API.
pool.on("error", (err) => {
  console.error("Postgres pool error:", err.message);
});
