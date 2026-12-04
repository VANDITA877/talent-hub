import type { Locator, Page } from "@playwright/test";

// Locators use roles and labels (what a user or screen reader sees), not CSS classes,
// so a styling change does not break the tests. CSS is used only where there is no role.
export class EmployeeListPage {
  readonly heading: Locator;
  readonly search: Locator;
  readonly department: Locator;
  readonly status: Locator;
  readonly clearFilters: Locator;
  readonly addButton: Locator;
  readonly table: Locator;
  readonly rows: Locator;
  readonly notice: Locator;
  readonly pagination: Locator;
  readonly summary: Locator;
  readonly previous: Locator;
  readonly next: Locator;
  readonly emptyState: Locator;
  readonly loadError: Locator;
  readonly tryAgain: Locator;
  readonly deleteDialog: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole("heading", { name: "Employees", level: 1 });
    this.search = page.getByLabel("Search");
    this.department = page.getByLabel("Department");
    this.status = page.getByLabel("Status");
    this.clearFilters = page.getByRole("button", { name: "Clear filters" });
    this.addButton = page.getByRole("link", { name: "Add employee" });
    this.table = page.getByRole("table");
    this.rows = this.table.locator("tbody tr");
    this.notice = page.getByRole("status").filter({ hasText: /\S/ });
    this.pagination = page.getByRole("navigation", { name: "Pagination" });
    this.summary = this.pagination.locator("p");
    this.previous = page.getByRole("button", { name: "Previous" });
    this.next = page.getByRole("button", { name: "Next" });
    this.emptyState = page.locator(".empty-state");
    this.loadError = page.getByRole("alert");
    this.tryAgain = page.getByRole("button", { name: "Try again" });
    this.deleteDialog = page.getByRole("dialog", { name: "Delete employee?" });
  }

  async goto(query = "") {
    await this.page.goto(`/employees${query}`);
  }

  row(text: string) {
    return this.rows.filter({ hasText: text });
  }

  // Names in the first column (a <th scope="row">).
  names() {
    return this.rows.locator("th").allInnerTexts();
  }

  sortButton(column: string) {
    return this.table.getByRole("button", { name: column });
  }

  // The inner locator of `has` is searched inside each header cell, so it must not start at the table.
  columnHeader(column: string) {
    return this.table.getByRole("columnheader").filter({ has: this.page.getByRole("button", { name: column }) });
  }

  editLink(fullName: string) {
    return this.page.getByRole("link", { name: `Edit ${fullName}` });
  }

  deleteButton(fullName: string) {
    return this.page.getByRole("button", { name: `Delete ${fullName}` });
  }

  async delete(fullName: string) {
    await this.deleteButton(fullName).click();
    await this.deleteDialog.getByRole("button", { name: "Delete" }).click();
  }
}
