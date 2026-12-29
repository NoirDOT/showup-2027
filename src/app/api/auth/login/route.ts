import bcrypt from "bcryptjs";
import {
  clearLoginFailures,
  createSession,
  isLoginLocked,
  recordLoginFailure,
} from "@/lib/auth";
import { getDashboard } from "@/lib/dashboard";
import { db, ensureSchema } from "@/lib/db";
import { resolveClientDate } from "@/lib/date";
import { fail, readBody } from "@/lib/http";
import { readName, readPin } from "@/lib/validation";

type LoginRow = {
  id: number;
  name: string;
  nickname: string | null;
  nickname_only: number;
  pin_hash: string;
};

export async function POST(request: Request) {
  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const name = readName(body.name);
  const pin = readPin(body.pin);
  if (!name || !pin) return fail("Enter your name and your 6-digit PIN.");

  const nameKey = name.toLowerCase();
  if (isLoginLocked(nameKey)) {
    return fail("Too many wrong PINs. Try again in a few minutes.", 429);
  }

  await ensureSchema();
  const rowResult = await db.execute({
    sql: "SELECT id, name, nickname, nickname_only, pin_hash FROM users WHERE name_key = ?",
    args: [nameKey],
  });

  const row = rowResult.rows[0] as unknown as LoginRow | undefined;

  const pinMatches = row ? await bcrypt.compare(pin, String(row.pin_hash)) : false;
  if (!row || !pinMatches) {
    recordLoginFailure(nameKey);
    return fail("Name or PIN is not correct.", 401);
  }

  clearLoginFailures(nameKey);
  const user = {
    id: Number(row.id),
    name: String(row.name),
    nickname: row.nickname ? String(row.nickname) : null,
    nicknameOnly: Number(row.nickname_only) === 1,
  };
  await createSession(user.id);
  return Response.json(await getDashboard(user, resolveClientDate(body.date)));
}