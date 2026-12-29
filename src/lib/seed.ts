import type { Client } from "@libsql/client";
import bcrypt from "bcryptjs";
import { addDays, serverToday, startOfWeek } from "./date";

type DemoProfile = {
  name: string;
  goal: {
    calorieGoal: number;
    calorieDaysGoal: number;
    stepGoal: number;
    stepDaysGoal: number;
    exerciseDaysGoal: number;
  };
  checkedToday: boolean;
  pastCheckinStreak: number;
  pastExerciseStreak: number;
  exerciseToday: boolean;
  weighedIn: boolean;
};

const PROFILES: DemoProfile[] = [
  {
    name: "Maya",
    goal: { calorieGoal: 1900, calorieDaysGoal: 5, stepGoal: 8000, stepDaysGoal: 5, exerciseDaysGoal: 3 },
    checkedToday: false,
    pastCheckinStreak: 5,
    pastExerciseStreak: 2,
    exerciseToday: false,
    weighedIn: false,
  },
  {
    name: "Jonas",
    goal: { calorieGoal: 2400, calorieDaysGoal: 6, stepGoal: 10000, stepDaysGoal: 5, exerciseDaysGoal: 4 },
    checkedToday: true,
    pastCheckinStreak: 9,
    pastExerciseStreak: 1,
    exerciseToday: true,
    weighedIn: true,
  },
  {
    name: "Priya",
    goal: { calorieGoal: 1800, calorieDaysGoal: 6, stepGoal: 9000, stepDaysGoal: 6, exerciseDaysGoal: 4 },
    checkedToday: true,
    pastCheckinStreak: 13,
    pastExerciseStreak: 3,
    exerciseToday: false,
    weighedIn: true,
  },
  {
    name: "Sam",
    goal: { calorieGoal: 2200, calorieDaysGoal: 5, stepGoal: 7500, stepDaysGoal: 4, exerciseDaysGoal: 3 },
    checkedToday: false,
    pastCheckinStreak: 2,
    pastExerciseStreak: 0,
    exerciseToday: false,
    weighedIn: true,
  },
  {
    name: "Noor",
    goal: { calorieGoal: 2000, calorieDaysGoal: 5, stepGoal: 8500, stepDaysGoal: 5, exerciseDaysGoal: 3 },
    checkedToday: true,
    pastCheckinStreak: 6,
    pastExerciseStreak: 0,
    exerciseToday: false,
    weighedIn: true,
  },
  {
    name: "Leo",
    goal: { calorieGoal: 2600, calorieDaysGoal: 5, stepGoal: 10000, stepDaysGoal: 4, exerciseDaysGoal: 4 },
    checkedToday: true,
    pastCheckinStreak: 1,
    pastExerciseStreak: 0,
    exerciseToday: true,
    weighedIn: false,
  },
  {
    name: "Ana",
    goal: { calorieGoal: 1700, calorieDaysGoal: 6, stepGoal: 7000, stepDaysGoal: 5, exerciseDaysGoal: 3 },
    checkedToday: false,
    pastCheckinStreak: 1,
    pastExerciseStreak: 0,
    exerciseToday: false,
    weighedIn: false,
  },
  {
    name: "Tom",
    goal: { calorieGoal: 2300, calorieDaysGoal: 5, stepGoal: 8000, stepDaysGoal: 5, exerciseDaysGoal: 3 },
    checkedToday: false,
    pastCheckinStreak: 3,
    pastExerciseStreak: 1,
    exerciseToday: false,
    weighedIn: false,
  },
];

const TODAY_CALORIE_DELTAS = [-180, 120, -90, 200, -150, 80, -30, 160];
const TODAY_STEP_DELTAS = [1200, 600, 1500, -900, 400, 1900, -500, 800];

export async function seedDemoData(db: Client): Promise<void> {
  if (process.env.SEED_DEMO === "false") return;

  const existingResult = await db.execute("SELECT COUNT(*) AS count FROM users");
  const existing = existingResult.rows[0] as unknown as { count: number };
  if (Number(existing.count) > 0) return;

  const today = serverToday();
  const demoPinHash = bcrypt.hashSync("123456", 10);

  const tx = await db.transaction();
  try {
    for (let i = 0; i < PROFILES.length; i++) {
      const profile = PROFILES[i];
      const insertUserResult = await tx.execute({
        sql: "INSERT INTO users (name, name_key, pin_hash) VALUES (?, ?, ?)",
        args: [profile.name, profile.name.toLowerCase(), demoPinHash],
      });

      const userId = Number(insertUserResult.lastInsertRowid);

      for (let weeksAgo = 0; weeksAgo <= 4; weeksAgo += 1) {
        const week = startOfWeek(addDays(today, -7 * weeksAgo));
        await tx.execute({
          sql: `INSERT INTO weekly_goals
            (user_id, week_start, calorie_goal, calorie_days_goal, step_goal, step_days_goal, exercise_days_goal)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [
            userId,
            week,
            profile.goal.calorieGoal,
            profile.goal.calorieDaysGoal,
            profile.goal.stepGoal,
            profile.goal.stepDaysGoal,
            profile.goal.exerciseDaysGoal,
          ],
        });

        if (weeksAgo === 0 && !profile.weighedIn) continue;
        const weight = Math.round((74 + i * 3.7 + weeksAgo * 0.25 + ((i + weeksAgo) % 3) * 0.15) * 10) / 10;
        await tx.execute({
          sql: `INSERT INTO weight_checkins (user_id, week_start, date, weight_kg)
            VALUES (?, ?, ?, ?)`,
          args: [userId, week, weeksAgo === 0 ? today : addDays(week, 4), weight],
        });
      }

      for (let offset = 0; offset >= -27; offset -= 1) {
        const daysAgo = Math.abs(offset);
        let checkedIn: boolean;
        let exercised: boolean;

        if (offset === 0) {
          checkedIn = profile.checkedToday;
          exercised = checkedIn && profile.exerciseToday;
        } else {
          if (daysAgo <= profile.pastCheckinStreak) {
            checkedIn = true;
          } else if (daysAgo === profile.pastCheckinStreak + 1) {
            checkedIn = false;
          } else {
            checkedIn = (daysAgo + i * 3) % 4 !== 0;
          }

          if (daysAgo <= profile.pastExerciseStreak) {
            exercised = true;
          } else if (daysAgo === profile.pastExerciseStreak + 1) {
            exercised = false;
          } else {
            exercised = checkedIn && (daysAgo + i * 2) % 3 === 0;
          }
        }

        if (!checkedIn) continue;

        let calories: number;
        let steps: number;
        let exerciseMinutes: number;

        if (offset === 0) {
          calories = Math.max(900, profile.goal.calorieGoal + TODAY_CALORIE_DELTAS[i]);
          steps = Math.max(1000, profile.goal.stepGoal + TODAY_STEP_DELTAS[i]);
          exerciseMinutes = exercised ? 30 + (i % 4) * 10 : 0;
        } else {
          calories = Math.max(
            900,
            profile.goal.calorieGoal + (((daysAgo * 7 + i * 13) % 5) - 2) * 100,
          );
          steps = Math.max(
            1000,
            profile.goal.stepGoal + (((daysAgo * 5 + i * 11) % 7) - 3) * 700,
          );
          exerciseMinutes = exercised ? 25 + ((daysAgo + i) % 4) * 10 : 0;
        }

        await tx.execute({
          sql: `INSERT INTO daily_checkins (user_id, date, calories, steps, exercise_minutes, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
          args: [
            userId,
            addDays(today, offset),
            calories,
            steps,
            exerciseMinutes,
            new Date().toISOString(),
          ],
        });
      }
    }

    await tx.commit();
  } catch (e) {
    await tx.rollback();
    throw e;
  }
}