import { expect, test } from "../support/fixtures";

test.describe("delete employee", () => {
  test("Escape and Cancel close the dialog without deleting", async ({ page, api, listPage }) => {
    const employee = await api.createEmployee();
    const name = `${employee.firstName} ${employee.lastName}`;
    await listPage.goto(`?q=${employee.email}`);

    await listPage.deleteButton(name).click();
    await expect(listPage.deleteDialog).toContainText(name);
    // The safe choice has focus, so pressing Enter by reflex does not delete.
    await expect(listPage.deleteDialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(listPage.deleteDialog).toBeHidden();

    await listPage.deleteButton(name).click();
    await listPage.deleteDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(listPage.deleteDialog).toBeHidden();

    await expect(listPage.rows).toHaveCount(1);
    expect((await api.getEmployee(employee.id)).status()).toBe(200);
  });

  test("confirming deletes the employee", async ({ page, api, listPage }) => {
    const employee = await api.createEmployee();
    const name = `${employee.firstName} ${employee.lastName}`;
    await listPage.goto(`?q=${employee.email}`);

    await listPage.delete(name);

    await expect(page.getByText(`Deleted ${name}.`)).toBeVisible();
    await expect(listPage.emptyState).toContainText("No employees match your filters");
    expect((await api.getEmployee(employee.id)).status()).toBe(404);
  });

  test("deleting the only person on the last page moves back a page", async ({ page, api, listPage }) => {
    const people = await api.createEmployees(21);
    const last = people.at(-1)!; // sorted by last name, the 21st is alone on page 2
    await listPage.goto(`?department=${encodeURIComponent(last.department)}&page=2`);
    await expect(listPage.rows).toHaveCount(1);

    await listPage.delete(`${last.firstName} ${last.lastName}`);

    await expect(page).not.toHaveURL(/page=/);
    await expect(listPage.rows).toHaveCount(20);
    await expect(listPage.summary).toHaveText("Showing 1–20 of 20");
  });

  test("already deleted by someone else: says so and refreshes", async ({ page, api, listPage }) => {
    const employee = await api.createEmployee();
    const name = `${employee.firstName} ${employee.lastName}`;
    await listPage.goto(`?q=${employee.email}`);
    await expect(listPage.rows).toHaveCount(1);
    expect((await api.request.delete(`employees/${employee.id}`)).status()).toBe(204);

    await listPage.delete(name);

    await expect(page.getByText(`${name} was already deleted.`)).toBeVisible();
    await expect(listPage.emptyState).toBeVisible();
  });
});
