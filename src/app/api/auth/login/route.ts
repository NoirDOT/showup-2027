import bcrypt from "bcryptjs";
import {
  clearLoginFailures,
  createSession,
  isLoginLocked,
  recordLoginFailure,
} from "@/lib/auth";
import { getDashboard } from "@/lib/dashboard";
import { db } from "@/lib/db";
import { resolveClientDate } from "@/lib/date";
import { fail, readBody } from "@/lib/http";
import { readName, readPin } from "@/lib/validation";

type LoginRow = {
  id: number;
  name: string;
  pin_hash: string;
};

export async function POST(request: Request) {
  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const name = readName(body.name);
  const pin = readPin(body.pin);
  if (!name || !pin) return fail("Enter your name and your 4 to 8 digit PIN.");

  const nameKey = name.toLowerCase();
  if (isLoginLocked(nameKey)) {
    return fail("Too many wrong PINs. Try again in a few minutes.", 429);
  }

  const row = db
    .prepare("SELECT id, name, pin_hash FROM users WHERE name_key = ?")
    .get(nameKey) as LoginRow | undefined;

  const pinMatches = row ? await bcrypt.compare(pin, row.pin_hash) : false;
  if (!row || !pinMatches) {
    recordLoginFailure(nameKey);
    return fail("Name or PIN is not correct.", 401);
  }

  clearLoginFailures(nameKey);
  const user = { id: row.id, name: row.name };
  await createSession(user.id);
  return Response.json(getDashboard(user, resolveClientDate(body.date)));
}
