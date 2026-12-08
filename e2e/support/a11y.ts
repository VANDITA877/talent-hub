import AxeBuilder from "@axe-core/playwright";
import type { Page, TestInfo } from "@playwright/test";
import { expect } from "@playwright/test";

// The WCAG 2.2 level A and AA rules: the level most accessibility laws and contracts ask for.
const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// Serious and critical issues block people (no label on an input, text too faint to read).
// They fail the test. Moderate and minor ones are reported as warnings to fix, not blockers.
const BLOCKING = new Set(["serious", "critical"]);

type Violation = Awaited<ReturnType<AxeBuilder["analyze"]>>["violations"][number];

// One readable line per problem and element, so the failure says what to fix and where.
const describe = (violations: Violation[]) =>
  violations
    .flatMap((v) => v.nodes.map((n) => `[${v.impact}] ${v.id}: ${v.help}\n    at ${n.target.join(" ")}\n    ${v.helpUrl}`))
    .join("\n");

export class A11y {
  constructor(
    private page: Page,
    private testInfo: TestInfo,
  ) {}

  // Scans the page as it is right now: call it after the state to check is on screen.
  async check(state: string) {
    const results = await new AxeBuilder({ page: this.page }).withTags(WCAG_AA).analyze();

    // The full axe report goes into the HTML test report, passing or not.
    await this.testInfo.attach(`axe: ${state}`, { body: JSON.stringify(results, null, 2), contentType: "application/json" });

    const blocking = results.violations.filter((v) => BLOCKING.has(v.impact ?? ""));
    const warnings = results.violations.filter((v) => !BLOCKING.has(v.impact ?? ""));
    if (warnings.length) {
      this.testInfo.annotations.push({ type: "a11y warning", description: `${state}\n${describe(warnings)}` });
    }
    expect(blocking, `Accessibility problems on "${state}":\n${describe(blocking)}`).toEqual([]);
  }
}
