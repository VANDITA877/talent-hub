import { pool } from "../db.js";
import type { CreateEmployee, ListQuery, UpdateEmployee } from "./schemas.js";

// The only place that knows SQL column names. The API uses camelCase, the database snake_case.
const COLUMNS: Record<keyof CreateEmployee, string> = {
  firstName: "first_name",
  lastName: "last_name",
  email: "email",
  department: "department",
  jobTitle: "job_title",
  status: "status",
  hireDate: "hire_date",
};

const SELECT = `
  id,
  first_name AS "firstName",
  last_name  AS "lastName",
  email,
  department,
  job_title  AS "jobTitle",
  status,
  hire_date  AS "hireDate",
  created_at AS "createdAt",
  updated_at AS "updatedAt"`;

// Sorting by user input is only safe from a fixed list: column names cannot be $1 parameters.
// Names sort by the other name part next, so two Agarwals appear in first-name order.
const SORT_SQL: Record<ListQuery["sort"], string[]> = {
  firstName: ["lower(first_name)", "lower(last_name)"],
  lastName: ["lower(last_name)", "lower(first_name)"],
  email: ["email"],
  department: ["lower(department)"],
  hireDate: ["hire_date"],
  createdAt: ["created_at"],
};

// Must match the expression in the search index (migration 002), or Postgres will not use the index.
const SEARCH_EXPR = `(first_name || ' ' || last_name || ' ' || email)`;

// In LIKE patterns % and _ are wildcards. Escape them so searching "50%" means the text "50%".
const escapeLike = (s: string) => s.replace(/[\\%_]/g, "\\$&");

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  jobTitle: string;
  status: string;
  hireDate: string;
  createdAt: Date;
  updatedAt: Date;
}

export async function listEmployees(query: ListQuery) {
  // Every value goes in as a $n parameter, never pasted into the SQL text: no SQL injection.
  const where: string[] = [];
  const params: unknown[] = [];

  if (query.q) {
    params.push(`%${escapeLike(query.q)}%`);
    where.push(`${SEARCH_EXPR} ILIKE $${params.length}`);
  }
  if (query.department) {
    params.push(query.department);
    where.push(`lower(department) = lower($${params.length})`);
  }
  if (query.status) {
    params.push(query.status);
    where.push(`status = $${params.length}`);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const order = query.order === "desc" ? "DESC" : "ASC";

  const [rows, count] = await Promise.all([
    pool.query<Employee>(
      // id as the final tie-breaker: without it, equal rows can swap between pages.
      `SELECT ${SELECT} FROM employees ${whereSql}
       ORDER BY ${SORT_SQL[query.sort].map((col) => `${col} ${order}`).join(", ")}, id
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, query.limit, query.offset],
    ),
    pool.query<{ total: number }>(`SELECT count(*)::int AS total FROM employees ${whereSql}`, params),
  ]);

  return { data: rows.rows, total: count.rows[0].total, limit: query.limit, offset: query.offset };
}

export async function getEmployee(id: string): Promise<Employee | undefined> {
  const { rows } = await pool.query<Employee>(`SELECT ${SELECT} FROM employees WHERE id = $1`, [id]);
  return rows[0];
}

export async function createEmployee(input: CreateEmployee): Promise<Employee> {
  const keys = Object.keys(input) as (keyof CreateEmployee)[];
  const { rows } = await pool.query<Employee>(
    `INSERT INTO employees (${keys.map((k) => COLUMNS[k]).join(", ")})
     VALUES (${keys.map((_, i) => `$${i + 1}`).join(", ")})
     RETURNING ${SELECT}`,
    keys.map((k) => input[k]),
  );
  return rows[0];
}

export async function updateEmployee(id: string, input: UpdateEmployee): Promise<Employee | undefined> {
  const keys = Object.keys(input) as (keyof UpdateEmployee)[];
  const { rows } = await pool.query<Employee>(
    `UPDATE employees SET ${keys.map((k, i) => `${COLUMNS[k]} = $${i + 2}`).join(", ")}
     WHERE id = $1
     RETURNING ${SELECT}`,
    [id, ...keys.map((k) => input[k])],
  );
  return rows[0];
}

export async function deleteEmployee(id: string): Promise<boolean> {
  const { rowCount } = await pool.query("DELETE FROM employees WHERE id = $1", [id]);
  return rowCount === 1;
}

// Distinct departments for the UI's filter and form suggestions, so the UI never hard-codes them.
export async function listDepartments(): Promise<string[]> {
  const { rows } = await pool.query<{ department: string }>(
    "SELECT DISTINCT department FROM employees ORDER BY department",
  );
  return rows.map((r) => r.department);
}
