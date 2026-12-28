import { getSessionUser } from "@/lib/auth";
import { db, ensureSchema } from "@/lib/db";
import { getDashboard } from "@/lib/dashboard";
import { isDateString, isNearToday, startOfWeek } from "@/lib/date";
import { fail, readBody } from "@/lib/http";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Not signed in.", 401);

  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const date = body.date;
  if (!isDateString(date) || !isNearToday(date, 7)) {
    return fail("You can only freeze a recent missed day.", 400);
  }

  await ensureSchema();

  // Already checked in that day.
  const existing = await db.execute({
    sql: `SELECT id FROM daily_checkins WHERE user_id = ? AND date = ?`,
    args: [user.id, date],
  });
  if (existing.rows.length > 0) {
    return fail("That day is already checked in.", 400);
  }

  // One freeze per month.
  const monthStart = `${date.slice(0, 7)}-01`;
  const used = await db.execute({
    sql: `SELECT COUNT(*) AS c FROM streak_freezes WHERE user_id = ? AND date >= ?`,
    args: [user.id, monthStart],
  });
  if (Number((used.rows[0] as any)?.c ?? 0) >= 1) {
    return fail("You already used your streak freeze this month.", 400);
  }

  await db.execute({
    sql: `INSERT INTO streak_freezes (user_id, date) VALUES (?, ?)`,
    args: [user.id, date],
  });

  return Response.json(await getDashboard(user, date));
}