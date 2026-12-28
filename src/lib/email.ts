import "server-only";

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail(
  to: string,
  subject: string,
  text: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, error: "Email is not configured." };

  const from = process.env.RESEND_FROM_EMAIL || "ONEDAY BETTER 2027 <onboarding@resend.dev>";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to, subject, text }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      return { ok: false, error: (data as { message?: string }).message || "Failed to send email." };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to send email." };
  }
}

const MILESTONES = [7, 30, 100];

function nextMilestone(streak: number): number | null {
  for (const m of MILESTONES) {
    if (streak < m) return m;
  }
  return null;
}

function bar(done: number, goal: number): string {
  const total = Math.max(goal, 1);
  const filled = Math.min(Math.round((done / total) * 10), 10);
  return "█".repeat(filled) + "░".repeat(10 - filled);
}

function closingLine(data: {
  checkinStreak: number;
  exerciseStreak: number;
  progress: { checkinDays: number; calorieDaysMet: number; stepDaysMet: number; exerciseDaysMet: number; goalsMet: number; weighedIn: boolean };
  goals: { calorieDaysGoal: number; stepDaysGoal: number; exerciseDaysGoal: number };
}): string {
  const { progress, goals } = data;
  const allGoalsMet =
    progress.checkinDays >= 7 &&
    progress.calorieDaysMet >= goals.calorieDaysGoal &&
    progress.stepDaysMet >= goals.stepDaysGoal &&
    progress.exerciseDaysMet >= goals.exerciseDaysGoal &&
    progress.weighedIn;
  if (allGoalsMet) return "Perfect week. You showed up every day. 🎉";
  if (progress.checkinDays >= 7) return "Full week of check-ins. Keep the chain alive.";
  if (data.checkinStreak >= 7) return "Good week. A few more days and the streak grows.";
  return "Every check-in counts. See you tomorrow.";
}

export function buildWeeklySummaryText(name: string, date: string, data: {
  checkinStreak: number;
  exerciseStreak: number;
  progress: { checkinDays: number; calorieDaysMet: number; stepDaysMet: number; exerciseDaysMet: number; goalsMet: number; weighedIn: boolean };
  goals: { calorieDaysGoal: number; stepDaysGoal: number; exerciseDaysGoal: number };
}): string {
  const { progress, goals } = data;
  const checkinNext = nextMilestone(data.checkinStreak);
  const exerciseNext = nextMilestone(data.exerciseStreak);
  const row = (label: string, done: number, goal: number) => {
    const status = done >= goal ? "met ✓" : `${goal - done} to go`;
    return `${label.padEnd(14)} ${String(done).padStart(2)}/${goal}  ${bar(done, goal)}  ${status}`;
  };
  const lines = [
    `ONEDAY BETTER 2027  ·  Weekly Summary`,
    ``,
    `Hi ${name},`,
    `Week of ${date}`,
    ``,
    `Streaks`,
    `  Check-ins  ${data.checkinStreak} day${data.checkinStreak === 1 ? "" : "s"}${checkinNext ? `   (next badge at ${checkinNext})` : "   (max badge reached)"}`,
    `  Exercise   ${data.exerciseStreak} day${data.exerciseStreak === 1 ? "" : "s"}${exerciseNext ? `   (next badge at ${exerciseNext})` : "   (max badge reached)"}`,
    ``,
    `This week`,
    row("Check-ins", progress.checkinDays, 7),
    row("Under calories", progress.calorieDaysMet, goals.calorieDaysGoal),
    row("Step goal", progress.stepDaysMet, goals.stepDaysGoal),
    row("Exercise", progress.exerciseDaysMet, goals.exerciseDaysGoal),
    `Weigh-in       ${progress.weighedIn ? "done ✓" : "not yet"}`,
    ``,
    closingLine(data),
    ``,
    `Keep showing up — one day better.`,
  ];
  return lines.join("\n");
}