"use client";

import { useState, type FormEvent } from "react";
import { postJson } from "@/lib/client";
import { todayInLocalTime } from "@/lib/date";
import type { Dashboard } from "@/lib/types";
import { Logo } from "./logo";

type Mode = "login" | "register";

type AuthScreenProps = {
  onSignedIn: (dashboard: Dashboard) => void;
};

export function AuthScreen({ onSignedIn }: AuthScreenProps) {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"form" | "demo" | null>(null);

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setError(null);
    setPin("");
  }

  async function signIn(payload: Record<string, unknown>, path: string) {
    const result = await postJson(path, {
      ...payload,
      date: todayInLocalTime(),
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSignedIn(result.data);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy("form");
    await signIn(
      mode === "register"
        ? {
            name,
            pin,
            inviteCode,
            email,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }
        : { name, pin },
      `/api/auth/${mode}`,
    );
    setBusy(null);
  }

  async function handleDemo() {
    setError(null);
    setBusy("demo");
    await signIn({ name: "Maya", pin: "1234" }, "/api/auth/login");
    setBusy(null);
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-6xl items-center gap-5 p-4 sm:p-6 lg:grid-cols-[1.12fr_0.88fr] lg:gap-8">
      <section className="relative flex flex-col overflow-hidden rounded-[2rem] bg-ink px-6 py-7 text-paper sm:px-10 sm:py-10 lg:min-h-[680px]">
        <div className="paper-grid pointer-events-none absolute inset-0 opacity-25" />
        <div className="relative">
          <Logo light />
        </div>

        <div className="relative mt-10 lg:my-auto">
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-lime">
            33 people. One year.
          </p>
          <h1 className="mt-4 max-w-xl text-[clamp(3rem,8vw,5.4rem)] font-black leading-[0.9] tracking-[-0.06em]">
            Show up.
            <br />
            <span className="text-lime">Every day.</span>
            <br />
            Together.
          </h1>
                      <p className="mt-5 max-w-md text-[15px] leading-relaxed text-paper/75">
            Daily check-ins, steps, calories and one weigh-in a week. The squad
            chat stays on WhatsApp. This is where the week lives.
          </p>
          <p className="mt-4 max-w-md text-sm italic text-paper/60">
            "Discipline is choosing between what you want now and what you want most."
            — Abraham Lincoln
          </p>
        </div>

        <div className="relative mt-10 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-bold uppercase tracking-[0.18em] text-paper/55">
          <span>No chat</span>
          <span aria-hidden="true">/</span>
          <span>No squads</span>
          <span aria-hidden="true">/</span>
          <span>Just show up</span>
        </div>
      </section>

      <section className="mx-auto w-full max-w-md">
        <div className="card p-6 sm:p-8">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
                Members only
              </p>
              <h2 className="mt-1.5 text-3xl font-black tracking-[-0.045em]">
                {mode === "login" ? "Welcome back." : "Join the squad."}
              </h2>
            </div>
            <span className="mt-1 rounded-full bg-lime px-3 py-1 text-[11px] font-black">
              2027
            </span>
            <button
              type="button"
              onClick={() => {
                const isDark = document.documentElement.classList.toggle("dark");
                try {
                  localStorage.setItem("showup-theme", isDark ? "dark" : "light");
                } catch {}
              }}
              className="mt-1 grid h-8 w-8 place-items-center rounded-full border border-ink/20 text-sm transition hover:border-ink hover:bg-card"
              aria-label="Toggle dark mode"
            >
              <span className="dark:hidden">☾</span>
              <span className="hidden dark:inline">☀</span>
            </button>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {mode === "login"
              ? "Sign in with your name and PIN. Your check-in takes less than a minute."
              : "Create your account with the invite code from the squad."}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                Name
              </span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                minLength={2}
                maxLength={30}
                autoComplete="username"
                placeholder="Your name"
                className="mt-1.5 h-12 w-full rounded-2xl border-2 border-ink/10 bg-paper/60 px-4 text-[15px] font-semibold outline-none transition placeholder:text-ink/30 focus:border-ink focus:bg-card"
              />
            </label>

            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                PIN
              </span>
              <input
                value={pin}
                onChange={(event) =>
                  setPin(event.target.value.replace(/\D/g, "").slice(0, 8))
                }
                required
                type="password"
                inputMode="numeric"
                minLength={4}
                maxLength={8}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder="4 to 8 digits"
                className="mt-1.5 h-12 w-full rounded-2xl border-2 border-ink/10 bg-paper/60 px-4 text-[15px] font-semibold tracking-[0.2em] outline-none transition placeholder:tracking-normal placeholder:text-ink/30 focus:border-ink focus:bg-card"
              />
            </label>

            {mode === "register" && (
              <>
                <label className="block">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                    Invite code
                  </span>
                  <input
                    value={inviteCode}
                    onChange={(event) => setInviteCode(event.target.value)}
                    required
                    autoComplete="off"
                    placeholder="Ask the squad admin"
                    className="mt-1.5 h-12 w-full rounded-2xl border-2 border-ink/10 bg-paper/60 px-4 text-[15px] font-semibold outline-none transition placeholder:text-ink/30 focus:border-ink focus:bg-card"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                    Email (optional)
                  </span>
                  <input
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    className="mt-1.5 h-12 w-full rounded-2xl border-2 border-ink/10 bg-paper/60 px-4 text-[15px] font-semibold outline-none transition placeholder:text-ink/30 focus:border-ink focus:bg-card"
                  />
                </label>
              </>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-2xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm font-semibold leading-snug text-coral"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy !== null}
              className="h-12 w-full rounded-full bg-ink px-5 text-sm font-extrabold text-paper transition hover:bg-forest disabled:cursor-wait disabled:opacity-60"
            >
              {busy === "form"
                ? mode === "login"
                  ? "Signing in..."
                  : "Creating account..."
                : mode === "login"
                  ? "Sign in"
                  : "Join the squad"}
            </button>
          </form>

          <div className="mt-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
            <span className="h-px flex-1 bg-ink/10" />
            or
            <span className="h-px flex-1 bg-ink/10" />
          </div>

          <button
            type="button"
            onClick={handleDemo}
            disabled={busy !== null}
            className="mt-5 flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-ink/10 bg-paper/60 px-4 py-3 text-left transition hover:border-ink disabled:cursor-wait disabled:opacity-60"
          >
            <span>
              <span className="block text-sm font-extrabold">Try the demo</span>
              <span className="mt-0.5 block text-xs text-muted">
                Sign in as Maya with PIN 1234
              </span>
            </span>
            <span aria-hidden="true" className="text-lg font-black">
              →
            </span>
          </button>

          <p className="mt-6 text-center text-sm text-muted">
            {mode === "login" ? "New here?" : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={() => switchMode(mode === "login" ? "register" : "login")}
              className="font-extrabold text-ink underline decoration-2 underline-offset-4 hover:decoration-coral"
            >
              {mode === "login" ? "Join with an invite code" : "Sign in instead"}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
