import * as webpush from "web-push";
import { db, ensureSchema } from "./db";
import { serverToday } from "./date";

export async function getVapidKeys(): Promise<{ publicKey: string; privateKey: string; subject: string }> {
  await ensureSchema();
  const keysRows = await db.execute({
    sql: "SELECT value FROM app_settings WHERE key = 'vapid_public'",
  });
  const privateRows = await db.execute({
    sql: "SELECT value FROM app_settings WHERE key = 'vapid_private'",
  });
  const subjectRows = await db.execute({
    sql: "SELECT value FROM app_settings WHERE key = 'vapid_subject'",
  });

  const hasAllKeys =
    keysRows.rows.length > 0 &&
    privateRows.rows.length > 0 &&
    subjectRows.rows.length > 0;

  if (hasAllKeys) {
    return {
      publicKey: String((keysRows.rows[0] as unknown as { value: unknown }).value),
      privateKey: String((privateRows.rows[0] as unknown as { value: unknown }).value),
      subject: String((subjectRows.rows[0] as unknown as { value: unknown }).value),
    };
  }

  // Generate new keys
  const pair = webpush.generateVAPIDKeys();
  const defaultSubject = `mailto:${process.env.VAPID_SUBJECT || "noreply@example.com"}`;

  // Store in app_settings (upsert)
  await db.batch([
    {
      sql:
        "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('vapid_public', ?)",
      args: [pair.publicKey as string],
    },
    {
      sql:
        "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('vapid_private', ?)",
      args: [pair.privateKey as string],
    },
    {
      sql:
        "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('vapid_subject', ?)",
      args: [defaultSubject],
    },
  ]);

  return {
    publicKey: pair.publicKey as string,
    privateKey: pair.privateKey as string,
    subject: defaultSubject,
  };
}

export async function sendNotification(
  endpoint: string,
  { p256dh, auth }: { p256dh: string; auth: string },
  payload: Record<string, unknown>
): Promise<{ ok: true } | { gone: true } | { ok: false; error: string }> {
  const keys = await getVapidKeys();

  const subscription = {
    endpoint,
    keys: { p256dh, auth },
  };

  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload), {
      vapidDetails: {
        subject: keys.subject,
        publicKey: keys.publicKey,
        privateKey: keys.privateKey,
      },
    });
    return { ok: true };
  } catch (err: unknown) {
    const statusCode = (err as { statusCode?: number }).statusCode;
    if (statusCode === 410 || statusCode === 404) {
      // Subscription expired, delete it
      await db.execute({
        sql: "DELETE FROM push_subscriptions WHERE endpoint = ?",
        args: [endpoint],
      });
      return { gone: true };
    }
    return { ok: false, error: err instanceof Error ? err.message : "Failed to send." };
  }
}

export async function getSubscriptions(userId?: number): Promise<
  Array<{ endpoint: string; p256dh: string; auth: string }>
> {
  await ensureSchema();
  const sql = userId
    ? "SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?"
    : "SELECT endpoint, p256dh, auth FROM push_subscriptions";
  const result = await db.execute({
    sql,
    args: userId ? [userId] : [],
  });
  return (result.rows as unknown as Array<{
    endpoint: string;
    p256dh: string;
    auth: string;
  }>);
}

export async function removeExpired(): Promise<void> {
  await ensureSchema();
  await db.execute({
    sql:
      "DELETE FROM push_subscriptions WHERE endpoint IN (\n      SELECT endpoint FROM push_subscriptions\n      WHERE created_at < datetime('now', '-30 days')\n    )",
  });
}