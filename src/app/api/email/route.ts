import { getSessionUser } from "@/lib/auth";
import { db, ensureSchema } from "@/lib/db";
import { fail, readBody } from "@/lib/http";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Sign in first.", 401);

  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return fail("That does not look like an email address.");
  }

  await ensureSchema();
  await db.execute({
    sql: "UPDATE users SET email = ? WHERE id = ?",
    args: [email || null, user.id],
  });

  return Response.json({ ok: true, email: email || null });
}