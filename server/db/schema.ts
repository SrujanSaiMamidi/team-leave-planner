export const SCHEMA = `
CREATE TABLE IF NOT EXISTS people (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL DEFAULT '',
  team TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('member', 'manager')),
  is_admin INTEGER NOT NULL DEFAULT 0,
  allowance_days INTEGER NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'declined', 'cancelled')),
  decision_note TEXT NOT NULL DEFAULT '',
  decided_by INTEGER REFERENCES people(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;
