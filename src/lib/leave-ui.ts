/**
 * Shared client helpers for leave API calls and date formatting.
 */
export type LeaveStatus = "pending" | "approved" | "declined" | "cancelled";

export type LeaveBalance = {
  year: number;
  totalDays: number;
  usedDays: number;
  pendingDays: number;
  daysLeft: number;
};

export type LeaveItem = {
  id: number;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  decisionNote: string;
  days: number;
};

export type LeaveResponse = {
  balance: LeaveBalance;
  requests: LeaveItem[];
};

export async function apiJson<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      const data = JSON.parse(text) as { statusMessage?: string; message?: string };
      message = data.statusMessage ?? data.message ?? message;
    } catch {
      // Keep the generic message when the server did not return JSON.
    }
    throw new Error(message);
  }
  return JSON.parse(text) as T;
}

export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function formatLeaveRange(start: string, end: string): string {
  const fmt = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  return start === end ? fmt(start) : `${fmt(start)} to ${fmt(end)}`;
}

export function formatShortDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
