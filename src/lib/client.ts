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

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
