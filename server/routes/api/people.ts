import { defineHandler } from "nitro";
import { createError, readBody, getQuery } from "nitro/h3";
import { hashPassword, requireUser } from "../../auth";
import { db } from "../../db";
import { balanceFor, todayIso, yearOf } from "../../leave";

// GET  /api/people?year= -> everyone with their allowance and balance for the year
// POST /api/people {action: "create", name, email, team, role, allowance}
// POST /api/people {action: "allowance", id, allowance}
// Admins only.
type PersonRow = { id: number; name: string; email: string; team: string; role: string; allowance_days: number };

function requireAdmin(event: Parameters<typeof requireUser>[0]) {
  const user = requireUser(event);
  if (!user.isAdmin) throw createError({ statusCode: 403, statusMessage: "Only admins can manage people" });
  return user;
}

function toInt(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  return Number.isInteger(n) ? n : null;
}

export default defineHandler(async (event) => {
  requireAdmin(event);

  if (event.req.method === "GET") {
    const requested = Number(getQuery(event).year);
    const year = Number.isInteger(requested) && requested > 0 ? requested : yearOf(todayIso());
    const rows = db.prepare("SELECT id, name, email, team, role, allowance_days FROM people ORDER BY team, name").all() as PersonRow[];
    return rows.map((row) => {
      const balance = balanceFor(row.id, year);
      return {
        id: row.id,
        name: row.name,
        email: row.email,
        team: row.team,
        role: row.role,
        allowance: row.allowance_days,
        usedDays: balance.usedDays,
        pendingDays: balance.pendingDays,
        daysLeft: balance.daysLeft,
      };
    });
  }

  if (event.req.method === "POST") {
    const body = await readBody<Record<string, unknown>>(event);

    if (body?.action === "allowance") {
      const id = toInt(body.id);
      const allowance = toInt(body.allowance);
      if (id === null) throw createError({ statusCode: 400, statusMessage: "Pick a person" });
      if (allowance === null || allowance < 0 || allowance > 366) {
        throw createError({ statusCode: 400, statusMessage: "Allowance must be a whole number of days" });
      }
      const exists = db.prepare("SELECT id FROM people WHERE id = ?").get(id);
      if (!exists) throw createError({ statusCode: 404, statusMessage: "Person not found" });
      db.prepare("UPDATE people SET allowance_days = ? WHERE id = ?").run(allowance, id);
      return { id, allowance };
    }

    if (body?.action === "create") {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const team = typeof body.team === "string" ? body.team.trim() : "";
      const role = body.role;
      const allowance = toInt(body.allowance);
      if (!name) throw createError({ statusCode: 400, statusMessage: "Please enter a name" });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw createError({ statusCode: 400, statusMessage: "Enter a valid email" });
      if (!team) throw createError({ statusCode: 400, statusMessage: "Please enter a team" });
      if (role !== "member" && role !== "manager") throw createError({ statusCode: 400, statusMessage: "Choose member or manager" });
      if (allowance === null || allowance < 0 || allowance > 366) {
        throw createError({ statusCode: 400, statusMessage: "Allowance must be a whole number of days" });
      }
      const password = typeof body.password === "string" ? body.password : "";
      if (password.length < 8) {
        throw createError({ statusCode: 400, statusMessage: "Password must be at least 8 characters" });
      }
      if (db.prepare("SELECT id FROM people WHERE email = ?").get(email)) {
        throw createError({ statusCode: 409, statusMessage: "That email is already in use" });
      }
      const result = db
        .prepare("INSERT INTO people (name, email, password_hash, team, role, is_admin, allowance_days) VALUES (?, ?, ?, ?, ?, 0, ?)")
        .run(name, email, hashPassword(password), team, role, allowance);
      return { id: Number(result.lastInsertRowid), name, email, team, role, allowance };
    }

    throw createError({ statusCode: 400, statusMessage: "Unknown action" });
  }

  throw createError({ statusCode: 405, statusMessage: "Method not allowed" });
});
