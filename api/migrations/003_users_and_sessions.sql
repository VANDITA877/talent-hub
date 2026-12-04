-- People who can log in. Separate from employees: an employee record is HR data,
-- a user is an account with a password and a role.
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND char_length(email) <= 254),
  name          text NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 100),
  -- Never the password itself: "scrypt$N$r$p$salt$hash" (see src/auth/password.ts).
  password_hash text NOT NULL,
  role          text NOT NULL CHECK (role IN ('admin', 'viewer')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));

-- One row per logged-in browser. The cookie holds a random token; only its SHA-256 hash is
-- stored, so someone who reads this table still cannot log in as anyone.
CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  -- Deleting a user logs them out everywhere.
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX sessions_user_id_idx ON sessions (user_id);
CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);
