import type { Locator, Page } from "@playwright/test";
import type { EmployeeInput } from "../support/data";

const LABELS: Record<keyof EmployeeInput, string> = {
  firstName: "First name",
  lastName: "Last name",
  email: "Email",
  department: "Department",
  jobTitle: "Job title",
  status: "Status",
  hireDate: "Hire date",
};

// The same form is used for "Add employee" and "Edit ...".
export class EmployeeFormPage {
  readonly heading: Locator;
  readonly formError: Locator;
  readonly cancel: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole("heading", { level: 1 });
    this.formError = page.locator(".form-error");
    this.cancel = page.getByRole("link", { name: "Cancel" });
  }

  field(name: keyof EmployeeInput) {
    return this.page.getByLabel(LABELS[name], { exact: true });
  }

  // The error message linked to the field (through aria-describedby in the app).
  errorFor(name: keyof EmployeeInput) {
    return this.page.locator(".field", { has: this.field(name) }).locator(".field-error");
  }

  async fill(values: Partial<EmployeeInput>) {
    for (const [name, value] of Object.entries(values) as [keyof EmployeeInput, string][]) {
      if (name === "status") await this.field(name).selectOption(value);
      else await this.field(name).fill(value);
    }
  }

  submitButton(label: "Add employee" | "Save changes") {
    return this.page.getByRole("button", { name: label });
  }
}
