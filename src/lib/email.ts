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

export function buildWeeklySummaryText(name: string, date: string, data: {
  checkinStreak: number;
  exerciseStreak: number;
  progress: { checkinDays: number; calorieDaysMet: number; stepDaysMet: number; exerciseDaysMet: number; goalsMet: number; weighedIn: boolean };
  goals: { calorieDaysGoal: number; stepDaysGoal: number; exerciseDaysGoal: number };
}): string {
  const { progress, goals } = data;
  const lines = [
    `ONEDAY BETTER 2027 - Weekly Summary`,
    `Hi ${name},`,
    `Week of ${date}`,
    ``,
    `Check-in streak: ${data.checkinStreak} days`,
    `Exercise streak: ${data.exerciseStreak} days`,
    ``,
    `This week:`,
    `Check-ins: ${progress.checkinDays}/7 days`,
    `Under calorie budget: ${progress.calorieDaysMet}/${goals.calorieDaysGoal} days`,
    `Step goal hit: ${progress.stepDaysMet}/${goals.stepDaysGoal} days`,
    `Exercise days: ${progress.exerciseDaysMet}/${goals.exerciseDaysGoal} days`,
    `Weigh-in: ${progress.weighedIn ? "Done" : "Not yet"}`,
    ``,
    `Keep showing up!`,
  ];
  return lines.join("\n");
}