import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/lib/db";
import { serverToday } from "@/lib/date";
import { getSubscriptions, sendNotification } from "@/lib/push";

export async function GET(request: Request) {
  const isVercelCron = request.headers.get("x-vercel-cron") === "1";
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const hasSecret = secret && authHeader === `Bearer ${secret}`;

  if (!isVercelCron && !hasSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureSchema();
  const today = serverToday();

  const usersResult = await db.execute("SELECT id, name, timezone FROM users");
  const users = usersResult.rows as unknown as Array<{
    id: number;
    name: string;
    timezone: string;
  }>;

  const checkedInResult = await db.execute({
    sql: "SELECT user_id FROM daily_checkins WHERE date = ?",
    args: [today],
  });
  const checkedInSet = new Set(
    checkedInResult.rows.map((r) => Number((r as unknown as { user_id: unknown }).user_id))
  );

  let sent = 0;
  let failed = 0;

  for (const user of users) {
    // Vercel Hobby plan allows only daily crons, so we send to every user
    // who has not checked in today (no hourly timezone gating).

    if (checkedInSet.has(Number(user.id))) continue;

    const subs = await getSubscriptions(Number(user.id));
    if (subs.length === 0) continue;

    for (const sub of subs) {
      const result = await sendNotification(sub.endpoint, { p256dh: sub.p256dh, auth: sub.auth }, {
        title: "ONEDAY BETTER 2027",
        body: "No check-in yet today. Two taps and you are done.",
        url: "/",
      });
      if ("ok" in result && result.ok === true) sent++;
      else if ("gone" in result && result.gone === true) {
        // removed
      } else failed++;
    }
  }

  return NextResponse.json({ ok: true, today, sent, failed });
}