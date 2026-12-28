import type { Dashboard } from "./types";

export type PostResult =
  | { ok: true; data: Dashboard }
  | { ok: false; error: string; status: number };

export async function postJson(path: string, body: unknown): Promise<PostResult> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const message =
        payload &&
        typeof payload === "object" &&
        "error" in payload &&
        typeof (payload as { error: unknown }).error === "string"
          ? (payload as { error: string }).error
          : "Something went wrong. Try again.";
      return { ok: false, error: message, status: response.status };
    }

    return { ok: true, data: payload as Dashboard };
  } catch {
    if (path === "/api/checkin") {
      queueOfflineCheckin(body);
      return {
        ok: false,
        error: "Offline. Check-in saved locally and will sync when online.",
        status: 0,
      };
    }
    return {
      ok: false,
      error: "Could not reach the server. Check your connection and try again.",
      status: 0,
    };
  }
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-GB").format(value);
}

const OFFLINE_QUEUE_KEY = "showup-offline-checkins";

export function queueOfflineCheckin(body: unknown): void {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    const queue = raw ? JSON.parse(raw) : [];
    queue.push(body);
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore storage errors
  }
}

export async function syncOfflineCheckins(): Promise<boolean> {
  let synced = false;
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    const queue = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(queue) || queue.length === 0) return false;
    const remaining: unknown[] = [];
    for (const body of queue) {
      try {
        const response = await fetch("/api/checkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (response.ok) synced = true;
        else remaining.push(body);
      } catch {
        remaining.push(body);
      }
    }
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
  } catch {
    // ignore
  }
  return synced;
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
