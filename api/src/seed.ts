import { pathToFileURL } from "node:url";
import { upsertUser } from "./auth/users.js";
import { pool } from "./db.js";
import { createEmployeeSchema, type CreateEmployee } from "./employees/schemas.js";

// Fixed lists instead of random fake data: every run produces exactly the same 50 employees,
// so tests can rely on them ("search 'sharma' returns 2").
const FIRST_NAMES = [
  "Aarav", "Priya", "Rohan", "Ananya", "Vikram", "Sneha", "Arjun", "Kavya", "Rahul", "Ishita",
  "Karan", "Meera", "Aditya", "Pooja", "Siddharth", "Neha", "Nikhil", "Divya", "Manish", "Riya",
  "Amit", "Shreya", "Varun", "Tanvi", "Harsh", "Nisha", "Gaurav", "Aditi", "Kunal", "Simran",
  "Deepak", "Anjali", "Yash", "Kritika", "Sameer", "Payal", "Abhishek", "Swati", "Mohit", "Isha",
  "Rajesh", "Lakshmi", "Faisal", "Zoya", "Joseph", "Maria", "Tenzin", "Harpreet", "Arnav", "Sana",
];

// Includes an apostrophe and a hyphen on purpose: classic edge cases for SQL quoting and search.
const LAST_NAMES = [
  "Sharma", "Verma", "Gupta", "Iyer", "Reddy", "Nair", "Mehta", "Kapoor", "Singh", "Joshi",
  "Malhotra", "Chatterjee", "Banerjee", "Pillai", "Rao", "Kulkarni", "Desai", "Bhatia", "Khan",
  "D'Souza", "Iyer-Menon", "Agarwal", "Saxena", "Chopra", "Fernandes",
];

const DEPARTMENTS: Record<string, string[]> = {
  Engineering: ["Software Engineer", "Senior Software Engineer", "QA Engineer", "Engineering Manager"],
  Product: ["Product Manager", "Product Designer"],
  Sales: ["Account Executive", "Sales Manager"],
  HR: ["HR Generalist", "Recruiter"],
  Finance: ["Accountant", "Financial Analyst"],
  Operations: ["Operations Associate", "Office Manager"],
};
const DEPT_NAMES = Object.keys(DEPARTMENTS);

const FIRST_HIRE = Date.UTC(2018, 0, 15);
const DAY = 24 * 60 * 60 * 1000;

export function buildEmployees(): CreateEmployee[] {
  return FIRST_NAMES.map((firstName, i) => {
    const lastName = LAST_NAMES[(i * 7) % LAST_NAMES.length];
    const department = DEPT_NAMES[i % DEPT_NAMES.length];
    const titles = DEPARTMENTS[department];
    const emailLocal = `${firstName}.${lastName}`.toLowerCase().replace(/[^a-z.]/g, "");

    // Run every record through the same validation as the API, so seed data can never be
    // something a real user would not be allowed to create.
    return createEmployeeSchema.parse({
      firstName,
      lastName,
      email: `${emailLocal}@talenthub.dev`,
      department,
      jobTitle: titles[Math.floor(i / DEPT_NAMES.length) % titles.length],
      status: i % 7 === 3 ? "inactive" : "active",
      hireDate: new Date(FIRST_HIRE + i * 53 * DAY).toISOString().slice(0, 10),
    });
  });
}

// Demo logins for local development and tests. Production users are made with `create-user`.
export const DEMO_USERS = [
  { email: "admin@talenthub.dev", name: "Admin User", role: "admin", password: "talenthub-admin" },
  { email: "viewer@talenthub.dev", name: "Viewer User", role: "viewer", password: "talenthub-viewer" },
] as const;

export async function seed(): Promise<number> {
  // Seeding wipes the table. Never allow that against production data.
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed: NODE_ENV is production");
  }

  const employees = buildEmployees();
  const columns = ["first_name", "last_name", "email", "department", "job_title", "status", "hire_date"];
  const params: unknown[] = [];
  const rows = employees.map((e) => {
    params.push(e.firstName, e.lastName, e.email, e.department, e.jobTitle, e.status, e.hireDate);
    const start = params.length - columns.length;
    return `(${columns.map((_, c) => `$${start + c + 1}`).join(", ")})`;
  });

  // One transaction: if the insert fails, the old data is still there.
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("TRUNCATE employees");
    await client.query(`INSERT INTO employees (${columns.join(", ")}) VALUES ${rows.join(", ")}`, params);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
  for (const user of DEMO_USERS) await upsertUser(user);
  return employees.length;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed()
    .then((count) => console.log(`Seeded ${count} employees and ${DEMO_USERS.length} demo users`))
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
