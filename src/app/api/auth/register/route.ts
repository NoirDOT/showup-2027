import bcrypt from "bcryptjs";
import { createSession } from "@/lib/auth";
import { getDashboard } from "@/lib/dashboard";
import { db } from "@/lib/db";
import { resolveClientDate } from "@/lib/date";
import { fail, readBody } from "@/lib/http";
import { readName, readPin, readText } from "@/lib/validation";

export async function POST(request: Request) {
  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const name = readName(body.name);
  const pin = readPin(body.pin);
  const inviteCode = readText(body.inviteCode, 1, 80);

  if (!name) return fail("Use a name with 2 to 30 letters or numbers.");
  if (!pin) return fail("Your PIN must be 4 to 8 digits.");
  if (!inviteCode) return fail("Enter the invite code.");

  const expectedCode = process.env.INVITE_CODE || "SHOWUP2027";
  if (inviteCode !== expectedCode) {
    return fail("That invite code is not correct.", 403);
  }

  const nameKey = name.toLowerCase();
  const existing = db.prepare("SELECT id FROM users WHERE name_key = ?").get(nameKey);
  if (existing) {
    return fail("That name is already in use. Add a last name or an initial.", 409);
  }

  const pinHash = await bcrypt.hash(pin, 10);
  const result = db
    .prepare("INSERT INTO users (name, name_key, pin_hash) VALUES (?, ?, ?)")
    .run(name, nameKey, pinHash);

  const user = { id: Number(result.lastInsertRowid), name };
  await createSession(user.id);
  return Response.json(getDashboard(user, resolveClientDate(body.date)));
}
