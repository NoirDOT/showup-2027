export type SessionUser = {
  id: number;
  name: string;
  nickname: string | null;
  nicknameOnly: boolean;
};

export type DailyEntry = {
  date: string;
  calories: number | null;
  steps: number | null;
  exerciseMinutes: number | null;
  updatedAt: string;
};

export type Goals = {
  weekStart: string;
  calorieGoal: number;
  calorieDaysGoal: number;
  stepGoal: number;
  stepDaysGoal: number;
  exerciseDaysGoal: number;
  restDaysGoal: number;
};

export type WeightEntry = {
  weightKg: number;
  date: string;
};

export type Progress = {
  checkinDays: number;
  calorieDaysMet: number;
  stepDaysMet: number;
  exerciseDaysMet: number;
  goalsMet: number;
  weighedIn: boolean;
};

export type WeekDay = {
  date: string;
  weekday: string;
  day: number;
  isToday: boolean;
  isFuture: boolean;
  checkedIn: boolean;
  exercised: boolean;
  caloriesMet: boolean;
  stepsMet: boolean;
};

export type Member = {
  id: number;
  name: string;
  nickname: string | null;
  nicknameOnly: boolean;
  isMe: boolean;
  checkedInToday: boolean;
  stepsGoalMetToday: boolean;
  exercisedToday: boolean;
  checkinStreak: number;
  exerciseStreak: number;
  weeklyCheckins: number;
  weeklySteps: number;
  squadId: number | null;
  squadName: string | null;
};

export type SquadInfo = {
  id: number;
  name: string;
  code: string;
  memberCount: number;
};

export type Dashboard = {
  user: SessionUser;
  date: string;
  weekStart: string;
  today: DailyEntry | null;
  goals: Goals;
  weight: WeightEntry | null;
  progress: Progress;
  checkinStreak: number;
  exerciseStreak: number;
  days: WeekDay[];
  members: Member[];
  memberCount: number;
  squad: SquadInfo | null;
  streakFreezesUsed: number;
  streakFreezesAllowed: number;
};
