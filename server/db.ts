import postgres from "postgres";
import { SCHEMA } from "./db/schema";
import { seedIfEmpty } from "./seed";

// Neon Postgres, read from DATABASE_URL. Test runs set BOLT_DATABASE_URL to the
// separate TEST_DATABASE_URL, so they never write to the app's own database.
const url = process.env.BOLT_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Add it in settings.");

export const sql = postgres(url, { ssl: "require", max: 5 });

await sql.unsafe(SCHEMA);
await seedIfEmpty(sql);
