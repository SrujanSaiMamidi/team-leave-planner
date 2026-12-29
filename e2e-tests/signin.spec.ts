import { test, expect, type Page } from "@playwright/test";

const EMAIL = process.env.E2E_SIGNIN_EMAIL ?? "";
const PASSWORD = process.env.E2E_SIGNIN_PASSWORD ?? "";

async function fillSignIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a correct sign-in opens the home page [R1.1]", async ({ page }) => {
  await page.goto("/login");
  await fillSignIn(page, EMAIL, PASSWORD);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Welcome, Ada Okafor" })).toBeVisible();
});

test("a wrong password is refused on the sign-in page [R1.2]", async ({ page }) => {
  await page.goto("/login");
  await fillSignIn(page, EMAIL, "not-the-password");
  await expect(page.getByRole("alert")).toHaveText("Email or password is incorrect");
  await expect(page).toHaveURL("/login");
});

test("sign out ends the session and shows the sign-in page [R1.3]", async ({ page }) => {
  await page.goto("/login");
  await fillSignIn(page, EMAIL, PASSWORD);
  await expect(page.getByRole("heading", { name: "Welcome, Ada Okafor" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  await expect(page.getByLabel("Email")).toBeVisible();
});
