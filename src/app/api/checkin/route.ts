import { getSessionUser } from "@/lib/auth";
import { getDashboard } from "@/lib/dashboard";
import { db, ensureSchema } from "@/lib/db";
import { isDateString, isNearToday } from "@/lib/date";
import { fail, readBody } from "@/lib/http";
import { readOptionalInt } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Not signed in.", 401);

  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const date = body.date;
  if (!isDateString(date) || !isNearToday(date)) {
    return fail("You can only check in for today.", 400);
  }

  const calories = readOptionalInt(body.calories, 0, 20_000, "Calories");
  if (!calories.ok) return fail(calories.error);

  const steps = readOptionalInt(body.steps, 0, 100_000, "Steps");
  if (!steps.ok) return fail(steps.error);

  const exercise = readOptionalInt(body.exerciseMinutes, 0, 1_440, "Exercise minutes");
  if (!exercise.ok) return fail(exercise.error);

  await ensureSchema();
  await db.execute({
    sql: `INSERT INTO daily_checkins
       (user_id, date, calories, steps, exercise_minutes, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, date) DO UPDATE SET
       calories = excluded.calories,
       steps = excluded.steps,
       exercise_minutes = excluded.exercise_minutes,
       updated_at = excluded.updated_at`,
    args: [
      user.id,
      date,
      calories.value,
      steps.value,
      exercise.value,
      new Date().toISOString(),
    ],
  });

  return Response.json(await getDashboard(user, date));
}