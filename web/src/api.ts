// Everything the UI knows about the API lives here: URLs, types and how errors look.

const BASE_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export const STATUSES = ["active", "inactive"] as const;
export type Status = (typeof STATUSES)[number];

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  jobTitle: string;
  status: Status;
  hireDate: string; // "YYYY-MM-DD"
  createdAt: string;
  updatedAt: string;
}

export type EmployeeInput = Pick<
  Employee,
  "firstName" | "lastName" | "email" | "department" | "jobTitle" | "status" | "hireDate"
>;

export interface EmployeePage {
  data: Employee[];
  total: number;
  limit: number;
  offset: number;
}

export const SORT_FIELDS = ["firstName", "lastName", "email", "department", "hireDate", "createdAt"] as const;
export type SortField = (typeof SORT_FIELDS)[number];
export type SortOrder = "asc" | "desc";

export interface ListParams {
  q?: string;
  department?: string;
  status?: Status;
  sort: SortField;
  order: SortOrder;
  limit: number;
  offset: number;
}

export interface FieldError {
  field: string | null;
  message: string;
}

// Mirrors the API's error shape: { error: { code, message, details } }.
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details: FieldError[] = [],
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE_URL + path, {
      ...init,
      headers: init.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch {
    // fetch only throws when there is no response at all: server down, offline, or CORS blocked.
    throw new ApiError(0, "NETWORK_ERROR", "Can't reach the server. Check your connection and try again.");
  }

  if (res.status === 204) return undefined as T;

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = body?.error;
    throw new ApiError(
      res.status,
      err?.code ?? "UNKNOWN_ERROR",
      err?.message ?? `Request failed (${res.status})`,
      err?.details ?? [],
    );
  }
  return body as T;
}

export function listEmployees(params: ListParams, signal?: AbortSignal) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") qs.set(key, String(value));
  }
  return request<EmployeePage>(`/employees?${qs}`, { signal });
}

export const getEmployee = (id: string, signal?: AbortSignal) =>
  request<Employee>(`/employees/${encodeURIComponent(id)}`, { signal });

export const createEmployee = (input: EmployeeInput) =>
  request<Employee>("/employees", { method: "POST", body: JSON.stringify(input) });

export const updateEmployee = (id: string, changes: Partial<EmployeeInput>) =>
  request<Employee>(`/employees/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(changes) });

export const deleteEmployee = (id: string) =>
  request<void>(`/employees/${encodeURIComponent(id)}`, { method: "DELETE" });

export const listDepartments = (signal?: AbortSignal) =>
  request<{ data: string[] }>("/departments", { signal }).then((r) => r.data);
