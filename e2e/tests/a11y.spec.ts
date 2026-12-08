import { expect, test } from "../support/fixtures";
import { NO_LOGIN, USERS, VIEWER_STATE } from "../support/env";

// axe checks every screen against WCAG 2.2 AA. It catches about a third of accessibility problems
// (missing labels, contrast, ARIA mistakes); the keyboard and focus tests in the other specs
// cover what a scanner can't. Each test scans one state, after it is fully on screen.

test.describe("logged out", () => {
  test.use({ storageState: NO_LOGIN });

  test("login page", async ({ loginPage, a11y }) => {
    await loginPage.goto();
    await expect(loginPage.submit).toBeVisible();
    await a11y.check("login page");
  });

  test("login page with errors", async ({ loginPage, a11y }) => {
    await loginPage.goto();
    await loginPage.submit.click();
    await expect(loginPage.email).toHaveAttribute("aria-invalid", "true");
    await a11y.check("login: empty form errors");

    await loginPage.login(USERS.admin.email, "not-the-password");
    await expect(loginPage.formError).toBeVisible();
    await a11y.check("login: wrong password");
  });
});

test.describe("admin", () => {
  test("employee list", async ({ listPage, a11y }) => {
    await listPage.goto();
    await expect(listPage.rows).toHaveCount(20);
    await a11y.check("employee list");
  });

  test("no results", async ({ listPage, a11y }) => {
    await listPage.goto("?q=nobody-by-this-name");
    await expect(listPage.emptyState).toBeVisible();
    await a11y.check("employee list: no results");
  });

  test("list failed to load", async ({ page, listPage, a11y }) => {
    await page.route(/\/api\/employees\?/, (route) => route.fulfill({ status: 500, json: {} }));
    await listPage.goto();
    await expect(listPage.tryAgain).toBeVisible();
    await a11y.check("employee list: load error");
  });

  test("delete dialog", async ({ api, listPage, a11y }) => {
    const employee = await api.createEmployee();
    await listPage.goto(`?department=${encodeURIComponent(employee.department)}`);
    await listPage.deleteButton(`${employee.firstName} ${employee.lastName}`).click();
    await expect(listPage.deleteDialog).toBeVisible();
    await a11y.check("delete dialog");
  });

  test("add employee form", async ({ page, formPage, a11y }) => {
    await page.goto("/employees/new");
    await expect(formPage.submitButton("Add employee")).toBeVisible();
    await a11y.check("add form");

    await formPage.submitButton("Add employee").click();
    await expect(formPage.errorFor("firstName")).toBeVisible();
    await a11y.check("add form: validation errors");
  });

  test("edit employee form", async ({ page, api, formPage, a11y }) => {
    const employee = await api.createEmployee();
    await page.goto(`/employees/${employee.id}/edit`);
    await expect(formPage.field("firstName")).toHaveValue(employee.firstName);
    await a11y.check("edit form");
  });

  test("page not found", async ({ page, a11y }) => {
    await page.goto("/no-such-page");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await a11y.check("not found page");
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 375, height: 800 } });

    test("employee list", async ({ listPage, a11y }) => {
      await listPage.goto();
      await expect(listPage.rows).toHaveCount(20);
      await a11y.check("employee list (phone)");
    });
  });
});

test.describe("viewer", () => {
  test.use({ storageState: VIEWER_STATE });

  test("read-only employee list", async ({ listPage, a11y }) => {
    await listPage.goto();
    await expect(listPage.rows).toHaveCount(20);
    await expect(listPage.addButton).toHaveCount(0);
    await a11y.check("employee list (viewer)");
  });
});
