import { createError } from "nitro/h3";
import type postgres from "postgres";
import { sql } from "./db";
import type { User } from "./auth";

export type LeaveStatus = "pending" | "approved" | "declined" | "cancelled";

export type LeaveRow = {
  id: number;
  person_id: number;
  start_date: string;
  end_date: string;
  reason: string;
  status: LeaveStatus;
  decision_note: string;
  created_at: string;
};

export type LeaveItem = {
  id: number;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  decisionNote: string;
  days: number;
};

export type Balance = {
  year: number;
  totalDays: number;
  usedDays: number;
  pendingDays: number;
  daysLeft: number;
};

type DbQuery = postgres.Sql;

const DAY = 86400000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function fail(statusCode: number, statusMessage: string): never {
  throw createError({ statusCode, statusMessage });
}

// Server time zone, as the rules say: the calendar date on the server today.
export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

export function yearOf(isoDate: string): number {
  return Number(isoDate.slice(0, 4));
}

// Monday to Friday days between two dates, both included.
export function countWorkingDays(startDate: string, endDate: string): number {
  let count = 0;
  for (let ms = Date.parse(`${startDate}T00:00:00Z`); ms <= Date.parse(`${endDate}T00:00:00Z`); ms += DAY) {
    const weekday = new Date(ms).getUTCDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return count;
}

async function computeBalance(
  db: DbQuery,
  personId: number,
  year: number,
  allowanceDays?: number,
): Promise<Balance> {
  let totalDays = allowanceDays;
  if (totalDays === undefined) {
    const [person] = await db<{ allowance_days: number }[]>`SELECT allowance_days FROM people WHERE id = ${personId}`;
    totalDays = person?.allowance_days ?? 0;
  }

  const rows = await db<{ start_date: string; end_date: string; status: LeaveStatus }[]>`
    SELECT start_date, end_date, status FROM leave_requests
    WHERE person_id = ${personId} AND status IN ('pending', 'approved')
      AND start_date >= ${`${year}-01-01`} AND start_date < ${`${year + 1}-01-01`}`;

  let usedDays = 0;
  let pendingDays = 0;
  for (const row of rows) {
    const days = countWorkingDays(row.start_date, row.end_date);
    if (row.status === "approved") usedDays += days;
    else pendingDays += days;
  }

  return { year, totalDays, usedDays, pendingDays, daysLeft: totalDays - usedDays - pendingDays };
}

// A year's balance counts requests by their start date. Pending and approved
// requests use days; declined and cancelled requests give them back.
export async function balanceFor(personId: number, year: number): Promise<Balance> {
  return computeBalance(sql, personId, year);
}

export async function listLeave(personId: number): Promise<LeaveItem[]> {
  const rows = await sql<LeaveRow[]>`SELECT * FROM leave_requests WHERE person_id = ${personId} ORDER BY id DESC`;
  return rows.map(toItem);
}

function toItem(row: LeaveRow): LeaveItem {
  return {
    id: row.id,
    startDate: row.start_date,
    endDate: row.end_date,
    reason: row.reason,
    status: row.status,
    decisionNote: row.decision_note,
    days: countWorkingDays(row.start_date, row.end_date),
  };
}

async function findOverlap(db: DbQuery, personId: number, startDate: string, endDate: string): Promise<boolean> {
  const rows = await db`
    SELECT id FROM leave_requests
    WHERE person_id = ${personId} AND status IN ('pending', 'approved')
      AND start_date <= ${endDate} AND end_date >= ${startDate}
    LIMIT 1`;
  return rows.length > 0;
}

export async function requestLeave(
  user: User,
  input: { startDate?: unknown; endDate?: unknown; reason?: unknown },
): Promise<LeaveItem> {
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (!reason) fail(400, "Please give a reason");

  const startDate = typeof input.startDate === "string" ? input.startDate : "";
  const endDate = typeof input.endDate === "string" ? input.endDate : "";
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) fail(400, "Pick a valid start and end date");
  if (endDate < startDate) fail(400, "End date must be on or after start date");

  const days = countWorkingDays(startDate, endDate);
  if (days === 0) fail(400, "Pick at least one weekday");

  // Lock the person's row in a transaction so simultaneous requests serialize
  // their overlap and balance checks before inserting.
  return sql.begin(async (tx) => {
    const db = tx as unknown as DbQuery;
    const [person] = await db<{ allowance_days: number }[]>`
      SELECT allowance_days FROM people WHERE id = ${user.id} FOR UPDATE`;
    if (!person) fail(404, "Person not found");

    if (await findOverlap(db, user.id, startDate, endDate)) {
      fail(409, "These dates overlap an existing request");
    }

    const currentBalance = await computeBalance(db, user.id, yearOf(startDate), person.allowance_days);
    if (days > currentBalance.daysLeft) {
      fail(400, "Not enough leave days left");
    }

    const [row] = await db<LeaveRow[]>`
      INSERT INTO leave_requests (person_id, start_date, end_date, reason, status)
      VALUES (${user.id}, ${startDate}, ${endDate}, ${reason}, 'pending')
      RETURNING *`;
    return toItem(row);
  });
}

// Only the person who made a request can cancel it: a pending request, or
// approved leave that has not started yet.
export async function cancelLeave(user: User, id: number): Promise<LeaveItem> {
  return sql.begin(async (tx) => {
    const db = tx as unknown as DbQuery;
    const [row] = await db<LeaveRow[]>`
      SELECT * FROM leave_requests WHERE id = ${id} AND person_id = ${user.id} FOR UPDATE`;
    if (!row) fail(404, "Request not found");

    const cancellable =
      row.status === "pending" || (row.status === "approved" && row.start_date > todayIso());
    if (!cancellable) {
      if (row.status === "approved") fail(409, "This leave has already started and can't be cancelled");
      fail(409, "This request can't be cancelled");
    }

    const [updated] = await db<LeaveRow[]>`
      UPDATE leave_requests SET status = 'cancelled' WHERE id = ${id} RETURNING *`;
    return toItem(updated);
  });
}
