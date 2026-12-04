import pg from "pg";

// Return DATE columns as plain "YYYY-MM-DD" strings. The default turns them into a JS Date at
// local midnight, which can shift the day by one depending on the server's timezone.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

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
