import { randomBytes, scryptSync } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

const SAMPLE_PASSWORD = "LeavePlanner2025";
const DAY = 86400000;

type Person = {
  name: string;
  email: string;
  team: string;
  role: "member" | "manager";
  isAdmin: boolean;
  allowance: number;
};

const TEST_PASSWORD = "Guest@123";

const TEST_LOGINS: Person[] = [
  { name: "Test Member", email: "member@test.com", team: "Platform", role: "member", isAdmin: false, allowance: 25 },
  { name: "Test Manager", email: "manager@test.com", team: "Platform", role: "manager", isAdmin: false, allowance: 25 },
  { name: "Test Admin", email: "admin@test.com", team: "Platform", role: "manager", isAdmin: true, allowance: 25 },
];

const PEOPLE: Person[] = [
  { name: "Ada Okafor", email: "ada.okafor@northwind.example", team: "Platform", role: "manager", isAdmin: true, allowance: 25 },
  { name: "Liam Patel", email: "liam.patel@northwind.example", team: "Platform", role: "member", isAdmin: false, allowance: 25 },
  { name: "Maya Chen", email: "maya.chen@northwind.example", team: "Platform", role: "member", isAdmin: false, allowance: 22 },
  { name: "Tom Reyes", email: "tom.reyes@northwind.example", team: "Platform", role: "member", isAdmin: false, allowance: 28 },
  { name: "Ben Carter", email: "ben.carter@northwind.example", team: "Customer Success", role: "manager", isAdmin: false, allowance: 25 },
  { name: "Sofia Rossi", email: "sofia.rossi@northwind.example", team: "Customer Success", role: "member", isAdmin: false, allowance: 25 },
  { name: "Jamal Brooks", email: "jamal.brooks@northwind.example", team: "Customer Success", role: "member", isAdmin: false, allowance: 20 },
  { name: "Priya Nair", email: "priya.nair@northwind.example", team: "Customer Success", role: "member", isAdmin: false, allowance: 30 },
];

// Dates are counted in weeks from the Monday of the current week, so the sample
// always has past, current and future leave. weekOffset: 0 = this week, -1 = last week.
// startDay / endDay: 0 = Monday ... 4 = Friday.
type SampleRequest = {
  email: string;
  weekOffset: number;
  startDay: number;
  endDay: number;
  reason: string;
  status: "pending" | "approved" | "declined" | "cancelled";
  note?: string;
  decidedBy?: string;
};

const REQUESTS: SampleRequest[] = [
  { email: "liam.patel@northwind.example", weekOffset: 2, startDay: 0, endDay: 2, reason: "Family wedding", status: "approved", decidedBy: "ada.okafor@northwind.example" },
  { email: "liam.patel@northwind.example", weekOffset: 5, startDay: 1, endDay: 2, reason: "Dental surgery and recovery", status: "pending" },
  { email: "maya.chen@northwind.example", weekOffset: -2, startDay: 3, endDay: 4, reason: "Long weekend away", status: "approved", decidedBy: "ada.okafor@northwind.example" },
  { email: "maya.chen@northwind.example", weekOffset: 3, startDay: 0, endDay: 4, reason: "Summer holiday", status: "pending" },
  { email: "tom.reyes@northwind.example", weekOffset: 1, startDay: 0, endDay: 0, reason: "Medical appointment", status: "approved", decidedBy: "ada.okafor@northwind.example" },
  { email: "tom.reyes@northwind.example", weekOffset: 6, startDay: 0, endDay: 4, reason: "Family holiday", status: "approved", decidedBy: "ada.okafor@northwind.example" },
  { email: "sofia.rossi@northwind.example", weekOffset: 2, startDay: 2, endDay: 3, reason: "Personal matters", status: "pending" },
  { email: "jamal.brooks@northwind.example", weekOffset: 4, startDay: 0, endDay: 1, reason: "Friend's wedding", status: "approved", decidedBy: "ben.carter@northwind.example" },
  { email: "jamal.brooks@northwind.example", weekOffset: 1, startDay: 2, endDay: 4, reason: "City trip", status: "declined", note: "Team coverage is needed that week", decidedBy: "ben.carter@northwind.example" },
  { email: "priya.nair@northwind.example", weekOffset: 4, startDay: 3, endDay: 4, reason: "Visiting family", status: "pending" },
  { email: "priya.nair@northwind.example", weekOffset: -4, startDay: 0, endDay: 2, reason: "Conference abroad", status: "approved", decidedBy: "ben.carter@northwind.example" },
  { email: "ben.carter@northwind.example", weekOffset: 7, startDay: 0, endDay: 1, reason: "Industry conference", status: "pending" },
  { email: "ada.okafor@northwind.example", weekOffset: 3, startDay: 1, endDay: 2, reason: "School trip chaperone", status: "cancelled" },
];

function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

function mondayOfThisWeek(): number {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return today - ((new Date(today).getUTCDay() + 6) % 7) * DAY;
}

function isoDate(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

export function seedIfEmpty(db: DatabaseSync): void {
  const insertPerson = db.prepare(
    "INSERT INTO people (name, email, password_hash, team, role, is_admin, allowance_days) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM people").get() as { count: number };
  if (count === 0) seedSample(db, insertPerson);
  for (const t of TEST_LOGINS) {
    const exists = db.prepare("SELECT id FROM people WHERE email = ?").get(t.email);
    if (!exists) {
      insertPerson.run(t.name, t.email, hashPassword(TEST_PASSWORD), t.team, t.role, t.isAdmin ? 1 : 0, t.allowance);
    }
  }
}

function seedSample(db: DatabaseSync, insertPerson: ReturnType<DatabaseSync["prepare"]>): void {
  const findPerson = db.prepare("SELECT id FROM people WHERE email = ?");
  const insertRequest = db.prepare(
    "INSERT INTO leave_requests (person_id, start_date, end_date, reason, status, decision_note, decided_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );

  const monday = mondayOfThisWeek();
  const passwordHash = hashPassword(SAMPLE_PASSWORD);

  db.exec("BEGIN");
  try {
    for (const p of PEOPLE) {
      insertPerson.run(p.name, p.email, passwordHash, p.team, p.role, p.isAdmin ? 1 : 0, p.allowance);
    }
    for (const r of REQUESTS) {
      const person = findPerson.get(r.email) as { id: number };
      const decider = r.decidedBy ? (findPerson.get(r.decidedBy) as { id: number }).id : null;
      const start = monday + (r.weekOffset * 7 + r.startDay) * DAY;
      const end = monday + (r.weekOffset * 7 + r.endDay) * DAY;
      insertRequest.run(person.id, isoDate(start), isoDate(end), r.reason, r.status, r.note ?? "", decider);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
