import { test, expect, type Page } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";

const MEMBER = { email: "member@test.com", password: "Guest@123" };
const DAY = 86400000;

function freshMonday(): string {
  const weeks = Math.floor(Math.random() * 1000);
  return new Date(Date.UTC(2030, 0, 7) + weeks * 7 * DAY).toISOString().slice(0, 10);
}

function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

async function signInInBrowser(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(MEMBER.email);
  await page.getByLabel("Password").fill(MEMBER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
}

function insertApproved(personEmail: string, startDate: string, endDate: string): void {
  const db = new DatabaseSync(process.env.BOLT_DATABASE_FILE ?? "./data.db");
  try {
    const person = db.prepare("SELECT id FROM people WHERE email = ?").get(personEmail) as { id: number };
    db.prepare(
      "INSERT INTO leave_requests (person_id, start_date, end_date, reason, status) VALUES (?, ?, ?, 'Seeded for test', 'approved')",
    ).run(person.id, startDate, endDate);
  } finally {
    db.close();
  }
}

test("the My leave page shows a loading state while the balance loads [R2.3]", async ({ page }) => {
  await signInInBrowser(page);
  // Delay the page's own request for the balance, inside the page, so the
  // loading state is on screen while it waits.
  await page.addInitScript(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.includes("/leave")) {
        return new Promise((resolve) => setTimeout(resolve, 3000)).then(() => originalFetch(input, init));
      }
      return originalFetch(input, init);
    };
  });
  await page.goto("/my-leave");
  await expect(page.getByRole("status", { name: "Loading" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "My leave" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Leave balance" })).toBeVisible();
});

test("the balance shows total, used, pending and days left on My leave [R2.1]", async ({ page }) => {
  await signInInBrowser(page);
  await page.goto("/my-leave");
  const balance = page.getByRole("region", { name: "Leave balance" });
  await expect(balance.getByText("Total days")).toBeVisible();
  await expect(balance.getByText("Used by approved leave")).toBeVisible();
  await expect(balance.getByText("In pending requests")).toBeVisible();
  await expect(balance.getByText("Days left")).toBeVisible();
});

test("a request saved on My leave is shown at the top as pending [R3.1]", async ({ page }) => {
  await signInInBrowser(page);
  await page.goto("/my-leave");
  const start = freshMonday();
  const reason = `Visit family ${start}`;

  await page.getByLabel("Start date").fill(start);
  await page.getByLabel("End date").fill(addDays(start, 2));
  await page.getByLabel("Reason").fill(reason);
  await page.getByRole("button", { name: "Request leave" }).click();

  const top = page.getByRole("region", { name: "My requests" }).getByRole("listitem").first();
  await expect(top).toContainText(reason);
  await expect(top.getByText("Pending")).toBeVisible();
  await top.getByRole("button", { name: "Cancel" }).click();
  await expect(top.getByText("Cancelled")).toBeVisible();
});

test("approved leave that has already started shows no cancel button [R4.3]", async ({ page }) => {
  insertApproved(MEMBER.email, "2024-03-04", "2024-03-08");
  await signInInBrowser(page);
  await page.goto("/my-leave");
  const row = page.locator("li", { hasText: "4 Mar 2024 to 8 Mar 2024" }).first();
  await expect(row.getByText("Approved")).toBeVisible();
  await expect(row.getByRole("button", { name: "Cancel" })).toHaveCount(0);
});
