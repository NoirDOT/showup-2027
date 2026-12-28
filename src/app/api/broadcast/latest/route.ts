import { db, ensureSchema } from "@/lib/db";
import { fail } from "@/lib/http";

export async function GET() {
  await ensureSchema();
  const result = await db.execute(
    `SELECT message, created_at FROM broadcasts ORDER BY id DESC LIMIT 1`,
  );
  const row = result.rows[0] as any;
  if (!row) return Response.json({ broadcast: null });
  return Response.json({
    broadcast: { message: String(row.message), createdAt: String(row.created_at) },
  });
}