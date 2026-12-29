import { defineHandler } from "nitro";
import { createError, getQuery } from "nitro/h3";
import { requireUser } from "../../auth";
import { sql } from "../../db";

// GET /api/calendar?team=&month=YYYY-MM -> approved leave for one team in one month.
// The reason is never selected or sent: the calendar shows only who is away and when.
type TeamRow = { team: string };
type LeaveRow = { personName: string; startDate: string; endDate: string };

export default defineHandler(async (event) => {
  const user = await requireUser(event);
  const query = getQuery(event);

  const teams = (await sql<TeamRow[]>`SELECT DISTINCT team FROM people ORDER BY team`).map((r) => r.team);
  const team = typeof query.team === "string" && query.team !== "" ? query.team : user.team;
  if (!teams.includes(team)) throw createError({ statusCode: 404, statusMessage: "Team not found" });

  const month = typeof query.month === "string" ? query.month : "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw createError({ statusCode: 400, statusMessage: "Pick a month as YYYY-MM" });
  }
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const firstIso = `${month}-01`;
  const lastIso = `${month}-${String(lastDay).padStart(2, "0")}`;

  const rows = await sql<LeaveRow[]>`
    SELECT p.name AS "personName", lr.start_date AS "startDate", lr.end_date AS "endDate"
    FROM leave_requests lr JOIN people p ON p.id = lr.person_id
    WHERE p.team = ${team} AND lr.status = 'approved' AND lr.start_date <= ${lastIso} AND lr.end_date >= ${firstIso}
    ORDER BY p.name, lr.start_date`;

  return { teams, team, month, rows };
});
