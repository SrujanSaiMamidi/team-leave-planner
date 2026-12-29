import { test, expect, type Page } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";

const ADMIN = { email: "admin@test.com", password: "Guest@123" };
const MEMBER = { email: "member@test.com", name: "Test Member" };

function dbFile(): string {
  return process.env.BOLT_DATABASE_FILE ?? "./data.db";
}

// Puts the test member's allowance back to the seeded value and removes people
// the tests added, so the next run starts from the same data.
test.afterEach(() => {
  const db = new DatabaseSync(dbFile());
  try {
    db.prepare("UPDATE people SET allowance_days = 25 WHERE email = ?").run(MEMBER.email);
    db.prepare("DELETE FROM people WHERE email LIKE 'e2e-admin-%'").run();
  } finally {
    db.close();
  }
});

async function signIn(page: Page, account: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
}

async function fillNewPerson(page: Page, email: string) {
  await page.getByLabel("Name").fill("E2E Admin Added");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Team").fill("Platform");
  await page.getByLabel("Yearly allowance (days)").fill("24");
}

test("an admin adds a person and they appear in the people list [R7.1]", async ({ page }) => {
  const email = `e2e-admin-${Date.now()}@test.com`;
  await signIn(page, ADMIN);
  await page.goto("/admin");

  await fillNewPerson(page, email);
  await page.getByRole("button", { name: "Add person" }).click();

  await expect(page.getByRole("status")).toContainText("E2E Admin Added was added.");
  await expect(page.locator("tr", { hasText: email })).toBeVisible();
});

test("a duplicate email is refused [R7.2]", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto("/admin");

  await fillNewPerson(page, MEMBER.email);
  await page.getByRole("button", { name: "Add person" }).click();

  await expect(page.getByRole("alert")).toHaveText("That email is already in use");
});

test("changing an allowance updates days left [R7.3]", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto("/admin");

  const row = page.locator("tr", { hasText: MEMBER.email });
  await expect(row.getByLabel(`Allowance for ${MEMBER.name}`)).toHaveValue("25");
  await row.getByLabel(`Allowance for ${MEMBER.name}`).fill("30");
  await row.getByRole("button", { name: "Save" }).click();

  await page.reload();
  const reloaded = page.locator("tr", { hasText: MEMBER.email });
  await expect(reloaded.getByLabel(`Allowance for ${MEMBER.name}`)).toHaveValue("30");
  // Days left = new allowance minus used and pending days in the same row.
  const used = Number(await reloaded.locator("td").nth(4).innerText());
  const pending = Number(await reloaded.locator("td").nth(5).innerText());
  await expect(reloaded.locator("td").nth(6)).toHaveText(String(30 - used - pending));
});
