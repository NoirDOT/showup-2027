import { getSessionUser } from "@/lib/auth";
import { getDashboard } from "@/lib/dashboard";
import { db, ensureSchema } from "@/lib/db";
import { resolveClientDate } from "@/lib/date";
import { fail, readBody } from "@/lib/http";
import { readText } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Not signed in.", 401);

  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const rawNickname =
    typeof body.nickname === "string"
      ? body.nickname.trim().replace(/\s+/g, " ")
      : (user.nickname ?? "");

  let nickname: string | null;
  if (rawNickname === "") {
    nickname = null;
  } else {
    nickname = readText(rawNickname, 2, 20);
    if (!nickname) return fail("Nickname must be 2 to 20 letters or numbers.");
  }

  const nicknameOnly =
    typeof body.nicknameOnly === "boolean" ? body.nicknameOnly : user.nicknameOnly;
  if (nicknameOnly && !nickname) {
    return fail("Add a nickname before hiding your name on leaderboards.");
  }

  await ensureSchema();
  await db.execute({
    sql: "UPDATE users SET nickname = ?, nickname_only = ? WHERE id = ?",
    args: [nickname, nicknameOnly ? 1 : 0, user.id],
  });

  const updated = {
    id: user.id,
    name: user.name,
    nickname,
    nicknameOnly,
  };
  return Response.json(await getDashboard(updated, resolveClientDate(body.date)));
}
