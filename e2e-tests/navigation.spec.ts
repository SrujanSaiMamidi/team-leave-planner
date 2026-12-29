import { test, expect, type Page } from "@playwright/test";

const MEMBER = { email: "member@test.com", password: "Guest@123" };
const MANAGER = { email: "manager@test.com", password: "Guest@123" };
const ADMIN = { email: "admin@test.com", password: "Guest@123" };

async function signIn(page: Page, account: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
}

test("a member sees calendar and leave links but not approvals or people [R1.1]", async ({ page }) => {
  await signIn(page, MEMBER);
  const nav = page.locator("body");
  await expect(nav.getByRole("link", { name: "My leave" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Team calendar" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Approvals" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "People" })).toHaveCount(0);
});

test("a manager sees the approvals link [R5.1]", async ({ page }) => {
  await signIn(page, MANAGER);
  await expect(page.getByRole("link", { name: "Approvals" })).toBeVisible();
  await expect(page.getByRole("link", { name: "People" })).toHaveCount(0);
});

test("an admin sees the people link and it opens the people page [R7.1]", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.getByRole("link", { name: "People" }).click();
  await expect(page).toHaveURL("/admin");
  await expect(page.getByRole("heading", { name: "People and allowances" })).toBeVisible();
});

test("after sign out, opening a page sends the visitor to sign in [R1.3]", async ({ page }) => {
  await signIn(page, MEMBER);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/my-leave");
  await expect(page).toHaveURL("/login");
  await expect(page.getByLabel("Email")).toBeVisible();
});

test("the team calendar link opens the calendar [R6.1]", async ({ page }) => {
  await signIn(page, MEMBER);
  await page.getByRole("link", { name: "Team calendar" }).click();
  await expect(page).toHaveURL("/calendar");
  await expect(page.getByRole("heading", { name: "Team calendar" })).toBeVisible();
});
