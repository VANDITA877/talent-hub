import { expect, test } from "../support/fixtures";

// These tests read the fixed seed data. Other tests only add employees in their own
// "E2E ..." departments with "Zz..." last names, so these numbers never change under them.

test("sorted by last name, then first name, by default", async ({ page, listPage }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/employees$/);
  await expect(page).toHaveTitle("Employees · TalentHub");
  await expect(listPage.rows).toHaveCount(20);
  expect((await listPage.names()).slice(0, 2)).toEqual(["Ananya Agarwal", "Kunal Agarwal"]);
  await expect(listPage.columnHeader("Name")).toHaveAttribute("aria-sort", "ascending");
});

test.describe("search", () => {
  test("matches last name, ignoring case, and updates the URL", async ({ page, listPage }) => {
    await listPage.goto();
    await listPage.search.fill("SHARMA");
    await expect(page).toHaveURL(/q=SHARMA/);
    await expect(listPage.rows).toHaveCount(2);
    for (const name of await listPage.names()) expect(name).toContain("Sharma");
  });

  test("matches a full name", async ({ listPage }) => {
    await listPage.goto();
    await listPage.search.fill("Divya D'Souza");
    await expect(listPage.rows).toHaveCount(1);
  });

  test("handles an apostrophe (D'Souza)", async ({ listPage }) => {
    await listPage.goto();
    await listPage.search.fill("d'souza");
    await expect(listPage.rows).toHaveCount(2);
  });

  test("matches email", async ({ listPage }) => {
    await listPage.goto();
    await listPage.search.fill("aarav.sharma@");
    await expect(listPage.rows).toHaveCount(1);
  });

  test("fast typing: only the final text counts", async ({ page, listPage }) => {
    await listPage.goto();
    await listPage.search.pressSequentially("kapoor", { delay: 25 });
    await expect(page).toHaveURL(/q=kapoor$/);
    await expect(listPage.rows.first()).toContainText("Kapoor");
    for (const name of await listPage.names()) expect(name).toContain("Kapoor");
  });

  test("no matches shows an empty state with Clear filters", async ({ listPage }) => {
    await listPage.goto("?q=no-such-person-anywhere");
    await expect(listPage.emptyState).toContainText("No employees match your filters");
    await listPage.clearFilters.click();
    await expect(listPage.rows).toHaveCount(20);
    await expect(listPage.search).toHaveValue("");
  });
});

test.describe("filters", () => {
  test("department and status combine; back button undoes the last one", async ({ page, listPage }) => {
    await listPage.goto();
    await listPage.department.selectOption("HR");
    await expect(listPage.rows).toHaveCount(8);
    await listPage.status.selectOption("inactive");
    await expect(listPage.rows).toHaveCount(2);
    await expect(page).toHaveURL(/department=HR&status=inactive/);

    await page.goBack();

    await expect(listPage.status).toHaveValue("");
    await expect(listPage.rows).toHaveCount(8);
  });

  test("a filtered link opens with the same filters", async ({ listPage }) => {
    await listPage.goto("?department=HR&status=inactive");
    await expect(listPage.department).toHaveValue("HR");
    await expect(listPage.status).toHaveValue("inactive");
    await expect(listPage.rows).toHaveCount(2);
  });
});

test.describe("sorting", () => {
  test("clicking a header sorts, clicking again reverses", async ({ page, listPage }) => {
    await listPage.goto();
    await listPage.sortButton("Hire date").click();
    await expect(page).toHaveURL(/sort=hireDate/);
    await expect(listPage.columnHeader("Hire date")).toHaveAttribute("aria-sort", "ascending");
    await expect(listPage.rows.first().locator("time")).toHaveText("15 Jan 2018");

    await listPage.sortButton("Hire date").click();
    await expect(listPage.columnHeader("Hire date")).toHaveAttribute("aria-sort", "descending");
    await expect(listPage.rows.first().locator("time")).toHaveText("24 Feb 2025");
    await expect(listPage.columnHeader("Name")).not.toHaveAttribute("aria-sort");
  });

  test("invalid URL values fall back to defaults instead of an error", async ({ listPage }) => {
    await listPage.goto("?sort=salary&order=sideways&status=fired&page=-3");
    await expect(listPage.rows).toHaveCount(20);
    expect((await listPage.names())[0]).toBe("Ananya Agarwal");
  });
});

test.describe("dates", () => {
  // West of UTC, a naive new Date("2018-01-15") shows the 14th.
  test.use({ timezoneId: "America/Los_Angeles" });

  test("hire date shows the same day in any timezone", async ({ listPage }) => {
    await listPage.goto("?q=aarav.sharma");
    await expect(listPage.rows.first().locator("time")).toHaveText("15 Jan 2018");
    await expect(listPage.rows.first().locator("time")).toHaveAttribute("datetime", "2018-01-15");
  });
});
