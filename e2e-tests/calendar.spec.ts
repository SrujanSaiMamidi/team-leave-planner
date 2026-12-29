import { test, expect, type Page } from "@playwright/test";
import { TEST_TAG, insertApproved, removeTestLeave } from "./support/leaveDb";

const MEMBER = { email: "member@test.com", password: "Guest@123", name: "Test Member" };
const SOFIA = { email: "sofia.rossi@northwind.example", name: "Sofia Rossi" };

// Dates in the current month, so the calendar opens on a month with leave in it.
const now = new Date();
const year = now.getFullYear();
const mm = String(now.getMonth() + 1).padStart(2, "0");

test.afterEach(async () => {
  await removeTestLeave(MEMBER.email);
  await removeTestLeave(SOFIA.email);
});

async function signIn(page: Page, account: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
}

test("approved leave shows as a bar under the person's name [R6.1]", async ({ page }) => {
  await insertApproved(MEMBER.email, `${year}-${mm}-03`, `${year}-${mm}-05`);
  await signIn(page, MEMBER);
  await page.goto("/calendar");

  await expect(page.getByRole("cell", { name: `${MEMBER.name} away 3 ${monthShort()} to 5 ${monthShort()}` })).toBeVisible();
  await expect(page.getByRole("cell", { name: MEMBER.name, exact: true })).toBeVisible();
});

test("the calendar never shows the reason of a leave [R6.2]", async ({ page }) => {
  await insertApproved(MEMBER.email, `${year}-${mm}-03`, `${year}-${mm}-05`);
  await signIn(page, MEMBER);
  await page.goto("/calendar");

  await expect(page.getByRole("cell", { name: new RegExp(`${MEMBER.name} away`) })).toBeVisible();
  await expect(page.getByText(TEST_TAG)).toHaveCount(0);
});

test("picking another team shows that team's approved leave [R6.3]", async ({ page }) => {
  await insertApproved(MEMBER.email, `${year}-${mm}-03`, `${year}-${mm}-05`);
  await insertApproved(SOFIA.email, `${year}-${mm}-10`, `${year}-${mm}-11`);
  await signIn(page, MEMBER);
  await page.goto("/calendar");
  await expect(page.getByRole("cell", { name: new RegExp(`${MEMBER.name} away`) })).toBeVisible();

  await page.getByLabel("Team").selectOption("Customer Success");
  await expect(page.getByRole("cell", { name: new RegExp(`${SOFIA.name} away`) })).toBeVisible();
  await expect(page.getByRole("cell", { name: new RegExp(`${MEMBER.name} away`) })).toHaveCount(0);
});

test("a month with no approved leave says nobody is away [R6.4]", async ({ page }) => {
  await signIn(page, MEMBER);
  await page.goto("/calendar");
  // Go back far enough that no sample or test leave falls in the month.
  for (let i = 0; i < 120; i++) await page.getByRole("button", { name: "Previous month" }).click();

  await expect(page.getByText("Nobody is away this month")).toBeVisible({ timeout: 15000 });
});

function monthShort(): string {
  return new Date(Date.UTC(year, now.getMonth(), 1)).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
}
