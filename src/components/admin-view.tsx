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
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [broadcastBusy, setBroadcastBusy] = useState(false);
  const [broadcastNotice, setBroadcastNotice] = useState<string | null>(null);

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
        try {
          localStorage.removeItem("oneday_admin_ok");
        } catch {
          // ignore
        }
      } else {
        setResult(data as Result);
        try {
          localStorage.setItem("oneday_admin_ok", "1");
        } catch {
          // ignore
        }
      }
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function handleBroadcast() {
    setBroadcastBusy(true);
    setBroadcastNotice(null);
    try {
      const response = await fetch("/api/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, message: broadcastMessage }),
      });
      const data = await response.json();
      if (!response.ok) {
        setBroadcastNotice(data.error || "Broadcast failed.");
        try {
          localStorage.removeItem("oneday_admin_ok");
        } catch {
          // ignore
        }
      } else {
        setBroadcastNotice(`Broadcast sent to ${data.sent} of ${data.total} subscribers.`);
        setBroadcastMessage("");
        try {
          localStorage.setItem("oneday_admin_ok", "1");
        } catch {
          // ignore
        }
      }
    } catch {
      setBroadcastNotice("Could not reach the server.");
    } finally {
      setBroadcastBusy(false);
    }
  }

  async function handleExport() {
    try {
      const response = await fetch("/api/admin/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (!response.ok) {
        const data = await response.json();
        setBroadcastNotice(data.error || "Export failed.");
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "oneday-better-2027-group.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setBroadcastNotice("Could not reach the server.");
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

        <div className="mt-6 rounded-2xl border border-ink/10 bg-card p-4">
          <p className="text-sm font-extrabold">Send a group message</p>
          <p className="mt-1 text-xs text-muted">
            Sends a push notification and shows a banner in the app.
          </p>
          <textarea
            value={broadcastMessage}
            onChange={(e) => setBroadcastMessage(e.target.value)}
            placeholder="Message to the group"
            className="mt-3 h-20 w-full rounded-xl border-2 border-ink/10 bg-paper/60 px-3.5 text-sm font-bold outline-none focus:border-ink"
          />
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleBroadcast}
              disabled={broadcastBusy || !code}
              className="h-10 rounded-full bg-ink px-5 text-xs font-extrabold text-paper transition hover:bg-forest disabled:cursor-wait disabled:opacity-60"
            >
              {broadcastBusy ? "Sending..." : "Send broadcast"}
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={!code}
              className="h-10 rounded-full border-2 border-ink bg-card px-5 text-xs font-extrabold text-ink transition hover:bg-ink hover:text-paper disabled:cursor-wait disabled:opacity-60"
            >
              Export group data (CSV)
            </button>
          </div>
          {broadcastNotice && (
            <p className="mt-2 text-xs font-bold text-muted">{broadcastNotice}</p>
          )}
        </div>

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