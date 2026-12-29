import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { createError, deleteCookie, getCookie, setCookie } from "nitro/h3";
import type { H3Event } from "nitro/h3";
import { sql } from "./db";

export const SESSION_COOKIE = "leave_session";
const WEEK_SECONDS = 60 * 60 * 24 * 7;

export type User = {
  id: number;
  name: string;
  email: string;
  team: string;
  role: "member" | "manager";
  isAdmin: boolean;
};

type PersonRow = {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  team: string;
  role: "member" | "manager";
  is_admin: number;
};

export function toUser(row: PersonRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    team: row.team,
    role: row.role,
    isAdmin: row.is_admin === 1,
  };
}

export async function findPersonByEmail(email: string): Promise<PersonRow | undefined> {
  const [row] = await sql<PersonRow[]>`SELECT * FROM people WHERE email = ${email}`;
  return row;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

function sign(personId: number): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return createHmac("sha256", secret).update(String(personId)).digest("hex");
}

export function startSession(event: H3Event, personId: number): void {
  setCookie(event, SESSION_COOKIE, `${personId}.${sign(personId)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: WEEK_SECONDS,
  });
}

export function endSession(event: H3Event): void {
  deleteCookie(event, SESSION_COOKIE, { path: "/" });
}

export async function currentUser(event: H3Event): Promise<User | null> {
  const token = getCookie(event, SESSION_COOKIE);
  if (!token) return null;
  const [idPart, signature] = token.split(".");
  const id = Number(idPart);
  if (!Number.isInteger(id) || !signature) return null;

  const expected = Buffer.from(sign(id));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  const [row] = await sql<PersonRow[]>`SELECT * FROM people WHERE id = ${id}`;
  return row ? toUser(row) : null;
}

export async function requireUser(event: H3Event): Promise<User> {
  const user = await currentUser(event);
  if (!user) throw createError({ statusCode: 401, statusMessage: "Please sign in" });
  return user;
}
