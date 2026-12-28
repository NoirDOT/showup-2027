import { getSessionUser } from "@/lib/auth";
import { getDashboard } from "@/lib/dashboard";
import { db, ensureSchema } from "@/lib/db";
import { isDateString, isNearToday, startOfWeek } from "@/lib/date";
import { fail, readBody } from "@/lib/http";
import { readInt } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Not signed in.", 401);

  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const date = body.date;
  if (!isDateString(date) || !isNearToday(date)) {
    return fail("You can only change this week's goals.", 400);
  }

  const calorieGoal = readInt(body.calorieGoal, 800, 10_000);
  const calorieDaysGoal = readInt(body.calorieDaysGoal, 0, 7);
  const stepGoal = readInt(body.stepGoal, 500, 100_000);
  const stepDaysGoal = readInt(body.stepDaysGoal, 0, 7);
  const exerciseDaysGoal = readInt(body.exerciseDaysGoal, 0, 7);
  const restDaysGoal = readInt(body.restDaysGoal, 0, 7);

  if (calorieGoal === null) return fail("Calories must be a whole number from 800 to 10,000.");
  if (calorieDaysGoal === null) return fail("Calorie days must be a whole number from 0 to 7.");
  if (stepGoal === null) return fail("Steps must be a whole number from 500 to 100,000.");
  if (stepDaysGoal === null) return fail("Step days must be a whole number from 0 to 7.");
  if (exerciseDaysGoal === null) {
    return fail("Exercise days must be a whole number from 0 to 7.");
  }
  if (restDaysGoal === null) {
    return fail("Rest days must be a whole number from 0 to 7.");
  }

  const weekStart = startOfWeek(date);
  await ensureSchema();
  await db.execute({
    sql: `INSERT INTO weekly_goals
       (user_id, week_start, calorie_goal, calorie_days_goal, step_goal, step_days_goal, exercise_days_goal, rest_days_goal, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, week_start) DO UPDATE SET
       calorie_goal = excluded.calorie_goal,
       calorie_days_goal = excluded.calorie_days_goal,
       step_goal = excluded.step_goal,
       step_days_goal = excluded.step_days_goal,
       exercise_days_goal = excluded.exercise_days_goal,
       rest_days_goal = excluded.rest_days_goal,
       updated_at = excluded.updated_at`,
    args: [
      user.id,
      weekStart,
      calorieGoal,
      calorieDaysGoal,
      stepGoal,
      stepDaysGoal,
      exerciseDaysGoal,
      restDaysGoal,
      new Date().toISOString(),
    ],
  });

  return Response.json(await getDashboard(user, date));
}