"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatNumber, initials, postJson, syncOfflineCheckins } from "@/lib/client";
import { formatLongDate, formatShortDate } from "@/lib/date";
import type { Dashboard, Member, WeekDay } from "@/lib/types";
import { Logo } from "./logo";

type Notice = { kind: "ok" | "error"; text: string } | null;
type Notify = (notice: Notice) => void;

type FormProps = {
  data: Dashboard;
  onUpdate: (data: Dashboard) => void;
  onNotice: Notify;
};

const SMALL_INPUT =
  "mt-1.5 h-11 w-full rounded-xl border-2 border-ink/10 bg-paper/60 px-3.5 text-sm font-bold outline-none transition placeholder:font-medium placeholder:text-ink/25 focus:border-ink focus:bg-card";

export function DashboardView({
  initial,
  onSignedOut,
}: {
  initial: Dashboard;
  onSignedOut: () => void;
}) {
  const [data, setData] = useState(initial);
  const [notice, setNotice] = useState<Notice>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    async function sync() {
      const synced = await syncOfflineCheckins();
      if (synced) {
        try {
          const response = await fetch(`/api/me?date=${data.date}`, { cache: "no-store" });
          if (response.ok) setData(await response.json());
        } catch {
          // ignore
        }
      }
    }
    sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [data.date]);

  const inToday = data.members.filter((member) => member.checkedInToday).length;
  const firstName = data.user.name.split(" ")[0] || data.user.name;
  const shareUrl = buildShareUrl(data);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not sign out.");
      onSignedOut();
    } catch {
      setNotice({ kind: "error", text: "Could not sign out. Try again." });
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-ink/10 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                const isDark = document.documentElement.classList.toggle("dark");
                try {
                  localStorage.setItem("showup-theme", isDark ? "dark" : "light");
                } catch {}
              }}
              className="dark-toggle"
              aria-label="Toggle dark mode"
            >
              <span className="dark:hidden">☾</span>
              <span className="hidden dark:inline">☀</span>
              <span className="text-sm font-bold">Theme</span>
            </button>
            <span className="hidden items-center gap-2 rounded-full border border-ink/10 bg-card px-3 py-1.5 text-sm font-extrabold sm:inline-flex">
              <span
                className="grid h-6 w-6 place-items-center rounded-full bg-ink text-[11px] text-lime"
                aria-hidden="true"
              >
                {initials(data.user.name)}
              </span>
              {data.user.name}
              {data.user.nickname && (
                <span className="text-muted">({data.user.nickname})</span>
              )}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="h-9 rounded-full border border-ink/15 px-4 text-sm font-extrabold text-ink transition hover:border-ink hover:bg-card disabled:cursor-wait disabled:opacity-60"
            >
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[13px] font-extrabold uppercase tracking-[0.2em] text-muted">
              {formatLongDate(data.date)}
            </p>
            <h1 className="mt-1.5 text-3xl font-black tracking-[-0.05em] sm:text-4xl">
              Today, {firstName}.
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
              "Success is the sum of small efforts, repeated day in and day out." — Robert Collier
            </p>
          </div>
          <a
            href={shareUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-full border-2 border-ink bg-lime px-5 text-sm font-extrabold text-ink transition hover:-translate-y-0.5 hover:shadow-[0_6px_0_#172019] sm:self-auto"
          >
            Share my week on WhatsApp
            <span aria-hidden="true">↗</span>
          </a>
        </div>

        <BroadcastBanner />

        {notice && (
          <div
            role={notice.kind === "error" ? "alert" : "status"}
            className={`mt-5 flex items-start justify-between gap-4 rounded-2xl border px-4 py-3 text-sm font-bold ${
              notice.kind === "error"
                ? "border-coral/40 bg-coral/10 text-coral"
                : "border-forest/20 bg-lime text-ink"
            }`}
          >
            <span className="leading-snug">{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss message"
              className="-mr-1 grid h-6 w-6 shrink-0 place-items-center rounded-full text-base leading-none hover:bg-ink/10"
            >
              ×
            </button>
          </div>
        )}

        <section
          aria-label="Your numbers"
          className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          <StatCard
            label="Check-in streak"
            value={String(data.checkinStreak)}
            unit={data.checkinStreak === 1 ? "day" : "days"}
            note={
              data.today
                ? "Checked in today. Keep it up."
                : data.checkinStreak === 0
                  ? "Check in today to start."
                  : "Check in today to keep it."
            }
            tone="lime"
          />
          <StatCard
            label="Exercise streak"
            value={String(data.exerciseStreak)}
            unit={data.exerciseStreak === 1 ? "day" : "days"}
            note={
              data.today?.exerciseMinutes
                ? "Exercise logged today."
                : "Any exercise minutes count."
            }
            tone="dark"
          />
          <StatCard
            label="Weekly goals"
            value={`${data.progress.goalsMet}/4`}
            note={
              data.progress.goalsMet === 4
                ? "All four goals are hit."
                : "Goals hit so far this week."
            }
          />
          <StatCard
            label="Squad today"
            value={`${inToday}/${data.memberCount}`}
            note="Checked in so far today."
          />
        </section>

        <MilestoneBadges data={data} />

        <SquadCard data={data} onUpdate={setData} onNotice={setNotice} />

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <DailyCheckinForm
              key={data.today?.updatedAt ?? "not-checked-in"}
              data={data}
              onUpdate={setData}
              onNotice={setNotice}
            />
            <WeekProgressCard data={data} />
          </div>

          <div className="space-y-6 lg:col-span-5">
            <WeightCard
              key={
                data.weight
                  ? `${data.weight.date}-${data.weight.weightKg}`
                  : "no-weight"
              }
              data={data}
              onUpdate={setData}
              onNotice={setNotice}
            />
            <WeightTrendCard />
            <WeeklyGoalsForm
              key={`${data.goals.weekStart}-${data.goals.calorieGoal}-${data.goals.calorieDaysGoal}-${data.goals.stepGoal}-${data.goals.stepDaysGoal}-${data.goals.exerciseDaysGoal}-${data.goals.restDaysGoal}`}
              data={data}
              onUpdate={setData}
              onNotice={setNotice}
            />
          </div>
        </div>

        <SquadBoard data={data} inToday={inToday} />

        <MySquadBoard data={data} />

        <StreakFreezeCard data={data} onUpdate={setData} onNotice={setNotice} />

        <Leaderboard data={data} />

        <WeeklyChallengeCard data={data} />

        <LeaderboardNameCard data={data} onUpdate={setData} onNotice={setNotice} />

        <ToolsSection />
        <ProfilePhotoCard />
        <PwaInstallPrompt />


      </main>
    </div>
  );
}

function StatCard({
  label,
  value,
  unit,
  note,
  tone = "card",
}: {
  label: string;
  value: string;
  unit?: string;
  note: string;
  tone?: "card" | "lime" | "dark";
}) {
  const toneClass =
    tone === "lime"
      ? "border-ink/10 bg-lime text-ink"
      : tone === "dark"
        ? "border-ink bg-ink text-paper"
        : "border-ink/10 bg-card text-ink";
  const mutedClass = tone === "dark" ? "text-paper/65" : "text-ink/60";

  return (
    <div className={`rounded-[1.5rem] border p-4 sm:p-5 ${toneClass}`}>
      <div className="flex items-start justify-between gap-2">
        <p
          className={`text-[12px] font-extrabold uppercase tracking-[0.1em] ${
            tone === "dark" ? "text-paper/65" : "text-ink/65"
          }`}
        >
          {label}
        </p>
        <span
          aria-hidden="true"
          className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
            tone === "dark" ? "bg-lime" : "bg-ink"
          }`}
        />
      </div>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span className="number text-4xl font-black sm:text-[2.6rem]">{value}</span>
        {unit && <span className={`text-sm font-bold ${mutedClass}`}>{unit}</span>}
      </p>
      <p className={`mt-1.5 text-[13px] font-semibold leading-snug ${mutedClass}`}>
        {note}
      </p>
    </div>
  );
}

function DailyCheckinForm({ data, onUpdate, onNotice }: FormProps) {
  const [calories, setCalories] = useState(
    data.today?.calories?.toString() ?? "",
  );
  const [steps, setSteps] = useState(data.today?.steps?.toString() ?? "");
  const [exercise, setExercise] = useState(
    data.today?.exerciseMinutes?.toString() ?? "",
  );
  const [busy, setBusy] = useState(false);
  const checkedIn = data.today !== null;

  function cleanNumber(value: string): string {
    return value.replace(/\D/g, "").slice(0, 6);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const result = await postJson("/api/checkin", {
      date: data.date,
      calories: calories.trim() === "" ? null : Number(calories),
      steps: steps.trim() === "" ? null : Number(steps),
      exerciseMinutes: exercise.trim() === "" ? null : Number(exercise),
    });
    setBusy(false);

    if (!result.ok) {
      onNotice({ kind: "error", text: result.error });
      return;
    }

    onUpdate(result.data);
    onNotice({
      kind: "ok",
      text: checkedIn
        ? "Daily check-in updated."
        : "Daily check-in saved. Your streak is updated.",
    });
  }

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Daily check-in</p>
          <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">
            How did today go?
          </h2>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-black uppercase tracking-[0.1em] ${
            checkedIn ? "bg-lime text-ink" : "bg-paper text-muted"
          }`}
        >
          {checkedIn ? "Checked in" : "Not yet"}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Calories
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={calories}
              onChange={(event) => setCalories(cleanNumber(event.target.value))}
              placeholder="0"
              aria-label="Calories eaten today"
              className="number mt-1.5 h-14 w-full rounded-2xl border-2 border-ink/10 bg-paper/60 px-4 text-2xl font-black outline-none transition placeholder:text-ink/25 focus:border-ink focus:bg-card"
            />
            <span className="mt-1.5 block text-[13px] font-semibold text-muted">
              Goal: {formatNumber(data.goals.calorieGoal)} kcal or less
            </span>
          </label>

          <label className="block">
            <span className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Steps
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={steps}
              onChange={(event) => setSteps(cleanNumber(event.target.value))}
              placeholder="0"
              aria-label="Steps walked today"
              className="number mt-1.5 h-14 w-full rounded-2xl border-2 border-ink/10 bg-paper/60 px-4 text-2xl font-black outline-none transition placeholder:text-ink/25 focus:border-ink focus:bg-card"
            />
            <span className="mt-1.5 block text-[13px] font-semibold text-muted">
              Goal: {formatNumber(data.goals.stepGoal)} steps
            </span>
          </label>

          <label className="block">
            <span className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Exercise
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={exercise}
              onChange={(event) => setExercise(cleanNumber(event.target.value))}
              placeholder="0"
              aria-label="Exercise minutes today"
              className="number mt-1.5 h-14 w-full rounded-2xl border-2 border-ink/10 bg-paper/60 px-4 text-2xl font-black outline-none transition placeholder:text-ink/25 focus:border-ink focus:bg-card"
            />
            <span className="mt-1.5 block text-[13px] font-semibold text-muted">
              Minutes · {data.progress.exerciseDaysMet}/{data.goals.exerciseDaysGoal}{" "}
              days this week
            </span>
          </label>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-ink/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-relaxed text-muted">
            Leave a field blank if you did not track it. Saving counts as your daily check-in.
          </p>
          <button
            type="submit"
            disabled={busy}
            className="h-12 shrink-0 rounded-full bg-ink px-6 text-sm font-extrabold text-paper transition hover:bg-forest disabled:cursor-wait disabled:opacity-60"
          >
            {busy
              ? "Saving..."
              : checkedIn
                ? "Update check-in"
                : "Save check-in"}
          </button>
        </div>
      </form>
    </section>
  );
}

function WeekProgressCard({ data }: { data: Dashboard }) {
  const { goals, progress, days } = data;
  const items = [
    {
      label: "Under calorie budget",
      value: progress.calorieDaysMet,
      target: goals.calorieDaysGoal,
      detail: `${formatNumber(goals.calorieGoal)} kcal per day`,
      bar: "bg-lime",
    },
    {
      label: "Step goal hit",
      value: progress.stepDaysMet,
      target: goals.stepDaysGoal,
      detail: `${formatNumber(goals.stepGoal)} steps per day`,
      bar: "bg-forest",
    },
    {
      label: "Exercise days",
      value: progress.exerciseDaysMet,
      target: goals.exerciseDaysGoal,
      detail: "Any exercise minutes count",
      bar: "bg-coral",
    },
    {
      label: "Weekly weigh-in",
      value: progress.weighedIn ? 1 : 0,
      target: 1,
      detail: progress.weighedIn ? "Done for this week" : "Not logged yet",
      bar: "bg-ink",
    },
  ];

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <p className="eyebrow">This week</p>
          <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">
            Your scorecard.
          </h2>
        </div>
        <span className="inline-flex shrink-0 self-start rounded-full border border-ink/10 bg-paper px-3 py-1 text-[13px] font-extrabold">
          {progress.goalsMet} of 4 goals hit
        </span>
      </div>
      <p className="mt-2 text-sm italic text-muted" style={{ marginBottom: 0 }}>
        "It is not about perfect. It is about effort, and showing up." — Unknown
      </p>

      <div className="mt-5 space-y-4">
        {items.map((item) => (
          <GoalBar key={item.label} {...item} />
        ))}
      </div>

      <div className="mt-6 border-t border-ink/10 pt-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-muted">
            Monday to Sunday
          </p>
          <p className="text-[13px] font-bold text-muted">
            {progress.checkinDays} of 7 check-ins
          </p>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-2">
          {days.map((day) => (
            <DayDot key={day.date} day={day} />
          ))}
        </div>
        <p className="mt-2 text-[12px] font-semibold text-muted">
          Coral dot = exercise · Green dot = step goal
        </p>
      </div>
    </section>
  );
}

function GoalBar({
  label,
  value,
  target,
  detail,
  bar,
}: {
  label: string;
  value: number;
  target: number;
  detail: string;
  bar: string;
}) {
  const percent =
    target <= 0 ? 100 : Math.min(100, Math.round((value / target) * 100));
  const labelValue = target <= 0 ? "Off" : `${value}/${target}`;

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-extrabold">{label}</p>
        <p className="number text-sm font-extrabold text-muted">{labelValue}</p>
      </div>
      <div
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-ink/8"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={target || 1}
        aria-valuenow={Math.min(value, target || 1)}
      >
        <div
          className={`h-full rounded-full ${bar}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-1.5 text-[13px] font-semibold text-muted">{detail}</p>
    </div>
  );
}

function DayDot({ day }: { day: WeekDay }) {
  const circleClass = day.checkedIn
    ? "border-ink bg-ink text-lime"
    : day.isToday
      ? "border-ink bg-lime text-ink"
      : day.isFuture
        ? "border-ink/10 bg-transparent text-ink/25"
        : "border-ink/15 bg-card text-ink/45";

  return (
    <div className="text-center">
      <p
        className={`text-[12px] font-extrabold uppercase ${
          day.isToday ? "text-ink" : "text-muted"
        }`}
      >
        {day.weekday}
      </p>
      <div
        aria-label={`${day.weekday} ${day.day}: ${
          day.checkedIn ? "checked in" : day.isFuture ? "upcoming" : "not checked in"
        }`}
        className={`number mx-auto mt-1.5 grid h-9 w-9 place-items-center rounded-full border-2 text-sm font-black ${circleClass}`}
      >
        {day.checkedIn ? "✓" : day.day}
      </div>
      <div className="mt-1.5 flex h-1.5 items-center justify-center gap-1">
        {day.exercised && (
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-coral" />
        )}
        {day.stepsMet && (
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-forest" />
        )}
      </div>
    </div>
  );
}

function WeightCard({ data, onUpdate, onNotice }: FormProps) {
  const [weight, setWeight] = useState(
    data.weight ? String(data.weight.weightKg) : "",
  );
  const [busy, setBusy] = useState(false);
  const logged = data.weight !== null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = weight.trim().replace(",", ".");
    if (value === "" || !Number.isFinite(Number(value))) {
      onNotice({ kind: "error", text: "Enter your weight in kg." });
      return;
    }

    setBusy(true);
    const result = await postJson("/api/weight", {
      date: data.date,
      weightKg: Number(value),
    });
    setBusy(false);

    if (!result.ok) {
      onNotice({ kind: "error", text: result.error });
      return;
    }

    onUpdate(result.data);
    onNotice({
      kind: "ok",
      text: logged ? "Weekly weigh-in updated." : "Weekly weigh-in saved.",
    });
  }

  return (
    <section className="rounded-[1.5rem] border border-ink bg-ink p-5 text-paper shadow-[0_18px_40px_-30px_rgba(23,32,25,0.55)] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-extrabold uppercase tracking-[0.1em] text-paper/60">
            Weekly weigh-in
          </p>
          <h2 className="mt-1.5 text-2xl font-black tracking-[-0.04em] text-paper">
            One number. Once a week.
          </h2>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-black uppercase tracking-[0.1em] ${
            logged
              ? "bg-lime text-ink"
              : "border border-paper/25 text-paper/70"
          }`}
        >
          {logged ? "Logged" : "Not yet"}
        </span>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-paper/70">
        Only you can see this number. It is never shown on the squad board.
      </p>
      <p className="mt-2 text-sm italic text-paper/60">
        "The scale is a tool, not a judge." — Unknown
      </p>

      <form onSubmit={handleSubmit} className="mt-5">
        <label className="block">
          <span className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-paper/60">
            Weight (kg)
          </span>
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            min="25"
            max="400"
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
            placeholder="82.4"
            className="number mt-1.5 h-14 w-full rounded-2xl border-2 border-paper/20 bg-paper/10 px-4 text-2xl font-black text-paper outline-none transition placeholder:text-paper/25 focus:border-lime focus:bg-paper/15"
          />
        </label>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] font-semibold leading-snug text-paper/60">
            {logged && data.weight
              ? `Saved: ${data.weight.weightKg} kg on ${formatShortDate(data.weight.date)}.`
              : "Counts toward your four weekly goals."}
          </p>
          <button
            type="submit"
            disabled={busy}
            className="h-11 shrink-0 rounded-full bg-lime px-5 text-sm font-extrabold text-ink transition hover:bg-paper disabled:cursor-wait disabled:opacity-60"
          >
            {busy ? "Saving..." : logged ? "Update weight" : "Log weight"}
          </button>
        </div>
      </form>
    </section>
  );
}

function WeeklyGoalsForm({ data, onUpdate, onNotice }: FormProps) {
  const [calorieGoal, setCalorieGoal] = useState(
    String(data.goals.calorieGoal),
  );
  const [calorieDaysGoal, setCalorieDaysGoal] = useState(
    String(data.goals.calorieDaysGoal),
  );
  const [stepGoal, setStepGoal] = useState(String(data.goals.stepGoal));
  const [stepDaysGoal, setStepDaysGoal] = useState(
    String(data.goals.stepDaysGoal),
  );
  const [exerciseDaysGoal, setExerciseDaysGoal] = useState(
    String(data.goals.exerciseDaysGoal),
  );
  const [restDaysGoal, setRestDaysGoal] = useState(
    String(data.goals.restDaysGoal),
  );
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const result = await postJson("/api/goals", {
      date: data.date,
      calorieGoal: Number(calorieGoal),
      calorieDaysGoal: Number(calorieDaysGoal),
      stepGoal: Number(stepGoal),
      stepDaysGoal: Number(stepDaysGoal),
      exerciseDaysGoal: Number(exerciseDaysGoal),
      restDaysGoal: Number(restDaysGoal),
    });
    setBusy(false);

    if (!result.ok) {
      onNotice({ kind: "error", text: result.error });
      return;
    }

    onUpdate(result.data);
    onNotice({ kind: "ok", text: "Weekly goals saved." });
  }

  return (
    <section className="card p-5 sm:p-6">
      <p className="eyebrow">Weekly goals</p>
      <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">Set the bar.</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        A new week starts every Monday. Your goals copy forward automatically.
      </p>
      <p className="mt-2 text-sm italic text-muted">
        "Set the bar. Then raise it." — Unknown
      </p>

      <form onSubmit={handleSubmit} className="mt-5">
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Calories per day
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={800}
              max={10000}
              step={50}
              required
              value={calorieGoal}
              onChange={(event) => setCalorieGoal(event.target.value)}
              className={`${SMALL_INPUT} number`}
            />
          </label>

          <label className="block">
            <span className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Days under budget
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={7}
              step={1}
              required
              value={calorieDaysGoal}
              onChange={(event) => setCalorieDaysGoal(event.target.value)}
              className={`${SMALL_INPUT} number`}
            />
          </label>

          <label className="block">
            <span className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Steps per day
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={500}
              max={100000}
              step={500}
              required
              value={stepGoal}
              onChange={(event) => setStepGoal(event.target.value)}
              className={`${SMALL_INPUT} number`}
            />
          </label>

          <label className="block">
            <span className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Days hitting steps
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={7}
              step={1}
              required
              value={stepDaysGoal}
              onChange={(event) => setStepDaysGoal(event.target.value)}
              className={`${SMALL_INPUT} number`}
            />
          </label>

          <label className="col-span-2 block">
            <span className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Exercise days (0 to 7)
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={7}
              step={1}
              required
              value={exerciseDaysGoal}
              onChange={(event) => setExerciseDaysGoal(event.target.value)}
              className={`${SMALL_INPUT} number`}
            />
          </label>

          <label className="col-span-2 block">
            <span className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Planned rest days (0 to 7)
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={7}
              step={1}
              required
              value={restDaysGoal}
              onChange={(event) => setRestDaysGoal(event.target.value)}
              className={`${SMALL_INPUT} number`}
            />
          </label>
        </div>

        <p className="mt-3 text-[13px] font-semibold leading-relaxed text-muted">
          The weekly weigh-in is always once a week. Set a day target to 0 to turn
          that goal off.
        </p>

        <button
          type="submit"
          disabled={busy}
          className="mt-4 h-12 w-full rounded-full border-2 border-ink bg-card text-sm font-extrabold text-ink transition hover:bg-ink hover:text-paper disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? "Saving..." : "Save weekly goals"}
        </button>
      </form>
    </section>
  );
}

function SquadCard({ data, onUpdate, onNotice }: FormProps) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | "leave" | null>(null);

  async function send(
    action: "create" | "join" | "leave",
    extra: Record<string, unknown> = {},
  ) {
    setBusy(action);
    const result = await postJson("/api/squad", {
      action,
      date: data.date,
      ...extra,
    });
    setBusy(null);
    if (!result.ok) {
      onNotice({ kind: "error", text: result.error });
      return;
    }
    onUpdate(result.data);
    if (action === "create") {
      setName("");
      onNotice({ kind: "ok", text: "Squad created. Share the code so others can join." });
    } else if (action === "join") {
      setCode("");
      onNotice({ kind: "ok", text: `You joined ${result.data.squad?.name ?? "the squad"}.` });
    } else {
      onNotice({ kind: "ok", text: "You left your squad." });
    }
  }

  async function copyCode() {
    if (!data.squad) return;
    try {
      await navigator.clipboard.writeText(data.squad.code);
      onNotice({ kind: "ok", text: "Squad code copied." });
    } catch {
      onNotice({ kind: "error", text: "Could not copy. Select the code and copy it." });
    }
  }

  return (
    <section className="card mt-6 p-5 sm:p-6">
      <p className="eyebrow">Squads</p>
      <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">
        {data.squad ? data.squad.name : "Create or join a squad"}
      </h2>
      <p className="mt-2 text-sm italic text-muted">
        "Teamwork makes the dream work."
      </p>

      {data.squad ? (
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-muted">
              You are in this squad. {data.squad.memberCount}{" "}
              {data.squad.memberCount === 1 ? "member" : "members"}.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-xl border-2 border-ink/10 bg-paper px-3 py-1.5 text-lg font-black tracking-[0.2em]">
                {data.squad.code}
              </span>
              <button
                type="button"
                onClick={copyCode}
                className="h-9 rounded-full border border-ink/15 px-4 text-sm font-extrabold transition hover:border-ink hover:bg-paper"
              >
                Copy code
              </button>
            </div>
            <p className="mt-2 text-[13px] font-semibold text-muted">
              Share this code with friends so they can join your squad.
            </p>
          </div>
          <button
            type="button"
            onClick={() => send("leave")}
            disabled={busy !== null}
            className="h-11 shrink-0 self-start rounded-full border border-ink/15 px-5 text-sm font-extrabold text-muted transition hover:border-coral hover:text-coral disabled:cursor-wait disabled:opacity-60 sm:self-auto"
          >
            {busy === "leave" ? "Leaving..." : "Leave squad"}
          </button>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              send("create", { name });
            }}
            className="rounded-2xl border border-ink/10 bg-paper/40 p-4"
          >
            <label className="block text-sm font-extrabold" htmlFor="squad-name">
              Create a squad
            </label>
            <input
              id="squad-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Squad name"
              maxLength={40}
              className={SMALL_INPUT}
            />
            <button
              type="submit"
              disabled={busy !== null || name.trim().length < 2}
              className="mt-3 h-10 rounded-full bg-ink px-5 text-sm font-extrabold text-paper transition hover:bg-forest disabled:cursor-wait disabled:opacity-60"
            >
              {busy === "create" ? "Creating..." : "Create squad"}
            </button>
          </form>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              send("join", { code });
            }}
            className="rounded-2xl border border-ink/10 bg-paper/40 p-4"
          >
            <label className="block text-sm font-extrabold" htmlFor="squad-code">
              Join a squad
            </label>
            <input
              id="squad-code"
              type="text"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="Squad code"
              maxLength={12}
              className={`${SMALL_INPUT} tracking-[0.2em] uppercase`}
            />
            <button
              type="submit"
              disabled={busy !== null || code.trim().length < 4}
              className="mt-3 h-10 rounded-full bg-ink px-5 text-sm font-extrabold text-paper transition hover:bg-forest disabled:cursor-wait disabled:opacity-60"
            >
              {busy === "join" ? "Joining..." : "Join squad"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

function boardName(member: Member): string {
  return member.nicknameOnly && member.nickname ? member.nickname : member.name;
}

function boardSubName(member: Member): string | null {
  return member.nicknameOnly ? null : member.nickname;
}

function MemberRow({ member }: { member: Member }) {
  return (
    <div
      className={`flex items-center gap-3 border-b border-ink/8 py-3 ${
        member.isMe ? "-mx-3 rounded-2xl border-transparent bg-lime/35 px-3" : ""
      }`}
    >
      <span
        aria-hidden="true"
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-black ${
          member.checkedInToday
            ? "bg-ink text-lime"
            : "border border-ink/10 bg-paper text-muted"
        }`}
      >
        {initials(member.name)}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-extrabold">
            {boardName(member)}
            {boardSubName(member) && (
              <span className="font-bold text-muted"> ({boardSubName(member)})</span>
            )}
          </p>
          {member.isMe && (
            <span className="rounded-full bg-ink px-2 py-0.5 text-[12px] font-black uppercase tracking-[0.1em] text-lime">
              You
            </span>
          )}
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
              member.squadName
                ? "border border-ink/15 bg-paper text-ink"
                : "border border-dashed border-ink/15 text-muted"
            }`}
          >
            {member.squadName ?? "No squad"}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-bold">
          {member.checkedInToday ? (
            <>
              <span className="text-forest">Checked in</span>
              {member.stepsGoalMetToday && (
                <span className="rounded-full bg-forest/10 px-2 py-0.5 text-forest">
                  Steps goal ✓
                </span>
              )}
              {member.exercisedToday && (
                <span className="rounded-full bg-coral/15 px-2 py-0.5 text-coral">
                  Exercise ✓
                </span>
              )}
            </>
          ) : (
            <span className="text-muted">Not yet today</span>
          )}
        </div>
      </div>

      <div className="shrink-0 text-right">
        <p className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-muted">
          Check-in
        </p>
        <p className="number mt-0.5 text-xl font-black leading-none">
          {member.checkinStreak}
          <span className="ml-1 text-[12px] font-bold tracking-normal text-muted">
            {member.checkinStreak === 1 ? "day" : "days"}
          </span>
        </p>
        <p className="mt-1 text-[12px] font-semibold text-muted">
          Exercise: {member.exerciseStreak}{" "}
          {member.exerciseStreak === 1 ? "day" : "days"}
        </p>
      </div>
    </div>
  );
}

function SquadBoard({ data, inToday }: { data: Dashboard; inToday: number }) {
  return (
    <section className="card mt-6 p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Overall rankings</p>
          <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">
            Who showed up today?
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
            Everyone on ONEDAY BETTER 2027. Each person shows their squad next
            to their name. No calories or body weight here.
          </p>
          <p className="mt-2 text-sm italic text-muted">
            "Together we rise."
          </p>
        </div>
        <span className="inline-flex shrink-0 self-start rounded-full bg-ink px-3.5 py-1.5 text-sm font-extrabold text-lime sm:self-auto">
          {inToday} of {data.memberCount} in today
        </span>
      </div>

      <div className="mt-5 grid gap-x-8 md:grid-cols-2">
        {data.members.map((member) => (
          <MemberRow key={member.id} member={member} />
        ))}
      </div>
    </section>
  );
}

function MySquadBoard({ data }: { data: Dashboard }) {
  if (!data.squad) return null;
  const squad = data.squad;
  const members = data.members.filter((member) => member.squadId === squad.id);
  const inToday = members.filter((member) => member.checkedInToday).length;

  return (
    <section className="card mt-6 p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">My squad</p>
          <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">
            {squad.name}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
            Only the members of your squad. Code: {squad.code}
          </p>
        </div>
        <span className="inline-flex shrink-0 self-start rounded-full bg-ink px-3.5 py-1.5 text-sm font-extrabold text-lime sm:self-auto">
          {inToday} of {members.length} in today
        </span>
      </div>

      <div className="mt-5 grid gap-x-8 md:grid-cols-2">
        {members.map((member) => (
          <MemberRow key={member.id} member={member} />
        ))}
      </div>
    </section>
  );
}

function WeightTrendCard() {
  const [entries, setEntries] = useState<{ date: string; weightKg: number }[]>([]);

  useEffect(() => {
    fetch("/api/weight/history", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (payload?.entries) setEntries(payload.entries);
      })
      .catch(() => {});
  }, []);

  if (entries.length < 2) return null;

  const min = Math.min(...entries.map((e) => e.weightKg));
  const max = Math.max(...entries.map((e) => e.weightKg));
  const range = max - min || 1;
  const width = 280;
  const height = 80;
  const points = entries
    .map((e, i) => {
      const x = (i / (entries.length - 1)) * width;
      const y = height - ((e.weightKg - min) / range) * height;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <section className="card p-5 sm:p-6">
      <p className="eyebrow">Weight trend</p>
      <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">Your last weeks.</h2>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mt-4 h-20 w-full"
        role="img"
        aria-label="Weight trend"
      >
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          className="text-ink"
        />
      </svg>
      <p className="mt-2 text-[13px] font-semibold text-muted">
        {entries.length} entries · {min.toFixed(1)}–{max.toFixed(1)} kg
      </p>
      <p className="mt-2 text-sm italic text-muted">
        "Progress, not perfection." — Unknown
      </p>
    </section>
  );
}

function StreakFreezeCard({ data, onUpdate, onNotice }: { data: Dashboard; onUpdate: (data: Dashboard) => void; onNotice: (notice: Notice) => void }) {
  const yesterday = new Date(`${data.date}T00:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);
  const yesterdayEntry = data.days.find((d) => d.date === yesterdayStr);
  const freezesAvailable = data.streakFreezesUsed < data.streakFreezesAllowed;

  if (!yesterdayEntry || yesterdayEntry.checkedIn || !freezesAvailable) return null;

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleFreeze() {
    setBusy(true);
    try {
      const response = await fetch("/api/streak/freeze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: yesterdayStr }),
      });
      const result = await response.json();
      if (!response.ok) {
        setNotice(result.error || "Freeze failed.");
      } else {
        onUpdate(result);
        setNotice("Yesterday’s check‑in counts as a streak day (freeze used).");
      }
    } catch {
      setNotice("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-ink/10 bg-card p-4">
      <p className="text-sm font-extrabold">Streak freeze</p>
      <p className="mt-1 text-sm text-muted">
        Check‑in yesterday to keep your streak. {data.streakFreezesUsed}/{data.streakFreezesAllowed} freezes used this month.
      </p>
      <p className="mt-2 text-sm italic text-muted">
        "Consistency is the key to success." — Unknown
      </p>
      {freezesAvailable && (
        <button
          type="button"
          onClick={handleFreeze}
          disabled={busy}
          className="mt-3 h-9 rounded-full bg-ink px-4 text-sm font-extrabold text-paper transition hover:bg-forest disabled:cursor-wait disabled:opacity-60"
        >
          Freeze yesterday
        </button>
      )}
      {notice && (
        <p className="mt-2 text-sm font-bold text-muted">{notice}</p>
      )}
    </div>
  );
}

function MilestoneBadges({ data }: { data: Dashboard }) {
  const badges: string[] = [];
  if (data.checkinStreak >= 7) badges.push("7‑day check‑in");
  if (data.checkinStreak >= 30) badges.push("30‑day check‑in");
  if (data.checkinStreak >= 100) badges.push("100‑day check‑in");
  if (data.exerciseStreak >= 7) badges.push("7‑day exercise");
  if (data.exerciseStreak >= 30) badges.push("30‑day exercise");
  if (data.exerciseStreak >= 100) badges.push("100‑day exercise");

  if (badges.length === 0) return null;

  return (
    <section className="card mt-6 p-5 sm:p-6">
      <p className="eyebrow">Milestones</p>
      <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">Badges earned.</h2>
      <p className="mt-2 text-sm italic text-muted">
        "Milestones are proof of persistence." — Unknown
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {badges.map((badge) => (
          <span
            key={badge}
            className="rounded-full bg-lime px-3 py-1 text-sm font-extrabold text-ink"
          >
            {badge}
          </span>
        ))}
      </div>
    </section>
  );
}

function BroadcastBanner() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/broadcast/latest", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => {
        if (p?.broadcast?.message) setMessage(p.broadcast.message);
      })
      .catch(() => {});
  }, []);

  if (!message) return null;

  return (
    <div className="mt-4 rounded-2xl border border-ink/10 bg-lime/40 px-4 py-3 text-sm font-bold text-ink">
      {message}
    </div>
  );
}

function ProfilePhotoCard() {
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetch("/api/photo", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => setPhoto(p?.photo ?? null))
      .catch(() => setPhoto(null));
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 200_000) {
      setNotice("Image too large. Use a smaller photo.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      setBusy(true);
      try {
        const result = await fetch("/api/photo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ photo: dataUrl }),
        });
        const payload = await result.json();
        if (!result.ok) setNotice(payload.error || "Upload failed.");
        else {
          setPhoto(dataUrl);
          setNotice("Photo saved.");
        }
      } catch {
        setNotice("Could not reach the server.");
      } finally {
        setBusy(false);
      }
    };
    reader.readAsDataURL(f);
  };

  const handleRemove = async () => {
    setBusy(true);
    try {
      await fetch("/api/photo", { method: "DELETE" });
      setPhoto(null);
      setNotice("Photo removed.");
    } catch {
      setNotice("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-ink/10 bg-card p-4">
      <p className="text-sm font-extrabold">Profile photo</p>
      <p className="mt-1 text-sm text-muted">
        Upload a square photo (max 200 KB). Only you can see it.
      </p>
      <p className="mt-2 text-sm italic text-muted">
        "Your identity, your journey." — Unknown
      </p>
      <div className="mt-3 flex items-center gap-3">
        {photo ? (
          <img src={photo} alt="Profile" className="h-16 w-16 rounded-full object-cover" />
        ) : (
          <div className="grid h-16 w-16 place-items-center rounded-full bg-ink text-lime text-sm font-black">
            ?
          </div>
        )}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="h-9 rounded-full bg-ink px-4 text-sm font-extrabold text-paper transition hover:bg-forest disabled:cursor-wait disabled:opacity-60"
          >
            {busy ? "Saving..." : "Upload"}
          </button>
          <button
            type="button"
            onClick={handleRemove}
            disabled={busy || !photo}
            className="h-9 rounded-full border border-ink/15 px-4 text-sm font-extrabold text-ink transition hover:border-ink hover:bg-card disabled:cursor-wait disabled:opacity-60"
          >
            Remove
          </button>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      {notice && <p className="mt-2 text-sm font-bold text-muted">{notice}</p>}
    </div>
  );
}

function WeeklyChallengeCard({ data }: { data: Dashboard }) {
  const sorted = [...data.members]
    .filter((m) => m.weeklySteps > 0)
    .sort((a, b) => b.weeklySteps - a.weeklySteps)
    .slice(0, 3);

  if (sorted.length === 0) return null;

  return (
    <section className="card mt-6 p-5 sm:p-6">
      <p className="eyebrow">Weekly challenge</p>
      <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">Most steps this week</h2>
      <p className="mt-2 text-sm italic text-muted">
        "Keep stepping forward." — Unknown
      </p>
      <div className="mt-4 space-y-2">
        {sorted.map((m, i) => (
          <div
            key={m.id}
            className="flex items-center justify-between rounded-2xl border border-ink/10 bg-card px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <span className="number text-lg font-black text-muted">#{i + 1}</span>
              <span className="text-sm font-extrabold">{boardName(m)}</span>
            </div>
            <div className="text-right text-sm font-bold text-muted">{m.weeklySteps} steps</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Leaderboard({ data }: { data: Dashboard }) {
  const sorted = [...data.members].sort((a, b) => {
    if (a.weeklyCheckins !== b.weeklyCheckins) return b.weeklyCheckins - a.weeklyCheckins;
    if (a.checkinStreak !== b.checkinStreak) return b.checkinStreak - a.checkinStreak;
    if (a.exerciseStreak !== b.exerciseStreak) return b.exerciseStreak - a.exerciseStreak;
    return a.name.localeCompare(b.name);
  });

  return (
    <section className="card mt-6 p-5 sm:p-6">
      <p className="eyebrow">Leaderboard</p>
      <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">
        Top this week.
      </h2>
      <p className="mt-2 text-sm italic text-muted">
        "Winners never quit." — Unknown
      </p>
      <div className="mt-4 grid gap-2">
        {sorted.slice(0, 5).map((m, i) => (
          <div
            key={m.id}
            className="flex items-center justify-between rounded-2xl border border-ink/10 bg-card px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <span className="number text-lg font-black text-muted">#{i + 1}</span>
              <span className="text-sm font-extrabold">{boardName(m)}</span>
              {m.isMe && (
                <span className="rounded-full bg-ink px-2 py-0.5 text-[12px] font-black uppercase tracking-[0.1em] text-lime">
                  You
                </span>
              )}
            </div>
            <div className="text-right text-sm font-bold text-muted">
              This week: {m.weeklyCheckins} check-ins · Streak: {m.checkinStreak}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function LeaderboardNameCard({ data, onUpdate, onNotice }: FormProps) {
  const [nickname, setNickname] = useState(data.user.nickname ?? "");
  const [nicknameOnly, setNicknameOnly] = useState(data.user.nicknameOnly);
  const [busy, setBusy] = useState(false);
  const trimmed = nickname.trim();
  const canHide = trimmed.length >= 2;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const result = await postJson("/api/settings", {
      nickname: trimmed,
      nicknameOnly: nicknameOnly && canHide,
      date: data.date,
    });
    setBusy(false);
    if (!result.ok) {
      onNotice({ kind: "error", text: result.error });
      return;
    }
    onUpdate(result.data);
    onNotice({
      kind: "ok",
      text: result.data.user.nicknameOnly
        ? "Saved. Leaderboards now show only your nickname."
        : "Saved.",
    });
  }

  return (
    <section className="card mt-6 p-5 sm:p-6">
      <p className="eyebrow">Leaderboard name</p>
      <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">
        How you show up
      </h2>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
        Your nickname shows next to your name. You can also choose to show only
        your nickname on the overall board, your squad board, the weekly
        challenge and the leaderboard.
      </p>
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
        <label className="block max-w-sm">
          <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-muted">
            Nickname
          </span>
          <input
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            maxLength={20}
            placeholder="e.g. Jay"
            className={SMALL_INPUT}
          />
        </label>
        <label className="flex items-start gap-3 text-sm font-bold">
          <input
            type="checkbox"
            checked={nicknameOnly && canHide}
            disabled={!canHide}
            onChange={(event) => setNicknameOnly(event.target.checked)}
            className="mt-1 h-4 w-4 accent-[var(--color-lime)] disabled:opacity-40"
          />
          <span>
            Show only my nickname on leaderboards
            <span className="mt-0.5 block text-[13px] font-semibold text-muted">
              {canHide
                ? "Your real name is hidden on every board."
                : "Add a nickname (2 or more characters) to turn this on."}
            </span>
          </span>
        </label>
        <button
          type="submit"
          disabled={busy}
          className="h-11 self-start rounded-full bg-ink px-5 text-sm font-extrabold text-paper transition hover:bg-forest disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? "Saving..." : "Save leaderboard name"}
        </button>
      </form>
    </section>
  );
}

function RemindersCard() {
  const [status, setStatus] = useState<"idle" | "enabled" | "disabled" | "error">("idle");
  const [busy, setBusy] = useState(false);

  async function enable() {
    setBusy(true);
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setStatus("error");
        setBusy(false);
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus("disabled");
        setBusy(false);
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const keyRes = await fetch("/api/push/key");
      const { publicKey } = await keyRes.json();
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });
      setStatus("enabled");
    } catch {
      setStatus("error");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setStatus("disabled");
    } catch {
      setStatus("error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-ink/10 bg-card p-4">
      <p className="text-sm font-extrabold">Daily reminder</p>
      <p className="mt-1 text-sm text-muted">
        Get a push notification on days you have not checked in.
      </p>
      <p className="mt-2 text-sm italic text-muted">
        "Never miss a day." — Unknown
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={enable}
          disabled={busy || status === "enabled"}
          className="h-9 rounded-full bg-ink px-4 text-sm font-extrabold text-paper transition hover:bg-forest disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? "Working..." : status === "enabled" ? "Enabled" : "Enable"}
        </button>
        {status === "enabled" && (
          <button
            type="button"
            onClick={disable}
            disabled={busy}
            className="h-9 rounded-full border border-ink/15 px-4 text-sm font-extrabold text-ink transition hover:border-ink hover:bg-card disabled:cursor-wait disabled:opacity-60"
          >
            Disable
          </button>
        )}
      </div>
      {status === "error" && (
        <p className="mt-2 text-sm font-bold text-coral">
          Could not enable reminders. Check browser permissions.
        </p>
      )}
      {status === "disabled" && (
        <p className="mt-2 text-sm font-bold text-muted">Reminders disabled.</p>
      )}
    </div>
  );
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function WeeklySummaryCard() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function saveEmail() {
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) setNotice(data.error || "Could not save email.");
      else setNotice("Email saved.");
    } catch {
      setNotice("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function sendSummary() {
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: new Date().toISOString().slice(0, 10) }),
      });
      const data = await response.json();
      if (!response.ok) setNotice(data.error || "Could not send summary.");
      else setNotice(`Summary sent to ${data.sentTo}.`);
    } catch {
      setNotice("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-ink/10 bg-card p-4">
      <p className="text-sm font-extrabold">Weekly summary email</p>
      <p className="mt-1 text-sm text-muted">
        Send yourself a summary of your week by email.
      </p>
      <p className="mt-2 text-sm italic text-muted">
        "Reflect, then improve." — Unknown
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="h-9 flex-1 rounded-xl border-2 border-ink/10 bg-paper/60 px-3 text-sm font-bold outline-none focus:border-ink"
        />
        <button
          type="button"
          onClick={saveEmail}
          disabled={busy}
          className="h-9 rounded-full border border-ink/15 px-4 text-sm font-extrabold text-ink transition hover:border-ink hover:bg-card disabled:cursor-wait disabled:opacity-60"
        >
          Save email
        </button>
        <button
          type="button"
          onClick={sendSummary}
          disabled={busy}
          className="h-9 rounded-full bg-ink px-4 text-sm font-extrabold text-paper transition hover:bg-forest disabled:cursor-wait disabled:opacity-60"
        >
          Send now
        </button>
      </div>
      {notice && (
        <p className="mt-2 text-sm font-bold text-muted">{notice}</p>
      )}
    </div>
  );
}

function PwaInstallPrompt() {
  const [prompt, setPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    function handler(event: any) {
      event.preventDefault();
      setPrompt(event);
    }
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", () => setInstalled(true));
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (installed || !prompt) return null;

  return (
    <div className="rounded-2xl border border-ink/10 bg-card p-4">
      <p className="text-sm font-extrabold">Install app</p>
      <p className="mt-1 text-sm text-muted">
        Add ONEDAY BETTER 2027 to your home screen.
      </p>
      <button
        type="button"
        onClick={async () => {
          prompt.prompt();
          await prompt.userChoice;
          setPrompt(null);
        }}
        className="mt-3 h-9 rounded-full bg-ink px-4 text-sm font-extrabold text-paper transition hover:bg-forest"
      >
        Install
      </button>
    </div>
  );
}

function ToolsSection() {
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    try {
      setIsAdmin(localStorage.getItem("oneday_admin_ok") === "1");
    } catch {
      setIsAdmin(false);
    }
  }, []);
  return (
    <section className="card mt-6 p-5 sm:p-6">
      <p className="eyebrow">Tools</p>
      <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">More.</h2>
      <p className="mt-2 text-sm italic text-muted">
        "Use every tool at your disposal." — Unknown
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <RemindersCard />
        <WeeklySummaryCard />
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <a
          href="/api/export"
          className="inline-flex h-10 items-center justify-center rounded-full border-2 border-ink bg-card px-5 text-sm font-extrabold text-ink transition hover:bg-ink hover:text-paper"
        >
          Export my data (CSV)
        </a>
        {isAdmin && (
          <a
            href="/admin"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center justify-center rounded-full border-2 border-ink/15 px-5 text-sm font-extrabold text-ink transition hover:border-ink hover:bg-card"
          >
            Admin view
          </a>
        )}
      </div>
    </section>
  );
}

function buildShareUrl(data: Dashboard): string {
  const { progress, goals } = data;
  const bar = (value: number, target: number): string => {
    const total = Math.max(1, target);
    const filled = Math.min(total, Math.max(0, value));
    const empty = total - filled;
    return "█".repeat(filled) + "░".repeat(empty);
  };
  const streakLine =
    data.checkinStreak >= 30
      ? `🏆 ${data.checkinStreak}-day check-in streak — unstoppable`
      : data.checkinStreak >= 7
        ? `🔥 ${data.checkinStreak}-day check-in streak — on fire`
        : data.checkinStreak > 0
          ? `✨ ${data.checkinStreak}-day check-in streak — keep going`
          : `🌱 Starting fresh today`;
  const lines = [
    `ONEDAY BETTER 2027`,
    `${data.user.name} · week of ${formatShortDate(data.weekStart)}`,
    ``,
    streakLine,
    `Exercise streak: ${data.exerciseStreak} day${data.exerciseStreak === 1 ? "" : "s"}`,
    ``,
    `This week`,
    `Check-ins     ${bar(progress.checkinDays, 7)} ${progress.checkinDays}/7`,
    `Calories     ${bar(progress.calorieDaysMet, goals.calorieDaysGoal)} ${progress.calorieDaysMet}/${goals.calorieDaysGoal}`,
    `Steps        ${bar(progress.stepDaysMet, goals.stepDaysGoal)} ${progress.stepDaysMet}/${goals.stepDaysGoal}`,
    `Exercise     ${bar(progress.exerciseDaysMet, goals.exerciseDaysGoal)} ${progress.exerciseDaysMet}/${goals.exerciseDaysGoal}`,
    `Weigh-in     ${progress.weighedIn ? "done ✓" : "not yet"}`,
    ``,
    progress.goalsMet === 4
      ? "All four goals hit. Perfect week. 🎉"
      : `${progress.goalsMet} of 4 goals hit so far. Keep showing up.`,
    ``,
  ];
  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}
