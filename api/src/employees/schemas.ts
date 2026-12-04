import { z } from "zod";

// Same limits as the database CHECK constraints, so the API rejects bad input with a clear
// message before the database has to.
const text = z.string().trim().min(1, "Required").max(100, "Must be at most 100 characters");

export const STATUSES = ["active", "inactive"] as const;

const fields = {
  firstName: text,
  lastName: text,
  // Stored lowercase, so the same address always looks the same.
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Must be a valid email")),
  department: text,
  jobTitle: text,
  status: z.enum(STATUSES),
  hireDate: z.iso.date("Must be a date in YYYY-MM-DD format"),
};

// strictObject: unknown fields (typos like "fristName", or "id") are an error, not silently ignored.
export const createEmployeeSchema = z.strictObject({
  ...fields,
  status: fields.status.default("active"),
});

export const updateEmployeeSchema = z
  .strictObject(fields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Provide at least one field to update");

export const idSchema = z.uuid();

export const SORT_FIELDS = ["firstName", "lastName", "email", "department", "hireDate", "createdAt"] as const;

// Query strings are always text, so numbers are coerced ("20" -> 20).
export const listQuerySchema = z.strictObject({
  q: z.string().trim().max(100).optional(),
  department: z.string().trim().max(100).optional(),
  status: z.enum(STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(SORT_FIELDS).default("lastName"),
  order: z.enum(["asc", "desc"]).default("asc"),
});

export type CreateEmployee = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployee = z.infer<typeof updateEmployeeSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
