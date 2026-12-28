"use client";

import { useState, type FormEvent } from "react";
import { todayInLocalTime } from "@/lib/date";

type Member = {
  id: number;
  name: string;
  checkedInToday: boolean;
  lastCheckin: string | null;
};

type Result = {
  date: string;
  total: number;
  checkedIn: number;
  missing: Member[];
  members: Member[];
};

export function AdminView() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, date: todayInLocalTime() }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Something went wrong.");
        setResult(null);
      } else {
        setResult(data as Result);
      }
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-paper text-ink px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-black tracking-[-0.05em]">Admin view</h1>
        <p className="mt-2 text-sm text-muted">
          See who has not checked in today. Enter the admin code to continue.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
          <input
            type="password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Admin code"
            className="h-11 flex-1 rounded-xl border-2 border-ink/10 bg-card px-3.5 text-sm font-bold outline-none focus:border-ink"
          />
          <button
            type="submit"
            disabled={busy}
            className="h-11 rounded-full bg-ink px-6 text-sm font-extrabold text-paper transition hover:bg-forest disabled:cursor-wait disabled:opacity-60"
          >
            {busy ? "Loading..." : "View"}
          </button>
        </form>

        {error && (
          <p className="mt-4 text-sm font-bold text-[#8c2f1c]">{error}</p>
        )}

        {result && (
          <div className="mt-6">
            <p className="text-sm font-bold text-muted">
              {result.checkedIn} of {result.total} checked in today ({result.date})
            </p>

            <h2 className="mt-4 text-xl font-black tracking-[-0.04em]">
              Not checked in today ({result.missing.length})
            </h2>
            <div className="mt-3 grid gap-2">
              {result.missing.length === 0 && (
                <p className="text-sm font-bold text-forest">Everyone checked in. Nice.</p>
              )}
              {result.missing.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-2xl border border-ink/10 bg-card px-4 py-3"
                >
                  <span className="text-sm font-extrabold">{m.name}</span>
                  <span className="text-xs font-bold text-muted">
                    Last check-in: {m.lastCheckin ?? "never"}
                  </span>
                </div>
              ))}
            </div>

            <h2 className="mt-6 text-xl font-black tracking-[-0.04em]">All members</h2>
            <div className="mt-3 grid gap-2">
              {result.members.map((m) => (
                <div
                  key={m.id}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                    m.checkedInToday
                      ? "border-forest/20 bg-lime/20"
                      : "border-ink/10 bg-card"
                  }`}
                >
                  <span className="text-sm font-extrabold">{m.name}</span>
                  <span className="text-xs font-bold text-muted">
                    {m.checkedInToday ? "Checked in" : "Not yet"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}