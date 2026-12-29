# Team Leave Planner

A role-based leave management app for planning time off, reviewing team requests, and viewing team availability. Built with React, TypeScript, Tailwind CSS, shadcn/ui, Nitro, and Neon Postgres.

## Features

- **My leave:** View your annual leave balance (`Total`, `Used`, `Pending`, `Days left`), submit Monday–Friday leave requests, and cancel pending or future approved leave.
- **Approvals:** Managers review pending requests from their own team and approve or decline with a required note (self-approval is blocked).
- **Team calendar:** Monthly availability view showing approved leave across teams without exposing leave reasons.
- **People & allowances:** Admins add team members, assign roles/teams, and update yearly leave allowances.
- **Light & dark mode:** Accessible responsive UI with persistent theme toggle.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `.env` and `.env.local`:
   - `SESSION_SECRET` — secret used to sign session cookies
   - `DATABASE_URL` — Neon Postgres connection string for the app
   - `TEST_DATABASE_URL` — separate Neon Postgres connection string for Playwright tests
3. Start the app:
   ```bash
   npm run dev
   ```
4. Run end-to-end tests:
   ```bash
   npm test
   ```

## Seeded Test Accounts

- **Member:** `member@test.com` / `Guest@123`
- **Manager:** `manager@test.com` / `Guest@123`
- **Admin:** `admin@test.com` / `Guest@123`
