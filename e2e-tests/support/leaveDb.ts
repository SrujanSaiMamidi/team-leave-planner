import postgres from "postgres";

// Every leave row the tests create carries this tag in its reason, so the
// tests can remove their own rows afterwards and leave real data alone.
export const TEST_TAG = "[e2e]";

// The tests write only to TEST_DATABASE_URL, a separate Neon database. Refuse to
// run if it is missing or is the app's own database.
function connect(): postgres.Sql {
  const url = process.env.TEST_DATABASE_URL?.trim();
  const prodUrl = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("TEST_DATABASE_URL is not set. Add a separate test database in .env.local.");
  if (prodUrl && url === prodUrl) {
    throw new Error("TEST_DATABASE_URL must be a different database from DATABASE_URL.");
  }
  return postgres(url, { ssl: "require", max: 1 });
}

export async function withTestDb<T>(run: (sql: postgres.Sql) => Promise<T>): Promise<T> {
  const sql = connect();
  try {
    return await run(sql);
  } finally {
    await sql.end();
  }
}

// Approved leave is granted by the manager queue, so the tests write an approved
// row straight into the test database.
export async function insertApproved(personEmail: string, startDate: string, endDate: string): Promise<void> {
  await withTestDb((sql) => sql`
    INSERT INTO leave_requests (person_id, start_date, end_date, reason, status)
    VALUES ((SELECT id FROM people WHERE email = ${personEmail}), ${startDate}, ${endDate}, ${`${TEST_TAG} approved`}, 'approved')`);
}

// Writes a pending request for a person, so the manager queue has something to decide.
export async function insertPending(personEmail: string, startDate: string, endDate: string): Promise<void> {
  await withTestDb((sql) => sql`
    INSERT INTO leave_requests (person_id, start_date, end_date, reason, status)
    VALUES ((SELECT id FROM people WHERE email = ${personEmail}), ${startDate}, ${endDate}, ${`${TEST_TAG} pending`}, 'pending')`);
}

// Removes the rows the tests created for this person, so the balance returns to
// what it was before the test ran.
export async function removeTestLeave(personEmail: string): Promise<void> {
  await withTestDb((sql) => sql`
    DELETE FROM leave_requests
    WHERE person_id = (SELECT id FROM people WHERE email = ${personEmail}) AND reason LIKE ${`${TEST_TAG}%`}`);
}
