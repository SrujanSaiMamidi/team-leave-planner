import { defineHandler } from "nitro";
import { createError, readBody } from "nitro/h3";
import type postgres from "postgres";
import { requireUser } from "../../auth";
import { sql } from "../../db";
import { countWorkingDays } from "../../leave";

// GET  /api/approvals -> pending requests from the manager's own team, oldest first
// POST /api/approvals -> {id, action: "approve" | "decline", note?} decides one request
// The /api prefix keeps the page at /approvals separate from this route.
//
// Managers only. A manager cannot decide their own request.
type QueueRow = {
  id: number;
  person_id: number;
  person_name: string;
  start_date: string;
  end_date: string;
  reason: string;
};

type DecisionRow = {
  id: number;
  person_id: number;
  status: string;
  team: string;
};

export default defineHandler(async (event) => {
  const user = await requireUser(event);
  if (user.role !== "manager") {
    throw createError({ statusCode: 403, statusMessage: "Only managers can review leave requests" });
  }

  if (event.req.method === "GET") {
    const rows = await sql<QueueRow[]>`
      SELECT lr.id, lr.person_id, p.name AS person_name, lr.start_date, lr.end_date, lr.reason
      FROM leave_requests lr JOIN people p ON p.id = lr.person_id
      WHERE p.team = ${user.team} AND lr.status = 'pending'
      ORDER BY lr.start_date ASC, lr.id ASC`;
    return rows.map((row) => ({
      id: row.id,
      personName: row.person_name,
      startDate: row.start_date,
      endDate: row.end_date,
      reason: row.reason,
      days: countWorkingDays(row.start_date, row.end_date),
      isOwn: row.person_id === user.id,
    }));
  }

  if (event.req.method === "POST") {
    const body = await readBody<{ id?: unknown; action?: unknown; note?: unknown }>(event);
    const id = Number(body?.id);
    if (!Number.isInteger(id)) throw createError({ statusCode: 400, statusMessage: "Pick a request" });
    if (body?.action !== "approve" && body?.action !== "decline") {
      throw createError({ statusCode: 400, statusMessage: "Choose approve or decline" });
    }
    const action = body.action;
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (action === "decline" && !note) {
      throw createError({ statusCode: 400, statusMessage: "Please add a note for the decline" });
    }

    return sql.begin(async (tx) => {
      const db = tx as unknown as postgres.Sql;
      const [row] = await db<DecisionRow[]>`
        SELECT lr.id, lr.person_id, lr.status, p.team AS team
        FROM leave_requests lr JOIN people p ON p.id = lr.person_id
        WHERE lr.id = ${id}
        FOR UPDATE OF lr`;
      if (!row || row.team !== user.team) throw createError({ statusCode: 404, statusMessage: "Request not found" });
      if (row.person_id === user.id) {
        throw createError({ statusCode: 403, statusMessage: "You can't approve your own request" });
      }
      if (row.status !== "pending") {
        throw createError({ statusCode: 409, statusMessage: "This request has already been decided" });
      }

      if (action === "approve") {
        await db`UPDATE leave_requests SET status = 'approved', decided_by = ${user.id}, decision_note = '' WHERE id = ${id}`;
        return { id, status: "approved" };
      }

      await db`UPDATE leave_requests SET status = 'declined', decided_by = ${user.id}, decision_note = ${note} WHERE id = ${id}`;
      return { id, status: "declined" };
    });
  }

  throw createError({ statusCode: 405, statusMessage: "Method not allowed" });
});
