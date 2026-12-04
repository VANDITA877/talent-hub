import { expect, test } from "../support/fixtures";
import { buildEmployee } from "../support/data";

test.describe("add employee", () => {
  test("empty form: every field shows its error, focus on the first", async ({ page, formPage }) => {
    await page.goto("/employees/new");
    await expect(page).toHaveTitle("Add employee · TalentHub");
    await formPage.submitButton("Add employee").click();

    for (const field of ["firstName", "lastName", "email", "department", "jobTitle", "hireDate"] as const) {
      await expect(formPage.errorFor(field)).toBeVisible();
      await expect(formPage.field(field)).toHaveAttribute("aria-invalid", "true");
    }
    await expect(formPage.field("firstName")).toBeFocused();
  });

  test("valid employee is saved; back on the list with filters and a message", async ({ page, api, listPage, formPage }) => {
    const employee = buildEmployee({ department: "Sales" });
    api.trackEmail(employee.email);
    await listPage.goto("?department=Sales");
    await listPage.addButton.click();
    await expect(page).toHaveURL(/\/employees\/new$/);

    await formPage.fill(employee);
    await formPage.submitButton("Add employee").click();

    await expect(page).toHaveURL(/\/employees\?department=Sales$/);
    await expect(page.getByText(`Added ${employee.firstName} ${employee.lastName}.`)).toBeVisible();
    await listPage.search.fill(employee.email);
    await expect(listPage.row(employee.email)).toContainText("QA Engineer");

    // The message is for this moment only, not after a refresh.
    await page.reload();
    await expect(page.getByText(`Added ${employee.firstName}`)).toHaveCount(0);
  });

  test("email is saved trimmed and lowercase", async ({ page, api, listPage, formPage }) => {
    const employee = buildEmployee();
    api.trackEmail(employee.email);
    await page.goto("/employees/new");
    await formPage.fill({ ...employee, email: `  ${employee.email.toUpperCase()}  ` });
    await formPage.submitButton("Add employee").click();
    await expect(page).toHaveURL(/\/employees$/);

    await listPage.search.fill(employee.email);
    await expect(listPage.row(employee.email)).toHaveCount(1);
  });

  test("duplicate email (different case) shows an error on the email field", async ({ page, formPage }) => {
    await page.goto("/employees/new");
    await formPage.fill(buildEmployee({ email: "AARAV.SHARMA@talenthub.dev" }));
    await formPage.submitButton("Add employee").click();

    await expect(formPage.errorFor("email")).toHaveText("An employee with this email already exists");
    await expect(formPage.field("email")).toBeFocused();
    await expect(page).toHaveURL(/\/employees\/new$/);
  });

  test("impossible date is rejected", async ({ page, formPage }) => {
    await page.goto("/employees/new");
    await formPage.fill(buildEmployee());
    // The date input itself refuses Feb 30, so send it the way a script would.
    await page.route("**/api/employees", async (route) => {
      const body = { ...route.request().postDataJSON(), hireDate: "2023-02-30" };
      await route.continue({ postData: JSON.stringify(body) });
    });
    await formPage.submitButton("Add employee").click();
    await expect(formPage.errorFor("hireDate")).toBeVisible();
  });

  test("Cancel returns to the list without saving", async ({ page, listPage, formPage }) => {
    await listPage.goto("?q=sharma");
    await listPage.addButton.click();
    await formPage.fill({ firstName: "Not", lastName: "Saved" });
    await formPage.cancel.click();
    await expect(page).toHaveURL(/\/employees\?q=sharma$/);
    await expect(listPage.rows).toHaveCount(2);
  });
});
