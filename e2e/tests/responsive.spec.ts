import { expect, test } from "../support/fixtures";

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 800 } });

  for (const path of ["/employees", "/employees/new"]) {
    test(`${path}: no sideways page scroll`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("the table scrolls inside its own box", async ({ page, listPage }) => {
    await listPage.goto();
    await expect(listPage.rows).toHaveCount(20);
    const box = page.locator(".table-wrap");
    const scrolls = await box.evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(scrolls).toBe(true);
  });
});

test("keyboard: first Tab reaches the skip link", async ({ page, listPage }) => {
  await listPage.goto();
  await expect(listPage.rows.first()).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
});
