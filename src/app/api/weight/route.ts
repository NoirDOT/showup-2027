import { getSessionUser } from "@/lib/auth";
import { getDashboard } from "@/lib/dashboard";
import { db } from "@/lib/db";
import { isDateString, isNearToday, startOfWeek } from "@/lib/date";
import { fail, readBody } from "@/lib/http";
import { readWeight } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Not signed in.", 401);

  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const date = body.date;
  if (!isDateString(date) || !isNearToday(date)) {
    return fail("You can only log a weight check-in for this week.", 400);
  }

  const weightKg = readWeight(body.weightKg);
  if (weightKg === null) return fail("Weight must be between 25 and 400 kg.");

  const weekStart = startOfWeek(date);
  db.prepare(
    `INSERT INTO weight_checkins (user_id, week_start, date, weight_kg, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (user_id, week_start) DO UPDATE SET
       date = excluded.date,
       weight_kg = excluded.weight_kg,
       updated_at = excluded.updated_at`,
  ).run(user.id, weekStart, date, weightKg, new Date().toISOString());

  return Response.json(getDashboard(user, date));
}
