import { NextResponse } from "next/server";
import { getDashboard } from "@/lib/dashboard";
import { db, ensureSchema } from "@/lib/db";
import { serverToday } from "@/lib/date";
import { buildWeeklySummaryText, isEmailConfigured, sendEmail } from "@/lib/email";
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
  const usersResult = await db.execute("SELECT id, name, email FROM users");
  const users = usersResult.rows as unknown as Array<{
    id: number;
    name: string;
    email: string | null;
  }>;

  const today = serverToday();
  let emailSent = 0;
  let emailFailed = 0;
  let pushSent = 0;
  let pushFailed = 0;

  for (const u of users) {
    try {
      const user = {
        id: Number(u.id),
        name: String(u.name),
        nickname: null,
        nicknameOnly: false,
      };
      const dashboard = await getDashboard(user, today);
      const text = buildWeeklySummaryText(user.name, dashboard.weekStart, dashboard);

      if (u.email && isEmailConfigured()) {
        const result = await sendEmail(
          String(u.email),
          `Your week - ONEDAY BETTER 2027`,
          text
        );
        if (result.ok) emailSent++;
        else emailFailed++;
      }

      const subs = await getSubscriptions(Number(u.id));
      for (const sub of subs) {
        const r = await sendNotification(sub.endpoint, { p256dh: sub.p256dh, auth: sub.auth }, {
          title: "New week - ONEDAY BETTER 2027",
          body: `🔥 ${dashboard.checkinStreak}-day streak. Open to set this week's goals.`,
          url: "/",
        });
        if ("ok" in r && r.ok === true) pushSent++;
        else if (!("gone" in r && r.gone === true)) pushFailed++;
      }
    } catch {
      emailFailed++;
    }
  }

  return NextResponse.json({
    ok: true,
    email: { sent: emailSent, failed: emailFailed },
    push: { sent: pushSent, failed: pushFailed },
    total: users.length,
  });
}