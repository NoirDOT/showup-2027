import { NextResponse } from "next/server";
import { getDashboard } from "@/lib/dashboard";
import { db, ensureSchema } from "@/lib/db";
import { serverToday } from "@/lib/date";
import { buildWeeklySummaryText, isEmailConfigured, sendEmail } from "@/lib/email";

export async function GET(request: Request) {
  const isVercelCron = request.headers.get("x-vercel-cron") === "1";
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const hasSecret = secret && authHeader === `Bearer ${secret}`;

  if (!isVercelCron && !hasSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isEmailConfigured()) {
    return NextResponse.json({ ok: true, skipped: "email not configured" });
  }

  await ensureSchema();
  const usersResult = await db.execute(
    "SELECT id, name, email FROM users WHERE email IS NOT NULL AND email != ''"
  );
  const users = usersResult.rows as unknown as Array<{
    id: number;
    name: string;
    email: string;
  }>;

  const today = serverToday();
  let sent = 0;
  let failed = 0;

  for (const u of users) {
    try {
      const user = { id: Number(u.id), name: String(u.name) };
      const dashboard = await getDashboard(user, today);
      const text = buildWeeklySummaryText(user.name, dashboard.weekStart, dashboard);
      const result = await sendEmail(
        String(u.email),
        `Your week - ONEDAY BETTER 2027`,
        text
      );
      if (result.ok) sent++;
      else failed++;
    } catch {
      failed++;
    }
  }

  return NextResponse.json({ ok: true, sent, failed, total: users.length });
}