import { db, ensureSchema } from "@/lib/db";
import { fail, readBody } from "@/lib/http";
import { sendNotification, getSubscriptions } from "@/lib/push";

export async function POST(request: Request) {
  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const code = typeof body.code === "string" ? body.code.trim() : "";
  const expected = process.env.ADMIN_CODE || "ONEDAYADMIN";
  if (code !== expected) return fail("That admin code is not correct.", 403);

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return fail("Write a message first.");
  if (message.length > 300) return fail("Keep the message under 300 characters.");

  await ensureSchema();
  await db.execute({
    sql: `INSERT INTO broadcasts (message) VALUES (?)`,
    args: [message],
  });

  const subs = await getSubscriptions();
  let sent = 0;
  for (const sub of subs) {
    try {
      await sendNotification(sub.endpoint, { p256dh: sub.p256dh, auth: sub.auth }, {
        title: "ONEDAY BETTER 2027",
        body: message,
        url: "/",
      });
      sent += 1;
    } catch {
      // ignore failed subscriptions
    }
  }

  return Response.json({ ok: true, sent, total: subs.length });
}

export async function GET(request: Request) {
  const expected = process.env.ADMIN_CODE || "ONEDAYADMIN";
  const url = new URL(request.url);
  const code = url.searchParams.get("code")?.trim() ?? "";
  if (code !== expected) return fail("That admin code is not correct.", 403);

  await ensureSchema();
  const result = await db.execute(
    `SELECT id, message, created_at FROM broadcasts ORDER BY id DESC LIMIT 10`,
  );
  return Response.json(
    result.rows.map((r: any) => ({
      id: Number(r.id),
      message: String(r.message),
      createdAt: String(r.created_at),
    })),
  );
}