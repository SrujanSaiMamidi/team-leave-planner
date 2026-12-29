import { defineHandler } from "nitro";
import { createError, getQuery, readBody } from "nitro/h3";
import { requireUser } from "../auth";
import { balanceFor, cancelLeave, listLeave, requestLeave, todayIso } from "../leave";

// GET /leave?year=YYYY  -> the signed-in person's balance and requests
// POST /leave           -> request leave {startDate, endDate, reason}
// POST /leave           -> cancel one of their own requests {cancelId}
export default defineHandler(async (event) => {
  const user = await requireUser(event);
  const method = event.req.method;

  if (method === "GET") {
    const requestedYear = Number(getQuery(event).year);
    const year = Number.isInteger(requestedYear) && requestedYear > 0 ? requestedYear : Number(todayIso().slice(0, 4));
    return { balance: await balanceFor(user.id, year), requests: await listLeave(user.id) };
  }

  if (method === "POST") {
    const body = await readBody<{ startDate?: unknown; endDate?: unknown; reason?: unknown; cancelId?: unknown }>(event);
    if (body?.cancelId !== undefined) {
      const id = Number(body.cancelId);
      if (!Number.isInteger(id)) throw createError({ statusCode: 400, statusMessage: "Pick a request to cancel" });
      return cancelLeave(user, id);
    }
    return requestLeave(user, body ?? {});
  }

  throw createError({ statusCode: 405, statusMessage: "Method not allowed" });
});
