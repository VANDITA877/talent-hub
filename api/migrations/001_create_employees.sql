-- Employees table. The API validates input too, but these constraints are the
-- last line of defence: bad data cannot get in even through a buggy code path.

CREATE TABLE employees (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name  text NOT NULL CHECK (btrim(first_name) <> '' AND char_length(first_name) <= 100),
  last_name   text NOT NULL CHECK (btrim(last_name) <> '' AND char_length(last_name) <= 100),
  email       text NOT NULL CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND char_length(email) <= 254),
  department  text NOT NULL CHECK (btrim(department) <> '' AND char_length(department) <= 100),
  job_title   text NOT NULL CHECK (btrim(job_title) <> '' AND char_length(job_title) <= 100),
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  hire_date   date NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- One account per email, ignoring case: A@x.com and a@x.com are the same person.
CREATE UNIQUE INDEX employees_email_lower_key ON employees (lower(email));

-- Keep updated_at correct no matter who changes the row.
CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER employees_set_updated_at
  BEFORE UPDATE ON employees
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
