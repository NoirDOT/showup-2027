import { getSessionUser } from "@/lib/auth";
import { getDashboard } from "@/lib/dashboard";
import { db, ensureSchema } from "@/lib/db";
import { resolveClientDate } from "@/lib/date";
import { buildWeeklySummaryText, isEmailConfigured, sendEmail } from "@/lib/email";
import { fail, readBody } from "@/lib/http";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Sign in first.", 401);

  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const date = resolveClientDate(body.date);

  await ensureSchema();
  const emailResult = await db.execute({
    sql: "SELECT email FROM users WHERE id = ?",
    args: [user.id],
  });
  const email = emailResult.rows[0]
    ? String((emailResult.rows[0] as unknown as { email: unknown }).email ?? "")
    : "";

  if (!email) {
    return fail("Add an email address first.");
  }

  if (!isEmailConfigured()) {
    return fail("Email is not configured on the server yet.");
  }

  const dashboard = await getDashboard(user, date);
  const text = buildWeeklySummaryText(user.name, dashboard.weekStart, dashboard);

  const result = await sendEmail(
    email,
    `Your week - ONEDAY BETTER 2027`,
    text
  );

  if (!result.ok) return fail(result.error);

  return Response.json({ ok: true, sentTo: email });
}