import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/lib/db";
import { resolveClientDate } from "@/lib/date";
import { fail, readBody } from "@/lib/http";

type AdminRow = {
  id: number;
  name: string;
  checked_in_today: number;
  last_checkin: string | null;
};

export async function POST(request: Request) {
  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const code = typeof body.code === "string" ? body.code.trim() : "";
  const expected = process.env.ADMIN_CODE || "ONEDAYADMIN";
  if (code !== expected) {
    return fail("That admin code is not correct.", 403);
  }

  await ensureSchema();
  const date = resolveClientDate(body.date);

  const result = await db.execute({
    sql: `SELECT u.id, u.name,
            EXISTS(SELECT 1 FROM daily_checkins c WHERE c.user_id = u.id AND c.date = ?) AS checked_in_today,
            (SELECT MAX(date) FROM daily_checkins c WHERE c.user_id = u.id) AS last_checkin
          FROM users u
          ORDER BY u.name COLLATE NOCASE`,
    args: [date],
  });

  const rows = result.rows as unknown as AdminRow[];
  const members = rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    checkedInToday: Boolean(row.checked_in_today),
    lastCheckin: row.last_checkin ? String(row.last_checkin) : null,
  }));

  const missing = members.filter((m) => !m.checkedInToday);

  return NextResponse.json({
    date,
    total: members.length,
    checkedIn: members.length - missing.length,
    missing,
    members,
  });
}