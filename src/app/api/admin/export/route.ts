import { db, ensureSchema } from "@/lib/db";
import { fail, readBody } from "@/lib/http";

export async function POST(request: Request) {
  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const code = typeof body.code === "string" ? body.code.trim() : "";
  const expected = process.env.ADMIN_CODE || "ONEDAYADMIN";
  if (code !== expected) return fail("That admin code is not correct.", 403);

  await ensureSchema();
  const result = await db.execute(`
    SELECT u.name, c.date, c.calories, c.steps, c.exercise_minutes
    FROM daily_checkins c
    JOIN users u ON u.id = c.user_id
    ORDER BY u.name COLLATE NOCASE, c.date
  `);

  const lines = ["name,date,calories,steps,exercise_minutes"];
  for (const row of result.rows) {
    const r = row as any;
    lines.push(
      [r.name, r.date, r.calories ?? "", r.steps ?? "", r.exercise_minutes ?? ""]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
  }

  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="oneday-better-2027-squad.csv"',
    },
  });
}