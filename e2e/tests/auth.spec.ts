import { expect, test } from "../support/fixtures";
import { NO_LOGIN, USERS } from "../support/env";

test.describe("logged out", () => {
  test.use({ storageState: NO_LOGIN });

  test("redirects to login, then back to the page asked for", async ({ page, loginPage, listPage }) => {
    await listPage.goto("?q=sharma&status=active");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page).toHaveTitle("Log in · TalentHub");

    await loginPage.login(USERS.admin.email, USERS.admin.password);

    await expect(page).toHaveURL(/\/employees\?q=sharma&status=active$/);
    await expect(listPage.search).toHaveValue("sharma");
  });

  test("wrong password shows one generic message", async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.login(USERS.admin.email, "not-the-password");
    await expect(loginPage.formError).toHaveText("Email or password is incorrect");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("unknown email gets the same message (no account enumeration)", async ({ loginPage }) => {
    await loginPage.goto();
    await loginPage.login("nobody@talenthub.dev", "whatever-password");
    await expect(loginPage.formError).toHaveText("Email or password is incorrect");
  });

  test("empty form shows field errors from the API", async ({ loginPage }) => {
    await loginPage.goto();
    await loginPage.submit.click();
    await expect(loginPage.email).toHaveAttribute("aria-invalid", "true");
    await expect(loginPage.password).toHaveAttribute("aria-invalid", "true");
  });

  test("session cookie is HttpOnly and SameSite=Lax", async ({ page, context, loginPage }) => {
    await loginPage.goto();
    await loginPage.login(USERS.viewer.email, USERS.viewer.password);
    await expect(page).toHaveURL(/\/employees$/);

    const session = (await context.cookies()).find((c) => c.name === "th_session");
    expect(session).toMatchObject({ httpOnly: true, sameSite: "Lax" });
    // HttpOnly means page JavaScript (and so an injected script) cannot read it.
    expect(await page.evaluate(() => document.cookie)).not.toContain("th_session");
  });

  // These two end their session, so they log in themselves instead of using the shared one.
  test("logout ends the session; back button stays logged out", async ({ page, context, loginPage, listPage }) => {
    await loginPage.goto();
    await loginPage.login(USERS.admin.email, USERS.admin.password);
    await expect(page).toHaveURL(/\/employees$/);
    // A separate history entry to go "back" to (login and logout replace theirs).
    await listPage.goto("?q=sharma");
    await expect(listPage.rows).toHaveCount(2);

    await page.getByRole("button", { name: "Log out" }).click();

    await expect(page).toHaveURL(/\/login$/);
    expect((await context.cookies()).some((c) => c.name === "th_session")).toBe(false);
    await page.goBack();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("session ended elsewhere: explains, then returns after login", async ({ page, context, playwright, baseURL, loginPage, listPage }) => {
    await loginPage.goto();
    await loginPage.login(USERS.admin.email, USERS.admin.password);
    await expect(page).toHaveURL(/\/employees$/); // wait: navigating now would cut the login off
    await listPage.goto("?department=HR");
    await expect(listPage.rows).toHaveCount(8);

    // Simulate the session ending on the server (expiry, logout on another device).
    const token = (await context.cookies()).find((c) => c.name === "th_session")!.value;
    const other = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { cookie: `th_session=${token}` } });
    expect((await other.post("/api/auth/logout")).status()).toBe(204);
    await other.dispose();

    await listPage.status.selectOption("inactive"); // the next request gets 401

    await expect(page).toHaveURL(/\/login$/);
    await expect(loginPage.sessionEndedNotice).toBeVisible();
    await loginPage.login(USERS.admin.email, USERS.admin.password);
    await expect(page).toHaveURL(/department=HR&status=inactive/);
    await expect(listPage.rows).toHaveCount(2);
  });
});

test("logged-in user opening /login goes to employees", async ({ page }) => {
  await page.goto("/login");
  await expect(page).toHaveURL(/\/employees$/);
});

test("header shows who is logged in", async ({ page }) => {
  await page.goto("/employees");
  await expect(page.getByRole("banner")).toContainText(USERS.admin.name);
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
});
