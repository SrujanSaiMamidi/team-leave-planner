import { test, expect, type APIRequestContext } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";

const MEMBER = { email: "member@test.com", password: "Guest@123" };
const DAY = 86400000;

// Each test uses its own far-future week so runs do not clash with each other.
function freshMonday(): string {
  const weeks = Math.floor(Math.random() * 1000);
  return new Date(Date.UTC(2030, 0, 7) + weeks * 7 * DAY).toISOString().slice(0, 10);
}

function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

function yearOf(isoDate: string): number {
  return Number(isoDate.slice(0, 4));
}

// The sign-in route lives under /api; leave routes live at /leave.
async function signIn(request: APIRequestContext): Promise<number> {
  const response = await request.post("/api/auth/login", { data: MEMBER });
  expect(response.ok()).toBeTruthy();
  const user = (await response.json()) as { id: number };
  return user.id;
}

type Balance = { totalDays: number; usedDays: number; pendingDays: number; daysLeft: number };
type Item = { id: number; startDate: string; status: string };

async function balance(request: APIRequestContext, year: number): Promise<Balance> {
  const response = await request.get(`/leave?year=${year}`);
  expect(response.ok()).toBeTruthy();
  return ((await response.json()) as { balance: Balance }).balance;
}

async function listRequests(request: APIRequestContext, year: number): Promise<Item[]> {
  const response = await request.get(`/leave?year=${year}`);
  expect(response.ok()).toBeTruthy();
  return ((await response.json()) as { requests: Item[] }).requests;
}

async function createLeave(request: APIRequestContext, startDate: string, endDate: string, reason: string) {
  return request.post("/leave", { data: { startDate, endDate, reason } });
}

async function cancel(request: APIRequestContext, id: number) {
  return request.post("/leave", { data: { cancelId: id } });
}

// Approved leave is granted by the manager queue (a later task), so the test
// writes an approved row straight into the test database.
function insertApproved(personId: number, startDate: string, endDate: string): void {
  const db = new DatabaseSync(process.env.BOLT_DATABASE_FILE ?? "./data.db");
  try {
    db.prepare(
      "INSERT INTO leave_requests (person_id, start_date, end_date, reason, status) VALUES (?, ?, ?, 'Seeded for test', 'approved')",
    ).run(personId, startDate, endDate);
  } finally {
    db.close();
  }
}

test("the balance shows total, used, pending and days left [R2.1]", async ({ request }) => {
  const personId = await signIn(request);
  const start = freshMonday();
  const year = yearOf(start);

  const before = await balance(request, year);
  expect(before.daysLeft).toBe(before.totalDays - before.usedDays - before.pendingDays);

  insertApproved(personId, start, addDays(start, 2));
  const withApproved = await balance(request, year);
  expect(withApproved.usedDays).toBe(before.usedDays + 3);
  expect(withApproved.daysLeft).toBe(before.daysLeft - 3);

  const created = await createLeave(request, addDays(start, 7), addDays(start, 8), "Balance check");
  expect(created.ok()).toBeTruthy();
  const withPending = await balance(request, year);
  expect(withPending.pendingDays).toBe(withApproved.pendingDays + 2);
  expect(withPending.daysLeft).toBe(withApproved.daysLeft - 2);
});

test("a year with no requests shows the full allowance as days left [R2.2]", async ({ request }) => {
  await signIn(request);
  const empty = await balance(request, 2099);
  expect(empty.usedDays).toBe(0);
  expect(empty.pendingDays).toBe(0);
  expect(empty.daysLeft).toBe(empty.totalDays);
});

test("a valid request is saved as pending and listed first [R3.1]", async ({ request }) => {
  await signIn(request);
  const start = freshMonday();
  const response = await createLeave(request, start, addDays(start, 2), "Visit family");
  expect(response.ok()).toBeTruthy();
  const created = (await response.json()) as { id: number; status: string };
  expect(created.status).toBe("pending");

  const requests = await listRequests(request, yearOf(start));
  expect(requests[0].id).toBe(created.id);
  await cancel(request, created.id);
});

test("an end date before the start date is refused [R3.2]", async ({ request }) => {
  await signIn(request);
  const start = freshMonday();
  const response = await createLeave(request, start, addDays(start, -1), "Visit family");
  expect(response.status()).toBe(400);
  expect(await response.text()).toContain("End date must be on or after start date");
});

test("a blank reason is refused [R3.3]", async ({ request }) => {
  await signIn(request);
  const start = freshMonday();
  const response = await createLeave(request, start, addDays(start, 1), "   ");
  expect(response.status()).toBe(400);
  expect(await response.text()).toContain("Please give a reason");
});

test("a request for more days than are left is refused [R3.4]", async ({ request }) => {
  await signIn(request);
  const start = freshMonday();
  // Six full working weeks is 30 days, more than any yearly allowance here.
  const response = await createLeave(request, start, addDays(start, 6 * 7 + 4), "Long sabbatical");
  expect(response.status()).toBe(400);
  expect(await response.text()).toContain("Not enough leave days left");
});

test("dates that overlap an existing request are refused [R3.5]", async ({ request }) => {
  await signIn(request);
  const start = freshMonday();
  const first = (await (await createLeave(request, start, addDays(start, 2), "First request")).json()) as {
    id: number;
  };

  const overlapping = await createLeave(request, addDays(start, 2), addDays(start, 4), "Second request");
  expect(overlapping.status()).toBe(409);
  expect(await overlapping.text()).toContain("These dates overlap an existing request");
  await cancel(request, first.id);
});

test("only Monday to Friday count as leave days [R3.6]", async ({ request }) => {
  await signIn(request);
  const start = freshMonday();
  const year = yearOf(start);
  const before = await balance(request, year);

  // Monday to Sunday is seven calendar days but five leave days.
  const response = await createLeave(request, start, addDays(start, 6), "Full week away");
  expect(response.ok()).toBeTruthy();
  const created = (await response.json()) as { id: number; days: number };
  expect(created.days).toBe(5);

  const after = await balance(request, year);
  expect(after.pendingDays).toBe(before.pendingDays + 5);
  await cancel(request, created.id);
});

test("dates with no Monday to Friday day are refused [R3.7]", async ({ request }) => {
  await signIn(request);
  const start = freshMonday();
  // Saturday and Sunday only.
  const response = await createLeave(request, addDays(start, 5), addDays(start, 6), "Weekend only");
  expect(response.status()).toBe(400);
  expect(await response.text()).toContain("Pick at least one weekday");
});

test("a pending request can be cancelled and its days are freed [R4.1]", async ({ request }) => {
  await signIn(request);
  const start = freshMonday();
  const year = yearOf(start);
  const before = await balance(request, year);

  const created = (await (await createLeave(request, start, addDays(start, 2), "Changed plans")).json()) as {
    id: number;
  };
  const cancelled = await cancel(request, created.id);
  expect(cancelled.ok()).toBeTruthy();
  expect(((await cancelled.json()) as { status: string }).status).toBe("cancelled");

  const after = await balance(request, year);
  expect(after.pendingDays).toBe(before.pendingDays);
  expect(after.daysLeft).toBe(before.daysLeft);
});

test("approved leave that has not started can be cancelled and gives its days back [R4.2]", async ({ request }) => {
  const personId = await signIn(request);
  const start = freshMonday();
  const year = yearOf(start);
  insertApproved(personId, start, addDays(start, 2));
  const withLeave = await balance(request, year);

  const leave = (await listRequests(request, year)).find((r) => r.startDate === start && r.status === "approved");
  expect(leave).toBeDefined();

  const cancelled = await cancel(request, leave!.id);
  expect(cancelled.ok()).toBeTruthy();
  expect(((await cancelled.json()) as { status: string }).status).toBe("cancelled");

  const afterCancel = await balance(request, year);
  expect(afterCancel.usedDays).toBe(withLeave.usedDays - 3);
  expect(afterCancel.daysLeft).toBe(withLeave.daysLeft + 3);
});

test("approved leave that has already started cannot be cancelled [R4.3]", async ({ request }) => {
  const personId = await signIn(request);
  const started = "2024-03-04";
  insertApproved(personId, started, "2024-03-08");

  const leave = (await listRequests(request, 2024)).find((r) => r.startDate === started && r.status === "approved");
  expect(leave).toBeDefined();

  const response = await cancel(request, leave!.id);
  expect(response.status()).toBe(409);
  expect(await response.text()).toContain("already started");

  const still = (await listRequests(request, 2024)).find((r) => r.id === leave!.id);
  expect(still?.status).toBe("approved");
});
