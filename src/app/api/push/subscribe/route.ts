import { getSessionUser } from "@/lib/auth";
import { db, ensureSchema } from "@/lib/db";
import { fail, readBody } from "@/lib/http";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Sign in first.", 401);

  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const subscription = body.subscription as
    | {
        endpoint?: unknown;
        keys?: { p256dh?: unknown; auth?: unknown };
      }
    | undefined;

  const endpoint = typeof subscription?.endpoint === "string" ? subscription.endpoint : null;
  const p256dh = typeof subscription?.keys?.p256dh === "string" ? subscription.keys.p256dh : null;
  const auth = typeof subscription?.keys?.auth === "string" ? subscription.keys.auth : null;

  if (!endpoint || !p256dh || !auth) {
    return fail("Invalid subscription data.");
  }

  await ensureSchema();
  await db.batch([
    { sql: "DELETE FROM push_subscriptions WHERE endpoint = ?", args: [endpoint] },
    {
      sql: `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
            VALUES (?, ?, ?, ?)`,
      args: [user.id, endpoint, p256dh, auth],
    },
  ]);

  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Sign in first.", 401);

  const body = await readBody(request);
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : null;
  if (!endpoint) return fail("Missing endpoint.");

  await ensureSchema();
  await db.execute({
    sql: "DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?",
    args: [endpoint, user.id],
  });

  return Response.json({ ok: true });
}