import { expect, type APIRequestContext } from "@playwright/test";

export interface EmployeeInput {
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  jobTitle: string;
  status: "active" | "inactive";
  hireDate: string;
}

export interface Employee extends EmployeeInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}

// Unique per call, even across parallel workers.
export const uniqueId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// Test data never collides with the seed data or with other tests running at the same time:
// - its own department ("E2E <id>"), so counts in seed departments never change
// - last names starting with "Zz", so they sort after every seed employee
// - hire date inside the seed range, so "newest/oldest first" still shows seed people
export function buildEmployee(overrides: Partial<EmployeeInput> = {}): EmployeeInput {
  const id = uniqueId();
  return {
    firstName: "Test",
    lastName: `Zz${id}`,
    email: `e2e.${id}@e2e.test`,
    department: `E2E ${id}`,
    jobTitle: "QA Engineer",
    status: "active",
    hireDate: "2020-01-01",
    ...overrides,
  };
}

// Arranges test data through the API (fast, no clicking) and removes it afterwards.
export class ApiClient {
  private createdIds = new Set<string>();
  private createdEmails = new Set<string>();

  constructor(readonly request: APIRequestContext) {}

  async createEmployee(overrides: Partial<EmployeeInput> = {}): Promise<Employee> {
    const res = await this.request.post("employees", { data: buildEmployee(overrides) });
    expect(res.status(), await res.text()).toBe(201);
    const employee: Employee = await res.json();
    this.createdIds.add(employee.id);
    return employee;
  }

  // Many employees in one department, e.g. to test pagination.
  async createEmployees(count: number, department = `E2E ${uniqueId()}`): Promise<Employee[]> {
    const created: Employee[] = [];
    for (let i = 0; i < count; i++) {
      created.push(await this.createEmployee({ department, lastName: `Zz${String(i).padStart(3, "0")}${uniqueId()}` }));
    }
    return created;
  }

  getEmployee(id: string) {
    return this.request.get(`employees/${id}`);
  }

  // For employees created through the UI: cleaned up by email at the end of the test.
  trackEmail(email: string) {
    this.createdEmails.add(email.toLowerCase());
  }

  async cleanup() {
    for (const email of this.createdEmails) {
      const res = await this.request.get(`employees?q=${encodeURIComponent(email)}`);
      if (res.ok()) for (const e of (await res.json()).data as Employee[]) this.createdIds.add(e.id);
    }
    for (const id of this.createdIds) {
      const res = await this.request.delete(`employees/${id}`);
      expect([204, 404]).toContain(res.status()); // 404: the test already deleted it
    }
  }
}
