import { getSessionUser } from "@/lib/auth";
import { db, ensureSchema } from "@/lib/db";
import { fail } from "@/lib/http";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail("Sign in first.", 401);

  await ensureSchema();

  const rowsResult = await db.execute({
    sql: `SELECT date, calories, steps, exercise_minutes, updated_at
           FROM daily_checkins WHERE user_id = ? ORDER BY date`,
    args: [user.id],
  });
  const rows = rowsResult.rows as unknown as Array<{
    date: string;
    calories: number | null;
    steps: number | null;
    exercise_minutes: number | null;
    updated_at: string;
  }>;

  const goalsResult = await db.execute({
    sql: `SELECT week_start, calorie_goal, calorie_days_goal, step_goal, step_days_goal, exercise_days_goal
           FROM weekly_goals WHERE user_id = ? ORDER BY week_start`,
    args: [user.id],
  });
  const goals = goalsResult.rows as unknown as Array<{
    week_start: string;
    calorie_goal: number;
    calorie_days_goal: number;
    step_goal: number;
    step_days_goal: number;
    exercise_days_goal: number;
  }>;

  const weightsResult = await db.execute({
    sql: `SELECT week_start, date, weight_kg FROM weight_checkins WHERE user_id = ? ORDER BY week_start`,
    args: [user.id],
  });
  const weights = weightsResult.rows as unknown as Array<{
    week_start: string;
    date: string;
    weight_kg: number;
  }>;

  let csv = "Date,Calories,Steps,Exercise Minutes,Updated At\n";
  for (const r of rows) {
    csv += `${r.date},${r.calories ?? ""},${r.steps ?? ""},${r.exercise_minutes ?? ""},${r.updated_at}\n`;
  }

  csv += "\nWeek Start,Calorie Goal,Calorie Days Goal,Step Goal,Step Days Goal,Exercise Days Goal\n";
  for (const g of goals) {
    csv += `${g.week_start},${g.calorie_goal},${g.calorie_days_goal},${g.step_goal},${g.step_days_goal},${g.exercise_days_goal}\n`;
  }

  csv += "\nWeek Start,Weigh-in Date,Weight (kg)\n";
  for (const w of weights) {
    csv += `${w.week_start},${w.date},${w.weight_kg}\n`;
  }

  const filename = `oneday-better-2027-${user.name.replace(/\s+/g, "-")}-export.csv`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}