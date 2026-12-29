import "server-only";
import { createClient, type Client } from "@libsql/client";
import { seedDemoData } from "./seed";

const globalForDatabase = globalThis as unknown as {
  showUpDatabase?: Client;
  showUpSchemaPromise?: Promise<void>;
};

function createDatabase(): Client {
  let url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url) {
    // Local dev fallback. On Vercel/serverless without Turso configured,
    // use a writable temp path so the build does not crash, but data will
    // not persist. Set TURSO_DATABASE_URL + TURSO_AUTH_TOKEN for real data.
    if (process.env.VERCEL) {
      url = "file:/tmp/showup.db";
    } else {
      try {
        const fs = require("node:fs");
        if (!fs.existsSync("./data")) fs.mkdirSync("./data", { recursive: true });
      } catch {
        // ignore
      }
      url = "file:./data/showup.db";
    }
  }

  const client = createClient({
    url,
    authToken,
  });

  return client;
}

export const db: Client = globalForDatabase.showUpDatabase ?? createDatabase();

if (process.env.NODE_ENV !== "production") {
  globalForDatabase.showUpDatabase = db;
}

let schemaPromise: Promise<void> | null = globalForDatabase.showUpSchemaPromise ?? null;

const seedPromise: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await db.execute(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE, pin_hash TEXT NOT NULL, email TEXT, timezone TEXT NOT NULL DEFAULT 'UTC', photo TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')));`);
      await db.execute(`CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));`);
      await db.execute(`CREATE TABLE IF NOT EXISTS daily_checkins (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, date TEXT NOT NULL, calories INTEGER, steps INTEGER, exercise_minutes INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (user_id, date));`);
      await db.execute(`CREATE TABLE IF NOT EXISTS weekly_goals (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, week_start TEXT NOT NULL, calorie_goal INTEGER NOT NULL, calorie_days_goal INTEGER NOT NULL, step_goal INTEGER NOT NULL, step_days_goal INTEGER NOT NULL, exercise_days_goal INTEGER NOT NULL, rest_days_goal INTEGER NOT NULL DEFAULT 2, updated_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (user_id, week_start));`);
      await db.execute(`CREATE TABLE IF NOT EXISTS weight_checkins (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, week_start TEXT NOT NULL, date TEXT NOT NULL, weight_kg REAL NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (user_id, week_start));`);
      await db.execute(`CREATE TABLE IF NOT EXISTS push_subscriptions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));`);
      await db.execute(`CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
      await db.execute(`CREATE TABLE IF NOT EXISTS broadcasts (id INTEGER PRIMARY KEY AUTOINCREMENT, message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));`);
      await db.execute(`CREATE TABLE IF NOT EXISTS streak_freezes (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, date TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (user_id, date));`);
      await db.execute(`CREATE TABLE IF NOT EXISTS squads (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE, code TEXT NOT NULL UNIQUE, created_by INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')));`);
      await db.execute(`CREATE TABLE IF NOT EXISTS squad_members (squad_id INTEGER NOT NULL REFERENCES squads(id) ON DELETE CASCADE, user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE, joined_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (squad_id, user_id));`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_squad_members_squad ON squad_members (squad_id);`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_checkins_user_date ON daily_checkins (user_id, date);`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_checkins_date ON daily_checkins (date);`);
      await db.execute(`CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);`);

      // Add email column (migration for older databases)
      try {
        await db.execute("ALTER TABLE users ADD COLUMN email TEXT");
      } catch {
        // Column already exists
      }

      // Add rest_days_goal column (migration for older databases)
      try {
        await db.execute("ALTER TABLE weekly_goals ADD COLUMN rest_days_goal INTEGER NOT NULL DEFAULT 2");
      } catch {
        // Column already exists
      }

      // Add timezone column (migration for older databases)
      try {
        await db.execute("ALTER TABLE users ADD COLUMN timezone TEXT NOT NULL DEFAULT 'UTC'");
      } catch {
        // Column already exists
      }

      // Add photo column (migration for older databases)
      try {
        await db.execute("ALTER TABLE users ADD COLUMN photo TEXT");
      } catch {
        // Column already exists
      }

      // Add nickname column (migration for older databases)
      try {
        await db.execute("ALTER TABLE users ADD COLUMN nickname TEXT");
      } catch {
        // Column already exists
      }

      // Add nickname_only column (migration for older databases)
      try {
        await db.execute("ALTER TABLE users ADD COLUMN nickname_only INTEGER NOT NULL DEFAULT 0");
      } catch {
        // Column already exists
      }

      // Seed demo data after schema is ready
      await seedDemoData(db);
    })();
    if (process.env.NODE_ENV !== "production") {
      globalForDatabase.showUpSchemaPromise = schemaPromise;
    }
  }
  return schemaPromise;
}