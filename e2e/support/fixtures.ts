import { test as base } from "@playwright/test";
import { EmployeeFormPage } from "../pages/EmployeeFormPage";
import { EmployeeListPage } from "../pages/EmployeeListPage";
import { LoginPage } from "../pages/LoginPage";
import { A11y } from "./a11y";
import { ApiClient } from "./data";
import { ADMIN_STATE } from "./env";

interface Fixtures {
  api: ApiClient;
  loginPage: LoginPage;
  listPage: EmployeeListPage;
  formPage: EmployeeFormPage;
  a11y: A11y;
}

// Tests ask for what they need by name: test("...", async ({ listPage, api }) => ...).
export const test = base.extend<Fixtures>({
  // An admin API client, separate from the browser's login (so a viewer test can still
  // arrange data). Everything it creates is deleted after the test, pass or fail.
  api: async ({ playwright, baseURL }, use) => {
    const request = await playwright.request.newContext({ baseURL: `${baseURL}/api/`, storageState: ADMIN_STATE });
    const api = new ApiClient(request);
    await use(api);
    await api.cleanup();
    await request.dispose();
  },
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  listPage: async ({ page }, use) => use(new EmployeeListPage(page)),
  formPage: async ({ page }, use) => use(new EmployeeFormPage(page)),
  a11y: async ({ page }, use, testInfo) => use(new A11y(page, testInfo)),
});

export { expect } from "@playwright/test";
