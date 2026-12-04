-- Search uses ILIKE '%text%'. A normal index cannot help with a leading wildcard, so without
-- this Postgres reads every row. A trigram index splits text into 3-letter pieces and can.
-- The expression must match SEARCH_EXPR in src/employees/repository.ts exactly.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX employees_search_trgm_idx
  ON employees USING gin ((first_name || ' ' || last_name || ' ' || email) gin_trgm_ops);
