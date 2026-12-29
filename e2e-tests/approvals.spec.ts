import { test, expect, type Page } from "@playwright/test";
import { TEST_TAG, insertPending, removeTestLeave } from "./support/leaveDb";

const MANAGER = { email: "manager@test.com", password: "Guest@123" };
const MEMBER = { email: "member@test.com", password: "Guest@123" };

// Each test writes its own pending rows and removes them afterwards.
test.afterEach(async () => {
  await removeTestLeave(MEMBER.email);
  await removeTestLeave(MANAGER.email);
});

async function signIn(page: Page, account: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
}

// The rows the tests wrote, found by their tag in the reason.
function testRows(page: Page) {
  return page.locator("li", { hasText: TEST_TAG });
}

test("approving a request removes it from the queue [R5.1]", async ({ page }) => {
  await insertPending(MEMBER.email, "2031-06-02", "2031-06-04");
  await signIn(page, MANAGER);
  await page.goto("/approvals");

  const row = testRows(page).first();
  await expect(row).toContainText("Test Member");
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(testRows(page).filter({ hasText: "Test Member" })).toHaveCount(0);
});

test("declining with a note removes the request from the queue [R5.2]", async ({ page }) => {
  await insertPending(MEMBER.email, "2031-06-09", "2031-06-10");
  await signIn(page, MANAGER);
  await page.goto("/approvals");

  const row = testRows(page).first();
  await expect(row).toContainText("Test Member");
  await row.getByRole("button", { name: "Decline" }).click();
  const confirm = row.getByRole("button", { name: "Confirm decline" });
  await expect(confirm).toBeDisabled();
  await row.getByLabel("Note for Test Member").fill("Team cover is needed that week");
  await confirm.click();
  await expect(testRows(page)).toHaveCount(0);
});

test("a manager's own request is shown as not approvable by them [R5.3]", async ({ page }) => {
  await insertPending(MANAGER.email, "2031-06-16", "2031-06-17");
  await signIn(page, MANAGER);
  await page.goto("/approvals");

  const row = testRows(page).first();
  await expect(row).toContainText("Test Manager");
  await expect(row).toContainText("Your own request");
  await expect(row.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await expect(row.getByRole("button", { name: "Decline" })).toHaveCount(0);
});

test("an empty queue says no requests are waiting [R5.4]", async ({ page }) => {
  await signIn(page, MANAGER);
  // Answer the queue request with an empty list, so the empty state shows whatever
  // the shared sample data holds. The page itself still loads normally.
  // Answer the page's own GET to /api/approvals with an empty list, inside the page.
  await page.addInitScript(() => {
    const realFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
      if (method === "GET" && new URL(url, window.location.href).pathname === "/api/approvals") {
        return Promise.resolve(
          new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } }),
        );
      }
      return realFetch(input, init);
    };
  });
  await page.goto("/approvals");
  await expect(page.getByText("No requests waiting for you")).toBeVisible({ timeout: 15000 });
});
