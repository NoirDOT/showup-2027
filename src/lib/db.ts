import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { seedDemoData } from "./seed";

const globalForDatabase = globalThis as unknown as {
  showUpDatabase?: Database.Database;
};

function createDatabase(): Database.Database {
  const databasePath =
    process.env.DATABASE_PATH || path.join(process.cwd(), "data", "showup.db");

  if (databasePath !== ":memory:") {
    fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  }

  const database = new Database(databasePath);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");

  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      name_key TEXT NOT NULL UNIQUE,
      pin_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS daily_checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      calories INTEGER,
      steps INTEGER,
      exercise_minutes INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, date)
    );

    CREATE TABLE IF NOT EXISTS weekly_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      week_start TEXT NOT NULL,
      calorie_goal INTEGER NOT NULL,
      calorie_days_goal INTEGER NOT NULL,
      step_goal INTEGER NOT NULL,
      step_days_goal INTEGER NOT NULL,
      exercise_days_goal INTEGER NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, week_start)
    );

    CREATE TABLE IF NOT EXISTS weight_checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      week_start TEXT NOT NULL,
      date TEXT NOT NULL,
      weight_kg REAL NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, week_start)
    );

    CREATE INDEX IF NOT EXISTS idx_checkins_user_date
      ON daily_checkins (user_id, date);
    CREATE INDEX IF NOT EXISTS idx_checkins_date
      ON daily_checkins (date);
    CREATE INDEX IF NOT EXISTS idx_sessions_user
      ON sessions (user_id);
  `);

  seedDemoData(database);
  return database;
}

export const db: Database.Database =
  globalForDatabase.showUpDatabase ?? createDatabase();

if (process.env.NODE_ENV !== "production") {
  globalForDatabase.showUpDatabase = db;
}
