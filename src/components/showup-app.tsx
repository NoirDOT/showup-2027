"use client";

import { useEffect, useState } from "react";
import { todayInLocalTime } from "@/lib/date";
import type { Dashboard } from "@/lib/types";
import { AuthScreen } from "./auth-screen";
import { DashboardView } from "./dashboard";
import { Logo } from "./logo";

type View =
  | { kind: "loading" }
  | { kind: "auth" }
  | { kind: "app"; data: Dashboard };

export function ShowUpApp() {
  const [view, setView] = useState<View>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(`/api/me?date=${todayInLocalTime()}`, {
          cache: "no-store",
        });
        if (response.ok) {
          const data = (await response.json()) as Dashboard;
          if (!cancelled) setView({ kind: "app", data });
          return;
        }
      } catch {
        // Show the sign-in screen if the server cannot be reached.
      }
      if (!cancelled) setView({ kind: "auth" });
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (view.kind === "loading") {
    return (
      <main className="grid min-h-screen place-items-center px-4">
        <div className="flex flex-col items-center gap-4">
          <Logo />
          <p className="text-sm font-semibold text-muted">Loading your week...</p>
        </div>
      </main>
    );
  }

  if (view.kind === "auth") {
    return (
      <AuthScreen
        onSignedIn={(data) => setView({ kind: "app", data })}
      />
    );
  }

  return (
    <DashboardView
      initial={view.data}
      onSignedOut={() => setView({ kind: "auth" })}
    />
  );
}
