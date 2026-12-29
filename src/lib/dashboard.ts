import "server-only";
import { db, ensureSchema } from "./db";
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
  restDaysGoal: 2,
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type GoalRow = {
  week_start: string;
  calorie_goal: number;
  calorie_days_goal: number;
  step_goal: number;
  step_days_goal: number;
  exercise_days_goal: number;
  rest_days_goal: number;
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
  nickname: string | null;
  nickname_only: number;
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
    restDaysGoal: row.rest_days_goal ?? 2,
  };
}

async function getEffectiveGoals(userId: number, weekStart: string): Promise<Goals> {
  await ensureSchema();
  const currentResult = await db.execute({
    sql: `SELECT week_start, calorie_goal, calorie_days_goal, step_goal, step_days_goal, exercise_days_goal, rest_days_goal
           FROM weekly_goals
           WHERE user_id = ? AND week_start = ?`,
    args: [userId, weekStart],
  });

  const current = currentResult.rows[0] as unknown as GoalRow | undefined;
  if (current) return mapGoals(current, weekStart);

  const previousResult = await db.execute({
    sql: `SELECT week_start, calorie_goal, calorie_days_goal, step_goal, step_days_goal, exercise_days_goal, rest_days_goal
           FROM weekly_goals
           WHERE user_id = ? AND week_start < ?
           ORDER BY week_start DESC
           LIMIT 1`,
    args: [userId, weekStart],
  });

  const previous = previousResult.rows[0] as unknown as GoalRow | undefined;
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

export async function getDashboard(user: SessionUser, date: string): Promise<Dashboard> {
  await ensureSchema();
  const weekStart = startOfWeek(date);
  const weekEnd = addDays(weekStart, 6);

  const monthStart = `${date.slice(0, 7)}-01`;
  const freezesUsedResult = await db.execute({
    sql: `SELECT COUNT(*) AS c FROM streak_freezes WHERE user_id = ? AND date >= ?`,
    args: [user.id, monthStart],
  });
  const freezesUsed = Number((freezesUsedResult.rows[0] as any)?.c ?? 0);
  const goals = await getEffectiveGoals(user.id, weekStart);

  const todayResult = await db.execute({
    sql: `SELECT date, calories, steps, exercise_minutes, updated_at
           FROM daily_checkins
           WHERE user_id = ? AND date = ?`,
    args: [user.id, date],
  });

  const todayRow = todayResult.rows[0] as unknown as DailyRow | undefined;
  const today: DailyEntry | null = todayRow
    ? {
        date: todayRow.date,
        calories: todayRow.calories,
        steps: todayRow.steps,
        exerciseMinutes: todayRow.exercise_minutes,
        updatedAt: todayRow.updated_at,
      }
    : null;

  const weekResult = await db.execute({
    sql: `SELECT date, calories, steps, exercise_minutes
           FROM daily_checkins
           WHERE user_id = ? AND date >= ? AND date <= ?`,
    args: [user.id, weekStart, weekEnd],
  });

  const weekRows = weekResult.rows as unknown as WeekRow[];
  const weekEntries = new Map(weekRows.map((row) => [row.date, row]));

  const weightResult = await db.execute({
    sql: `SELECT weight_kg, date
           FROM weight_checkins
           WHERE user_id = ? AND week_start = ?`,
    args: [user.id, weekStart],
  });

  const weightRow = weightResult.rows[0] as unknown as WeightRow | undefined;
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
  const streakResult = await db.execute({
    sql: `SELECT user_id, date, exercise_minutes
           FROM daily_checkins
           WHERE date >= ? AND date <= ?`,
    args: [since, date],
  });

  const streakRows = streakResult.rows as unknown as StreakRow[];

  const freezesResult = await db.execute({
    sql: `SELECT user_id, date FROM streak_freezes WHERE date >= ? AND date <= ?`,
    args: [since, date],
  });
  const freezeDates = new Map<number, Set<string>>();
  for (const row of freezesResult.rows) {
    const userId = Number((row as any).user_id);
    const set = freezeDates.get(userId) ?? new Set<string>();
    set.add(String((row as any).date));
    freezeDates.set(userId, set);
  }

  const checkinDates = new Map<number, Set<string>>();
  const exerciseDates = new Map<number, Set<string>>();

  for (const row of streakRows) {
    const userId = Number(row.user_id);
    const checkins = checkinDates.get(userId) ?? new Set<string>();
    checkins.add(row.date);
    checkinDates.set(userId, checkins);

    if ((row.exercise_minutes ?? 0) > 0) {
      const exercises = exerciseDates.get(userId) ?? new Set<string>();
      exercises.add(row.date);
      exerciseDates.set(userId, exercises);
    }
  }

  // Apply streak freezes as check-in days.
  for (const [userId, dates] of freezeDates) {
    const set = checkinDates.get(userId) ?? new Set<string>();
    for (const d of dates) set.add(d);
    checkinDates.set(userId, set);
  }

  const usersResult = await db.execute("SELECT id, name, nickname, nickname_only FROM users ORDER BY name COLLATE NOCASE");
  const users = usersResult.rows as unknown as UserRow[];

  const squadRowsResult = await db.execute({
    sql: `SELECT sm.user_id, s.id AS squad_id, s.name AS squad_name, s.code AS squad_code
           FROM squad_members sm
           JOIN squads s ON s.id = sm.squad_id`,
  });
  const squadByUser = new Map<
    number,
    { id: number; name: string; code: string }
  >();
  for (const row of squadRowsResult.rows) {
    const r = row as any;
    squadByUser.set(Number(r.user_id), {
      id: Number(r.squad_id),
      name: String(r.squad_name),
      code: String(r.squad_code),
    });
  }

  const weekAllResult = await db.execute({
    sql: `SELECT user_id FROM daily_checkins WHERE date >= ? AND date <= ?`,
    args: [weekStart, weekEnd],
  });
  const weeklyCheckinsByUser = new Map<number, number>();
  for (const row of weekAllResult.rows) {
    const uid = Number((row as any).user_id);
    weeklyCheckinsByUser.set(uid, (weeklyCheckinsByUser.get(uid) ?? 0) + 1);
  }

  const weekStepsResult = await db.execute({
    sql: `SELECT user_id, COALESCE(SUM(steps), 0) AS total_steps FROM daily_checkins WHERE date >= ? AND date <= ? GROUP BY user_id`,
    args: [weekStart, weekEnd],
  });
  const weeklyStepsByUser = new Map<number, number>();
  for (const row of weekStepsResult.rows) {
    weeklyStepsByUser.set(Number((row as any).user_id), Number((row as any).total_steps));
  }

  const todayResultAll = await db.execute({
    sql: `SELECT user_id, steps, exercise_minutes
           FROM daily_checkins
           WHERE date = ?`,
    args: [date],
  });

  const todayRows = todayResultAll.rows as unknown as TodayRow[];
  const todayByUser = new Map(todayRows.map((row) => [Number(row.user_id), row]));

  const members: Member[] = [];
  for (const member of users) {
    const memberId = Number(member.id);
    const todayEntry = todayByUser.get(memberId);
    const memberGoals = await getEffectiveGoals(memberId, weekStart);
    members.push({
      id: memberId,
      name: String(member.name),
      nickname: member.nickname ? String(member.nickname) : null,
      nicknameOnly: Number(member.nickname_only) === 1,
      isMe: memberId === user.id,
      checkedInToday: Boolean(todayEntry),
      stepsGoalMetToday:
        todayEntry?.steps !== null &&
        todayEntry?.steps !== undefined &&
        todayEntry.steps >= memberGoals.stepGoal,
      exercisedToday: (todayEntry?.exercise_minutes ?? 0) > 0,
      checkinStreak: streakLength(checkinDates.get(memberId) ?? new Set(), date),
      exerciseStreak: streakLength(exerciseDates.get(memberId) ?? new Set(), date),
      weeklyCheckins: weeklyCheckinsByUser.get(memberId) ?? 0,
      weeklySteps: weeklyStepsByUser.get(memberId) ?? 0,
      squadId: squadByUser.get(memberId)?.id ?? null,
      squadName: squadByUser.get(memberId)?.name ?? null,
    });
  }

  members.sort((a, b) => {
    if (a.checkedInToday !== b.checkedInToday) return a.checkedInToday ? -1 : 1;
    if (a.checkinStreak !== b.checkinStreak) return b.checkinStreak - a.checkinStreak;
    if (a.exerciseStreak !== b.exerciseStreak) return b.exerciseStreak - a.exerciseStreak;
    return a.name.localeCompare(b.name);
  });

  const mySquad = squadByUser.get(user.id);
  const squad = mySquad
    ? {
        id: mySquad.id,
        name: mySquad.name,
        code: mySquad.code,
        memberCount: members.filter((m) => m.squadId === mySquad.id).length,
      }
    : null;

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
    squad,
    streakFreezesUsed: freezesUsed,
    streakFreezesAllowed: 1,
  };
}