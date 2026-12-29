import { defineHandler } from "nitro";
import { db } from "../../db";

export default defineHandler(() =>
  db
    .prepare(
      "SELECT id, name, email, team, role, is_admin, allowance_days FROM people ORDER BY team, role, name",
    )
    .all(),
);
