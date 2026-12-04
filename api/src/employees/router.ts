import { Router, type Request } from "express";
import { requireRole } from "../auth/middleware.js";
import { HttpError } from "../errors.js";
import * as repo from "./repository.js";
import { createEmployeeSchema, idSchema, listQuerySchema, updateEmployeeSchema } from "./schemas.js";

export const employeesRouter = Router();

// Express 5 passes errors thrown in async handlers to the error handler, so no try/catch here.
// Every route here needs a login (see app.ts). Changing data also needs the admin role.
const adminOnly = requireRole("admin");

const notFound = () => new HttpError(404, "EMPLOYEE_NOT_FOUND", "Employee not found");

// A malformed id cannot match any employee, so it is a 404, not a database error.
function parseId(req: Request): string {
  const result = idSchema.safeParse(req.params.id);
  if (!result.success) throw notFound();
  return result.data;
}

// Without this, a body sent as text/plain would be silently ignored and reported as "missing fields".
function requireJson(req: Request) {
  if (!req.is("application/json")) {
    throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json");
  }
}

function rethrowEmailTaken(err: unknown): never {
  if ((err as { code?: string; constraint?: string }).constraint === "employees_email_lower_key") {
    throw new HttpError(409, "EMAIL_TAKEN", "An employee with this email already exists");
  }
  throw err;
}

employeesRouter.get("/", async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  res.json(await repo.listEmployees(query));
});

employeesRouter.get("/:id", async (req, res) => {
  const employee = await repo.getEmployee(parseId(req));
  if (!employee) throw notFound();
  res.json(employee);
});

employeesRouter.post("/", adminOnly, async (req, res) => {
  requireJson(req);
  const input = createEmployeeSchema.parse(req.body);
  const employee = await repo.createEmployee(input).catch(rethrowEmailTaken);
  res.status(201).location(`${req.baseUrl}/${employee.id}`).json(employee);
});

employeesRouter.patch("/:id", adminOnly, async (req, res) => {
  const id = parseId(req);
  requireJson(req);
  const input = updateEmployeeSchema.parse(req.body);
  const employee = await repo.updateEmployee(id, input).catch(rethrowEmailTaken);
  if (!employee) throw notFound();
  res.json(employee);
});

employeesRouter.delete("/:id", adminOnly, async (req, res) => {
  const deleted = await repo.deleteEmployee(parseId(req));
  if (!deleted) throw notFound();
  res.status(204).end();
});

export const departmentsRouter = Router();

departmentsRouter.get("/", async (_req, res) => {
  res.json({ data: await repo.listDepartments() });
});
