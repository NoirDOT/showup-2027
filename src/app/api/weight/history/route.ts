import { getSessionUser } from "@/lib/auth";
import { db, ensureSchema } from "@/lib/db";
import { fail } from "@/lib/http";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail("Not signed in.", 401);

  await ensureSchema();
  const result = await db.execute({
    sql: `SELECT date, weight_kg FROM weight_checkins WHERE user_id = ? ORDER BY date ASC`,
    args: [user.id],
  });

  const entries = result.rows.map((row) => ({
    date: String(row.date),
    weightKg: Number(row.weight_kg),
  }));

  return Response.json({ entries });
}