import { expect, test } from "../support/fixtures";

// Failures are simulated by intercepting the browser's requests, so no real service is stopped.
test.describe("when the API is unavailable", () => {
  test("network failure: clear message, Try again recovers", async ({ page, listPage }) => {
    await page.route(/\/api\/employees\?/, (route) => route.abort("connectionrefused"));
    await listPage.goto();

    await expect(page.getByRole("heading", { name: "Couldn't load employees" })).toBeVisible({ timeout: 15_000 });
    await expect(listPage.loadError).toContainText("Can't reach the server");

    await page.unroute(/\/api\/employees\?/);
    await listPage.tryAgain.click();
    await expect(listPage.rows).toHaveCount(20);
  });

  test("proxy error (502): says the server isn't responding", async ({ page, listPage }) => {
    await page.route(/\/api\/employees\?/, (route) => route.fulfill({ status: 502, body: "Bad Gateway" }));
    await listPage.goto();
    await expect(listPage.loadError).toContainText("The server isn't responding", { timeout: 15_000 });
  });

  test("4xx errors are not retried", async ({ page, listPage }) => {
    let calls = 0;
    await page.route(/\/api\/employees\?/, (route) => {
      calls++;
      return route.fulfill({ status: 400, json: { error: { code: "VALIDATION_ERROR", message: "Bad query" } } });
    });
    await listPage.goto();
    await expect(listPage.loadError).toContainText("Bad query");
    expect(calls).toBe(1);
  });

  test("a failed save keeps the form and what was typed", async ({ page, api, formPage }) => {
    const employee = await api.createEmployee();
    await page.goto(`/employees/${employee.id}/edit`);
    await page.route("**/api/employees/*", (route) =>
      route.request().method() === "PATCH" ? route.abort("connectionrefused") : route.continue(),
    );
    await formPage.field("jobTitle").fill("Unsaved Title");
    await formPage.submitButton("Save changes").click();

    await expect(formPage.formError).toContainText("Can't reach the server");
    await expect(formPage.field("jobTitle")).toHaveValue("Unsaved Title");
  });
});
