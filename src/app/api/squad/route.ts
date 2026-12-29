import { randomBytes } from "node:crypto";
import { getSessionUser } from "@/lib/auth";
import { getDashboard } from "@/lib/dashboard";
import { db, ensureSchema } from "@/lib/db";
import { resolveClientDate } from "@/lib/date";
import { fail, readBody } from "@/lib/http";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeCode(length = 6): string {
  const bytes = randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return code;
}

function nameKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Not signed in.", 401);

  const body = await readBody(request);
  if (!body) return fail("Send a valid request.");

  const action = body.action;
  const date = resolveClientDate(body.date);
  await ensureSchema();

  if (action === "leave") {
    const member = await db.execute({
      sql: `SELECT squad_id FROM squad_members WHERE user_id = ?`,
      args: [user.id],
    });
    const squadId = Number((member.rows[0] as any)?.squad_id);
    if (!squadId) return fail("You are not in a squad.", 400);

    await db.execute({
      sql: `DELETE FROM squad_members WHERE user_id = ?`,
      args: [user.id],
    });
    const left = await db.execute({
      sql: `SELECT COUNT(*) AS c FROM squad_members WHERE squad_id = ?`,
      args: [squadId],
    });
    if (Number((left.rows[0] as any)?.c ?? 0) === 0) {
      await db.execute({ sql: `DELETE FROM squads WHERE id = ?`, args: [squadId] });
    }
    return Response.json(await getDashboard(user, date));
  }

  if (action === "create") {
    const rawName = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
    if (rawName.length < 2 || rawName.length > 40) {
      return fail("Squad name must be 2 to 40 characters.");
    }

    const existing = await db.execute({
      sql: `SELECT id FROM squads WHERE name_key = ?`,
      args: [nameKey(rawName)],
    });
    if (existing.rows.length > 0) {
      return fail("That squad name is taken. Try another name.", 409);
    }

    const current = await db.execute({
      sql: `SELECT squad_id FROM squad_members WHERE user_id = ?`,
      args: [user.id],
    });
    if (current.rows.length > 0) {
      return fail("You are already in a squad. Leave it first.", 400);
    }

    let code = makeCode();
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const clash = await db.execute({
        sql: `SELECT id FROM squads WHERE code = ?`,
        args: [code],
      });
      if (clash.rows.length === 0) break;
      code = makeCode();
    }

    const inserted = await db.execute({
      sql: `INSERT INTO squads (name, name_key, code, created_by) VALUES (?, ?, ?, ?)`,
      args: [rawName, nameKey(rawName), code, user.id],
    });
    const squadId = Number(inserted.lastInsertRowid);
    await db.execute({
      sql: `INSERT INTO squad_members (squad_id, user_id) VALUES (?, ?)`,
      args: [squadId, user.id],
    });

    return Response.json(await getDashboard(user, date));
  }

  if (action === "join") {
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!/^[A-Z0-9]{4,12}$/.test(code)) {
      return fail("Enter a valid squad code.");
    }

    const found = await db.execute({
      sql: `SELECT id FROM squads WHERE code = ?`,
      args: [code],
    });
    const squadId = Number((found.rows[0] as any)?.id);
    if (!squadId) return fail("No squad found with that code.", 404);

    const current = await db.execute({
      sql: `SELECT squad_id FROM squad_members WHERE user_id = ?`,
      args: [user.id],
    });
    const currentSquadId = Number((current.rows[0] as any)?.squad_id);
    if (currentSquadId === squadId) {
      return fail("You are already in that squad.", 400);
    }
    if (currentSquadId) {
      return fail("You are already in a squad. Leave it first.", 400);
    }

    await db.execute({
      sql: `INSERT INTO squad_members (squad_id, user_id) VALUES (?, ?)`,
      args: [squadId, user.id],
    });

    return Response.json(await getDashboard(user, date));
  }

  return fail("Unknown action.", 400);
}
