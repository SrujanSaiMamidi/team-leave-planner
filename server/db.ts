import { DatabaseSync } from "node:sqlite";
import { SCHEMA } from "./db/schema";
import { seedIfEmpty } from "./seed";

// Keep this line exactly: tests run against a separate file, data.test.db,
// which Bolt names in BOLT_DATABASE_FILE. Without it they would change data.db.
export const db = new DatabaseSync(process.env.BOLT_DATABASE_FILE ?? "./data.db");

db.exec("PRAGMA foreign_keys = ON");
db.exec(SCHEMA);
seedIfEmpty(db);
