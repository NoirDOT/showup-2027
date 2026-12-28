import "server-only";
import { db } from "./db";
import { addDays, startOfWeek } from "./date";
import type {
  DailyEntry,
  Dashboard,
  Goals,
  Member,
  SessionUser,
  WeekDay,
} from "./types";

const DEFAULT_GOALS = {
  calorieGoal: 2000,
  calorieDaysGoal: 5,
  stepGoal: 8000,
  stepDaysGoal: 5,
  exerciseDaysGoal: 3,
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type GoalRow = {
  week_start: string;
  calorie_goal: number;
  calorie_days_goal: number;
  step_goal: number;
  step_days_goal: number;
  exercise_days_goal: number;
};

type DailyRow = {
  date: string;
  calories: number | null;
  steps: number | null;
  exercise_minutes: number | null;
  updated_at: string;
};

type WeekRow = {
  date: string;
  calories: number | null;
  steps: number | null;
  exercise_minutes: number | null;
};

type WeightRow = {
  weight_kg: number;
  date: string;
};

type UserRow = {
  id: number;
  name: string;
};

type TodayRow = {
  user_id: number;
  steps: number | null;
  exercise_minutes: number | null;
};

type StreakRow = {
  user_id: number;
  date: string;
  exercise_minutes: number | null;
};

function mapGoals(row: GoalRow, weekStart: string): Goals {
  return {
    weekStart,
    calorieGoal: row.calorie_goal,
    calorieDaysGoal: row.calorie_days_goal,
    stepGoal: row.step_goal,
    stepDaysGoal: row.step_days_goal,
    exerciseDaysGoal: row.exercise_days_goal,
  };
}

function getEffectiveGoals(userId: number, weekStart: string): Goals {
  const current = db
    .prepare(
      `SELECT week_start, calorie_goal, calorie_days_goal, step_goal, step_days_goal, exercise_days_goal
       FROM weekly_goals
       WHERE user_id = ? AND week_start = ?`,
    )
    .get(userId, weekStart) as GoalRow | undefined;

  if (current) return mapGoals(current, weekStart);

  const previous = db
    .prepare(
      `SELECT week_start, calorie_goal, calorie_days_goal, step_goal, step_days_goal, exercise_days_goal
       FROM weekly_goals
       WHERE user_id = ? AND week_start < ?
       ORDER BY week_start DESC
       LIMIT 1`,
    )
    .get(userId, weekStart) as GoalRow | undefined;

  if (previous) return mapGoals(previous, weekStart);

  return { weekStart, ...DEFAULT_GOALS };
}

function streakLength(dates: Set<string>, today: string): number {
  let cursor = today;
  if (!dates.has(cursor)) cursor = addDays(cursor, -1);

  let count = 0;
  while (dates.has(cursor) && count < 1000) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

export function getDashboard(user: SessionUser, date: string): Dashboard {
  const weekStart = startOfWeek(date);
  const weekEnd = addDays(weekStart, 6);
  const goals = getEffectiveGoals(user.id, weekStart);

  const todayRow = db
    .prepare(
      `SELECT date, calories, steps, exercise_minutes, updated_at
       FROM daily_checkins
       WHERE user_id = ? AND date = ?`,
    )
    .get(user.id, date) as DailyRow | undefined;

  const today: DailyEntry | null = todayRow
    ? {
        date: todayRow.date,
        calories: todayRow.calories,
        steps: todayRow.steps,
        exerciseMinutes: todayRow.exercise_minutes,
        updatedAt: todayRow.updated_at,
      }
    : null;

  const weekRows = db
    .prepare(
      `SELECT date, calories, steps, exercise_minutes
       FROM daily_checkins
       WHERE user_id = ? AND date >= ? AND date <= ?`,
    )
    .all(user.id, weekStart, weekEnd) as WeekRow[];
  const weekEntries = new Map(weekRows.map((row) => [row.date, row]));

  const weightRow = db
    .prepare(
      `SELECT weight_kg, date
       FROM weight_checkins
       WHERE user_id = ? AND week_start = ?`,
    )
    .get(user.id, weekStart) as WeightRow | undefined;

  const weight = weightRow
    ? { weightKg: weightRow.weight_kg, date: weightRow.date }
    : null;

  let checkinDays = 0;
  let calorieDaysMet = 0;
  let stepDaysMet = 0;
  let exerciseDaysMet = 0;

  for (const row of weekRows) {
    if (row.date > date) continue;
    checkinDays += 1;
    if (row.calories !== null && row.calories <= goals.calorieGoal) calorieDaysMet += 1;
    if (row.steps !== null && row.steps >= goals.stepGoal) stepDaysMet += 1;
    if (row.exercise_minutes !== null && row.exercise_minutes > 0) exerciseDaysMet += 1;
  }

  const goalsMet = [
    calorieDaysMet >= goals.calorieDaysGoal,
    stepDaysMet >= goals.stepDaysGoal,
    exerciseDaysMet >= goals.exerciseDaysGoal,
    Boolean(weight),
  ].filter(Boolean).length;

  const days: WeekDay[] = WEEKDAYS.map((weekday, index) => {
    const dayDate = addDays(weekStart, index);
    const entry = weekEntries.get(dayDate);
    return {
      date: dayDate,
      weekday,
      day: Number(dayDate.slice(8, 10)),
      isToday: dayDate === date,
      isFuture: dayDate > date,
      checkedIn: Boolean(entry),
      exercised: (entry?.exercise_minutes ?? 0) > 0,
      caloriesMet:
        entry?.calories !== null &&
        entry?.calories !== undefined &&
        entry.calories <= goals.calorieGoal,
      stepsMet:
        entry?.steps !== null &&
        entry?.steps !== undefined &&
        entry.steps >= goals.stepGoal,
    };
  });

  const since = addDays(date, -730);
  const streakRows = db
    .prepare(
      `SELECT user_id, date, exercise_minutes
       FROM daily_checkins
       WHERE date >= ? AND date <= ?`,
    )
    .all(since, date) as StreakRow[];

  const checkinDates = new Map<number, Set<string>>();
  const exerciseDates = new Map<number, Set<string>>();

  for (const row of streakRows) {
    const checkins = checkinDates.get(row.user_id) ?? new Set<string>();
    checkins.add(row.date);
    checkinDates.set(row.user_id, checkins);

    if ((row.exercise_minutes ?? 0) > 0) {
      const exercises = exerciseDates.get(row.user_id) ?? new Set<string>();
      exercises.add(row.date);
      exerciseDates.set(row.user_id, exercises);
    }
  }

  const users = db
    .prepare("SELECT id, name FROM users ORDER BY name COLLATE NOCASE")
    .all() as UserRow[];

  const todayRows = db
    .prepare(
      `SELECT user_id, steps, exercise_minutes
       FROM daily_checkins
       WHERE date = ?`,
    )
    .all(date) as TodayRow[];
  const todayByUser = new Map(todayRows.map((row) => [row.user_id, row]));

  const members: Member[] = users.map((member) => {
    const todayEntry = todayByUser.get(member.id);
    const memberGoals = getEffectiveGoals(member.id, weekStart);
    return {
      id: member.id,
      name: member.name,
      isMe: member.id === user.id,
      checkedInToday: Boolean(todayEntry),
      stepsGoalMetToday:
        todayEntry?.steps !== null &&
        todayEntry?.steps !== undefined &&
        todayEntry.steps >= memberGoals.stepGoal,
      exercisedToday: (todayEntry?.exercise_minutes ?? 0) > 0,
      checkinStreak: streakLength(checkinDates.get(member.id) ?? new Set(), date),
      exerciseStreak: streakLength(exerciseDates.get(member.id) ?? new Set(), date),
    };
  });

  members.sort((a, b) => {
    if (a.checkedInToday !== b.checkedInToday) return a.checkedInToday ? -1 : 1;
    if (a.checkinStreak !== b.checkinStreak) return b.checkinStreak - a.checkinStreak;
    if (a.exerciseStreak !== b.exerciseStreak) return b.exerciseStreak - a.exerciseStreak;
    return a.name.localeCompare(b.name);
  });

  return {
    user,
    date,
    weekStart,
    today,
    goals,
    weight,
    progress: {
      checkinDays,
      calorieDaysMet,
      stepDaysMet,
      exerciseDaysMet,
      goalsMet,
      weighedIn: Boolean(weight),
    },
    checkinStreak: streakLength(checkinDates.get(user.id) ?? new Set(), date),
    exerciseStreak: streakLength(exerciseDates.get(user.id) ?? new Set(), date),
    days,
    members,
    memberCount: users.length,
  };
}
