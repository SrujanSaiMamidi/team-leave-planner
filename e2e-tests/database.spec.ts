import { test, expect } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";

type Person = { id: number; team: string; role: string };

test("the database starts with 2 managers and 6 members in 2 teams [R8.2]", async ({ request }) => {
  const response = await request.get("/api/people");
  expect(response.ok()).toBeTruthy();
  const people = (await response.json()) as Person[];

  expect(people).toHaveLength(8);
  expect(people.filter((p) => p.role === "manager")).toHaveLength(2);
  expect(people.filter((p) => p.role === "member")).toHaveLength(6);
  expect(new Set(people.map((p) => p.team)).size).toBe(2);
});

test("the sample leave requests are loaded with varied statuses [R8.2]", async ({ request }) => {
  await request.get("/api/people");
  const db = new DatabaseSync(process.env.BOLT_DATABASE_FILE ?? "data.db", { readOnly: true });
  const rows = db
    .prepare("SELECT status, COUNT(*) AS count FROM leave_requests GROUP BY status")
    .all() as { status: string; count: number }[];
  db.close();

  const counts = Object.fromEntries(rows.map((r) => [r.status, r.count]));
  expect(counts.approved).toBeGreaterThan(0);
  expect(counts.pending).toBeGreaterThan(0);
});

test("saved people keep their ids between requests, so nothing is loaded twice [R8.1]", async ({ request }) => {
  const first = (await (await request.get("/api/people")).json()) as Person[];
  const second = (await (await request.get("/api/people")).json()) as Person[];

  expect(second).toHaveLength(8);
  expect(second.map((p) => p.id)).toEqual(first.map((p) => p.id));
});
