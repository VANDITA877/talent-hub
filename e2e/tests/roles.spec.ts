import { expect, test } from "../support/fixtures";
import { VIEWER_STATE } from "../support/env";

test.describe("viewer", () => {
  test.use({ storageState: VIEWER_STATE });

  test("can see the list but not Add, Edit or Delete", async ({ page, listPage }) => {
    await listPage.goto();
    await expect(listPage.rows).toHaveCount(20);
    await expect(page.getByRole("banner")).toContainText("Viewer User");
    await expect(listPage.addButton).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^Edit / })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Delete / })).toHaveCount(0);
  });

  test("typing the add URL shows a no-access page", async ({ page }) => {
    await page.goto("/employees/new");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("You don't have access to this page");
  });

  test("typing an edit URL shows a no-access page", async ({ page, api }) => {
    const employee = await api.createEmployee();
    await page.goto(`/employees/${employee.id}/edit`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("You don't have access to this page");
  });

  // The UI hiding buttons is not security. The API must refuse too.
  test("API refuses writes from a viewer with 403", async ({ page, api }) => {
    const employee = await api.createEmployee();
    await page.goto("/employees"); // page.request shares the browser's (viewer) cookie

    const patch = await page.request.patch(`/api/employees/${employee.id}`, { data: { jobTitle: "Hacked" } });
    const del = await page.request.delete(`/api/employees/${employee.id}`);
    const post = await page.request.post("/api/employees", { data: {} });

    for (const res of [patch, del, post]) {
      expect(res.status()).toBe(403);
      expect((await res.json()).error.code).toBe("FORBIDDEN");
    }
    expect((await (await api.getEmployee(employee.id)).json()).jobTitle).toBe(employee.jobTitle);
  });
});
