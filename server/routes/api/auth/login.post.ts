import { defineHandler } from "nitro";
import { createError, readBody } from "nitro/h3";
import { findPersonByEmail, startSession, toUser, verifyPassword } from "../../../auth";

export default defineHandler(async (event) => {
  const body = await readBody<{ email?: unknown; password?: unknown }>(event);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  const person = email && password ? await findPersonByEmail(email) : undefined;
  if (!person || !verifyPassword(password, person.password_hash)) {
    throw createError({ statusCode: 401, statusMessage: "Email or password is incorrect" });
  }

  startSession(event, person.id);
  return toUser(person);
});
