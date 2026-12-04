import { expect, test } from "../support/fixtures";

test.describe("pagination", () => {
  test("pages through 25 employees, 20 at a time", async ({ page, api, listPage }) => {
    const people = await api.createEmployees(25);
    const department = people[0].department;
    await listPage.goto(`?department=${encodeURIComponent(department)}`);

    await expect(listPage.rows).toHaveCount(20);
    await expect(listPage.summary).toHaveText("Showing 1–20 of 25");
    await expect(listPage.previous).toBeDisabled();

    await listPage.next.click();
    await expect(page).toHaveURL(/page=2/);
    await expect(listPage.rows).toHaveCount(5);
    await expect(listPage.summary).toHaveText("Showing 21–25 of 25");
    await expect(listPage.next).toBeDisabled();

    await listPage.previous.click();
    await expect(listPage.summary).toHaveText("Showing 1–20 of 25");
  });

  test("pages never repeat or skip anyone", async ({ api, listPage }) => {
    const people = await api.createEmployees(25);
    await listPage.goto(`?department=${encodeURIComponent(people[0].department)}`);
    await expect(listPage.rows).toHaveCount(20);
    const page1 = await listPage.names();
    await listPage.next.click();
    await expect(listPage.rows).toHaveCount(5);
    const page2 = await listPage.names();

    const seen = [...page1, ...page2];
    expect(new Set(seen).size).toBe(25);
    expect(seen.sort()).toEqual(people.map((p) => `${p.firstName} ${p.lastName}`).sort());
  });

  test("a page past the end jumps to the last page", async ({ page, api, listPage }) => {
    const people = await api.createEmployees(21);
    await listPage.goto(`?department=${encodeURIComponent(people[0].department)}&page=99`);
    await expect(listPage.summary).toHaveText("Showing 21–21 of 21");
    await expect(page).toHaveURL(/page=2/);
  });

  test("changing a filter goes back to page 1", async ({ page, listPage }) => {
    await listPage.goto("?page=2");
    await expect(listPage.summary).toHaveText(/^Showing 21–/);
    await listPage.status.selectOption("active");
    await expect(page).not.toHaveURL(/page=/);
    await expect(listPage.summary).toHaveText(/^Showing 1–20 of/);
  });
});
