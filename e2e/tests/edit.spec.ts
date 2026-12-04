import { expect, test } from "../support/fixtures";

test.describe("edit employee", () => {
  test("form opens filled in; saving sends only the changed field", async ({ page, api, listPage, formPage }) => {
    const employee = await api.createEmployee();
    const name = `${employee.firstName} ${employee.lastName}`;
    await listPage.goto(`?department=${encodeURIComponent(employee.department)}`);
    await listPage.editLink(name).click();

    await expect(formPage.heading).toHaveText(`Edit ${name}`);
    await expect(formPage.field("email")).toHaveValue(employee.email);
    await expect(formPage.field("hireDate")).toHaveValue(employee.hireDate);

    await formPage.field("jobTitle").fill("Senior QA Engineer");
    const [request] = await Promise.all([
      page.waitForRequest((r) => r.method() === "PATCH"),
      formPage.submitButton("Save changes").click(),
    ]);

    // Only what changed: sending the whole form could overwrite someone else's edit.
    expect(request.postDataJSON()).toEqual({ jobTitle: "Senior QA Engineer" });
    await expect(page.getByText(`Saved changes to ${name}.`)).toBeVisible();
    await expect(page).toHaveURL(/department=/); // back to the list it came from
    await expect(listPage.row(employee.email)).toContainText("Senior QA Engineer");
  });

  test("saving without changes sends no request", async ({ page, api, formPage }) => {
    const employee = await api.createEmployee();
    let patches = 0;
    page.on("request", (r) => r.method() === "PATCH" && patches++);
    await page.goto(`/employees/${employee.id}/edit`);
    await expect(formPage.field("email")).toHaveValue(employee.email);

    await formPage.submitButton("Save changes").click();

    await expect(page.getByText("No changes to save.")).toBeVisible();
    expect(patches).toBe(0);
  });

  test("a name of only spaces is rejected", async ({ page, api, formPage }) => {
    const employee = await api.createEmployee();
    await page.goto(`/employees/${employee.id}/edit`);
    await formPage.field("firstName").fill("   ");
    await formPage.submitButton("Save changes").click();

    await expect(formPage.errorFor("firstName")).toHaveText("Required");
    await expect(formPage.field("firstName")).toBeFocused();
    expect((await (await api.getEmployee(employee.id)).json()).firstName).toBe(employee.firstName);
  });

  test("changing to another employee's email is refused", async ({ page, api, formPage }) => {
    const employee = await api.createEmployee();
    await page.goto(`/employees/${employee.id}/edit`);
    await formPage.field("email").fill("divya.dsouza@talenthub.dev");
    await formPage.submitButton("Save changes").click();
    await expect(formPage.errorFor("email")).toHaveText("An employee with this email already exists");
  });

  test("status change shows in the list", async ({ page, api, listPage, formPage }) => {
    const employee = await api.createEmployee();
    await page.goto(`/employees/${employee.id}/edit`);
    await formPage.fill({ status: "inactive" });
    await formPage.submitButton("Save changes").click();
    await listPage.search.fill(employee.email);
    await expect(listPage.row(employee.email)).toContainText("Inactive");
  });

  for (const [label, id] of [
    ["unknown id", "00000000-0000-4000-8000-000000000000"],
    ["malformed id", "not-a-real-id"],
  ]) {
    test(`${label} shows "Employee not found"`, async ({ page }) => {
      await page.goto(`/employees/${id}/edit`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Employee not found");
      await expect(page.getByRole("link", { name: "Back to employees" })).toBeVisible();
    });
  }
});
