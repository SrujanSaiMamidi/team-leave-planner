import { DatabaseSync } from "node:sqlite";

// Every leave row the tests create carries this tag in its reason, so the
// tests can remove their own rows afterwards and leave real data alone.
export const TEST_TAG = "[e2e]";

// Approved leave is granted by the manager queue (a later task), so the tests
// write an approved row straight into the test database.
export function insertApproved(personEmail: string, startDate: string, endDate: string): void {
  const db = new DatabaseSync(process.env.BOLT_DATABASE_FILE ?? "./data.db");
  try {
    db.prepare(
      "INSERT INTO leave_requests (person_id, start_date, end_date, reason, status) VALUES ((SELECT id FROM people WHERE email = ?), ?, ?, ?, 'approved')",
    ).run(personEmail, startDate, endDate, `${TEST_TAG} approved`);
  } finally {
    db.close();
  }
}

// Writes a pending request for a person, so the manager queue has something to decide.
export function insertPending(personEmail: string, startDate: string, endDate: string): void {
  const db = new DatabaseSync(process.env.BOLT_DATABASE_FILE ?? "./data.db");
  try {
    db.prepare(
      "INSERT INTO leave_requests (person_id, start_date, end_date, reason, status) VALUES ((SELECT id FROM people WHERE email = ?), ?, ?, ?, 'pending')",
    ).run(personEmail, startDate, endDate, `${TEST_TAG} pending`);
  } finally {
    db.close();
  }
}

// Removes the rows the tests created for this person, so the balance returns to
// what it was before the test ran.
export function removeTestLeave(personEmail: string): void {
  const db = new DatabaseSync(process.env.BOLT_DATABASE_FILE ?? "./data.db");
  try {
    db.prepare(
      "DELETE FROM leave_requests WHERE person_id = (SELECT id FROM people WHERE email = ?) AND reason LIKE ?",
    ).run(personEmail, `${TEST_TAG}%`);
  } finally {
    db.close();
  }
}
