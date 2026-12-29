import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db, ensureSchema } from "./db";
import type { SessionUser } from "./types";

const COOKIE_NAME = "showup_session";
const SESSION_DAYS = 30;

type SessionRow = {
  id: number;
  name: string;
  nickname: string | null;
  nickname_only: number;
  expires_at: string;
};

type LoginAttempt = {
  count: number;
  resetAt: number;
};

const globalAuth = globalThis as unknown as {
  showUpLoginAttempts?: Map<string, LoginAttempt>;
};

const loginAttempts = globalAuth.showUpLoginAttempts ?? new Map<string, LoginAttempt>();
globalAuth.showUpLoginAttempts = loginAttempts;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: number): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);

  await ensureSchema();
  await db.batch([
    { sql: "DELETE FROM sessions WHERE expires_at <= ?", args: [new Date().toISOString()] },
    { sql: "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)", args: [hashToken(token), userId, expires.toISOString()] },
  ]);

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  await ensureSchema();
  const result = await db.execute({
    sql: `SELECT u.id, u.name, u.nickname, u.nickname_only, s.expires_at
           FROM sessions s
           JOIN users u ON u.id = s.user_id
           WHERE s.token_hash = ?`,
    args: [hashToken(token)],
  });

  const row = result.rows[0] as unknown as SessionRow | undefined;
  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    await db.execute({ sql: "DELETE FROM sessions WHERE token_hash = ?", args: [hashToken(token)] });
    return null;
  }

  return {
    id: Number(row.id),
    name: String(row.name),
    nickname: row.nickname ? String(row.nickname) : null,
    nicknameOnly: Number(row.nickname_only) === 1,
  };
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    await ensureSchema();
    await db.execute({ sql: "DELETE FROM sessions WHERE token_hash = ?", args: [hashToken(token)] });
  }
  cookieStore.delete(COOKIE_NAME);
}

export function isLoginLocked(nameKey: string): boolean {
  const attempt = loginAttempts.get(nameKey);
  if (!attempt) return false;
  if (attempt.resetAt <= Date.now()) {
    loginAttempts.delete(nameKey);
    return false;
  }
  return attempt.count >= 5;
}

export function recordLoginFailure(nameKey: string): void {
  const now = Date.now();
  const attempt = loginAttempts.get(nameKey);
  if (!attempt || attempt.resetAt <= now) {
    loginAttempts.set(nameKey, { count: 1, resetAt: now + 5 * 60_000 });
    return;
  }
  attempt.count += 1;
}

export function clearLoginFailures(nameKey: string): void {
  loginAttempts.delete(nameKey);
}