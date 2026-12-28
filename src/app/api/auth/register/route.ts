import bcrypt from "bcryptjs";
import { createSession } from "@/lib/auth";
import { getDashboard } from "@/lib/dashboard";
import { db, ensureSchema } from "@/lib/db";
import { resolveClientDate } from "@/lib/date";
import { fail, readBody } from "@/lib/http";
import { readName, readPin, readText } from "@/lib/validation";

export async function POST(request: Request) {
  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const name = readName(body.name);
  const pin = readPin(body.pin);
  const inviteCode = readText(body.inviteCode, 1, 80);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const timezone =
    typeof body.timezone === "string" && body.timezone.trim()
      ? body.timezone.trim().slice(0, 60)
      : "UTC";

  if (!name) return fail("Use a name with 2 to 30 letters or numbers.");
  if (!pin) return fail("Your PIN must be 4 to 8 digits.");
  if (!inviteCode) return fail("Enter the invite code.");

  const expectedCode = process.env.INVITE_CODE || "SHOWUP2027";
  if (inviteCode !== expectedCode) {
    return fail("That invite code is not correct.", 403);
  }

  const nameKey = name.toLowerCase();
  await ensureSchema();
  const existingResult = await db.execute({
    sql: "SELECT id FROM users WHERE name_key = ?",
    args: [nameKey],
  });

  if (existingResult.rows.length > 0) {
    return fail("That name is already in use. Add a last name or an initial.", 409);
  }

  const pinHash = await bcrypt.hash(pin, 10);
  const insertResult = await db.execute({
    sql: "INSERT INTO users (name, name_key, pin_hash, email, timezone) VALUES (?, ?, ?, ?, ?)",
    args: [name, nameKey, pinHash, email || null, timezone],
  });

  const user = { id: Number(insertResult.lastInsertRowid), name };
  await createSession(user.id);
  return Response.json(getDashboard(user, resolveClientDate(body.date)));
}