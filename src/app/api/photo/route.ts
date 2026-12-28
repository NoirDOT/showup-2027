import { getSessionUser } from "@/lib/auth";
import { db, ensureSchema } from "@/lib/db";
import { fail, readBody } from "@/lib/http";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail("Not signed in.", 401);
  await ensureSchema();
  const result = await db.execute({
    sql: "SELECT photo FROM users WHERE id = ?",
    args: [user.id],
  });
  const photo = result.rows[0] ? String((result.rows[0] as any).photo ?? "") : "";
  return Response.json({ photo: photo || null });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Not signed in.", 401);
  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");
  const photo = typeof body.photo === "string" ? body.photo : "";
  if (!photo.startsWith("data:image/")) return fail("Invalid image.");
  if (photo.length > 200_000) return fail("Image too large. Use a smaller photo.");
  await ensureSchema();
  await db.execute({
    sql: "UPDATE users SET photo = ? WHERE id = ?",
    args: [photo, user.id],
  });
  return Response.json({ ok: true });
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return fail("Not signed in.", 401);
  await ensureSchema();
  await db.execute({
    sql: "UPDATE users SET photo = NULL WHERE id = ?",
    args: [user.id],
  });
  return Response.json({ ok: true });
}