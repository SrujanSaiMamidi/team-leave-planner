import { test, expect } from "@playwright/test";
import { TEST_TAG, withTestDb } from "./support/leaveDb";

type PersonRow = { id: number; email: string; team: string; role: string };

test("the test database holds the seeded sample people and test logins [R8.2]", async ({ request }) => {
  await request.get("/api/auth/me");
  const people = await withTestDb(
    (sql) => sql<PersonRow[]>`SELECT id, email, team, role FROM people ORDER BY id`,
  );

  const samplePeople = people.filter((p) => !p.email.endsWith("@test.com"));
  expect(samplePeople).toHaveLength(8);
  expect(samplePeople.filter((p) => p.role === "manager")).toHaveLength(2);
  expect(samplePeople.filter((p) => p.role === "member")).toHaveLength(6);
  expect(new Set(samplePeople.map((p) => p.team)).size).toBe(2);

  const emails = people.map((p) => p.email);
  expect(emails).toContain("member@test.com");
  expect(emails).toContain("manager@test.com");
  expect(emails).toContain("admin@test.com");
});

test("the sample leave requests are seeded with varied statuses [R8.2]", async ({ request }) => {
  await request.get("/api/auth/me");
  const rows = await withTestDb(
    (sql) => sql<{ status: string; count: number }[]>`
      SELECT status, COUNT(*)::int AS count
      FROM leave_requests
      WHERE reason NOT LIKE ${`${TEST_TAG}%`}
      GROUP BY status`,
  );

  const counts = Object.fromEntries(rows.map((r) => [r.status, r.count]));
  expect(counts.approved).toBeGreaterThan(0);
  expect(counts.pending).toBeGreaterThan(0);
});

test("saved people keep their ids across requests, so nothing is seeded twice [R8.1]", async ({ request }) => {
  const first = await withTestDb((sql) => sql<{ id: number }[]>`SELECT id FROM people ORDER BY id`);
  await request.get("/api/auth/me");
  const second = await withTestDb((sql) => sql<{ id: number }[]>`SELECT id FROM people ORDER BY id`);

  expect(second.map((p) => p.id)).toEqual(first.map((p) => p.id));
});
