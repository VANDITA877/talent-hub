import type { Locator, Page } from "@playwright/test";

export class LoginPage {
  readonly heading: Locator;
  readonly email: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly formError: Locator;
  readonly sessionEndedNotice: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole("heading", { name: "Log in to TalentHub" });
    this.email = page.getByLabel("Email");
    this.password = page.getByLabel("Password");
    this.submit = page.getByRole("button", { name: "Log in" });
    this.formError = page.locator(".form-error");
    this.sessionEndedNotice = page.getByText("Your session has ended. Please log in again.");
  }

  async goto() {
    await this.page.goto("/login");
  }

  async login(email: string, password: string) {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }
}
