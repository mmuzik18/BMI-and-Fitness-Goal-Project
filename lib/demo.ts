// Local preview mode with fake data, so we can work on the pages without
// signing in to Cognito or waking up the Aurora database.
//
// Only turns on when BOTH are true:
//   - running `next dev` (NODE_ENV is "development")
//   - NEXT_PUBLIC_DEMO is set: "1" for a full account of sample data
//     (`npm run dev:demo`), or "empty" for a brand-new account with nothing
//     logged yet (`npm run dev:demo-empty`)
// A production build (`npm run build`, Amplify Hosting) never uses it, and
// lib/client.ts is written so this file isn't even included in that build.
//
// The data lives in memory, so adding or deleting things works until you
// refresh the page.

import { dateKey } from "./units";

const LB = 0.45359237;
const EMPTY = process.env.NEXT_PUBLIC_DEMO === "empty";

function dateOffset(daysAgo: number) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return dateKey(d);
}

let nextId = 1000;
const newId = () => "demo-" + nextId++;

const exercises = [
  ["bench", "Bench Press", "chest"],
  ["incline", "Incline Dumbbell Press", "chest"],
  ["deadlift", "Deadlift", "back"],
  ["pullup", "Pull-Up", "back"],
  ["row", "Barbell Row", "back"],
  ["squat", "Squat", "legs"],
  ["rdl", "Romanian Deadlift", "legs"],
  ["ohp", "Overhead Press", "shoulders"],
  ["lateral", "Lateral Raise", "shoulders"],
  ["curl", "Bicep Curl", "arms"],
  ["pushdown", "Tricep Pushdown", "arms"],
  ["plank", "Plank", "core"],
  ["clean", "Power Clean", "full_body"],
  ["running", "Running", "cardio"],
  ["cycling", "Cycling", "cardio"],
  ["swimming", "Swimming", "cardio"],
].map(([id, name, category]) => ({
  id,
  name,
  category,
  exerciseType: category === "cardio" ? "cardio" : "strength",
  isCustom: false,
}));

const findEx = (id: string) => exercises.find((e) => e.id === id)!;

let profile: { displayName: string; heightCm: number | null; unitPreference: string } | null = EMPTY
  ? null
  : { displayName: "Matthew", heightCm: 182.9, unitPreference: "imperial" };

// about 90 days of weigh-ins going from ~189 lbs down to ~182 lbs, with gaps
let weights: { id: string; entryDate: string; weightKg: number; notes: string | null }[] = [];
for (let ago = 88; ago >= 0; ago--) {
  if (ago % 7 === 3 || ago % 5 === 2 || ago % 11 === 5) continue; // skipped days
  // slow downward trend + water-weight wobble + day-to-day noise (repeatable)
  const noise = (Math.sin(ago * 78.233) * 43758.5453) % 1;
  const lbs = 182.4 + ago * 0.075 + Math.sin(ago / 6) * 0.7 + noise * 0.8;
  const notes = ago === 0 ? "After morning run" : ago === 30 ? "Thanksgiving week" : ago === 61 ? "Started cutting" : null;
  weights.push({ id: newId(), entryDate: dateOffset(ago), weightKg: (ago === 0 ? 182.4 : lbs) * LB, notes });
}

type Line = { ex: string; sets?: number; reps?: number; lbs?: number; min?: number; miles?: number };
const plans: { name: string; lines: Line[] }[] = [
  { name: "Push", lines: [{ ex: "bench", sets: 4, reps: 8, lbs: 175 }, { ex: "ohp", sets: 3, reps: 8, lbs: 95 }, { ex: "pushdown", sets: 3, reps: 12, lbs: 50 }] },
  { name: "Pull", lines: [{ ex: "deadlift", sets: 3, reps: 5, lbs: 255 }, { ex: "pullup", sets: 3, reps: 8 }, { ex: "curl", sets: 3, reps: 10, lbs: 30 }] },
  { name: "Legs", lines: [{ ex: "squat", sets: 4, reps: 6, lbs: 215 }, { ex: "rdl", sets: 3, reps: 10, lbs: 155 }, { ex: "plank", sets: 3, reps: 1 }] },
  { name: "Run", lines: [{ ex: "running", min: 31, miles: 3.1 }] },
  { name: "Swim", lines: [{ ex: "swimming", min: 40, miles: 1.0 }, { ex: "lateral", sets: 3, reps: 15, lbs: 15 }] },
];

let workouts = [
  0, 1, 3, 4, 6, 8, 9, 11, 13, 15, 16, 18, 22, 24, 25, 29, 33, 36, 40, 44, 51, 58, 66, 74,
].map((ago, i) => {
  const plan = plans[i % plans.length];
  return {
    id: newId(),
    workoutDate: dateOffset(ago),
    notes: ago === 1 ? "New bench PR" : ago === 9 ? "Campus rec, lane 4" : null,
    exercises: plan.lines.map((l) => {
      const ex = findEx(l.ex);
      return {
        id: newId(),
        exerciseId: ex.id,
        exerciseName: ex.name,
        category: ex.category,
        exerciseType: ex.exerciseType,
        sets: l.sets ?? null,
        reps: l.reps ?? null,
        weightKg: l.lbs ? l.lbs * LB : null,
        durationMinutes: l.min ?? null,
        distanceKm: l.miles ? l.miles * 1.609344 : null,
      };
    }),
  };
});

let goal: any = EMPTY ? null : {
  id: newId(),
  startWeightKg: 189.0 * LB,
  targetWeightKg: 175 * LB,
  startDate: dateOffset(75),
  targetDate: dateOffset(-60),
  isActive: true,
};

if (EMPTY) {
  weights = [];
  workouts = [];
}

// same rules as the real backend: one point per weight entry or workout per day
function activity(today: string, days: number) {
  const counts = new Map<string, number>();
  const add = (d: string) => counts.set(d, (counts.get(d) ?? 0) + 1);
  weights.forEach((w) => add(w.entryDate));
  workouts.forEach((w) => add(w.workoutDate));

  const from = new Date(today + "T00:00:00");
  from.setDate(from.getDate() - days + 1);
  const fromStr = dateKey(from);
  const list = Array.from(counts.entries())
    .filter(([d]) => d >= fromStr && d <= today)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, count]) => ({ date, count }));

  const active = new Set(list.map((d) => d.date));
  const step = (d: Date) => d.setDate(d.getDate() - 1);
  const cursor = new Date(today + "T00:00:00");
  if (!active.has(today)) step(cursor);
  let current = 0;
  while (active.has(dateKey(cursor))) {
    current++;
    step(cursor);
  }

  let longest = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const d of list) {
    const day = new Date(d.date + "T00:00:00");
    run = prev && (day.getTime() - prev.getTime()) / 86400000 === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = day;
  }
  return { days: list, currentStreak: current, longestStreak: longest };
}

const ok = <T,>(data: T) => new Promise<{ data: T; errors?: undefined }>((r) => setTimeout(() => r({ data }), 250));
const byDate = (a: { entryDate: string }, b: { entryDate: string }) => (a.entryDate < b.entryDate ? -1 : 1);

export const demoClient = {
  queries: {
    getProfile: () => ok(profile ? { ...profile } : null),
    listWeightEntries: (_?: unknown) => ok([...weights].sort(byDate)),
    getActiveGoal: () => ok(goal),
    listExercises: () => ok([...exercises]),
    listWorkouts: (_?: unknown) => ok([...workouts].sort((a, b) => (a.workoutDate < b.workoutDate ? 1 : -1))),
    getActivitySummary: (args: { today: string; days: number }) => ok(activity(args.today, args.days ?? 365)),
  },
  mutations: {
    saveProfile: (p: { displayName?: string; heightCm?: number | null; unitPreference?: string }) => {
      profile = { displayName: "", heightCm: null, unitPreference: "imperial", ...profile, ...p } as typeof profile;
      return ok(profile);
    },
    createWeightEntry: (e: { entryDate: string; weightKg: number; notes?: string }) => {
      const entry = { id: newId(), notes: null, ...e };
      weights.push(entry);
      return ok(entry);
    },
    updateWeightEntry: (e: { id: string; entryDate: string; weightKg: number; notes?: string }) => {
      weights = weights.map((w) => (w.id === e.id ? { ...w, ...e } : w));
      return ok(e);
    },
    deleteWeightEntry: ({ id }: { id: string }) => {
      weights = weights.filter((w) => w.id !== id);
      return ok({ id, deleted: true });
    },
    setGoal: (g: any) => {
      goal = { id: newId(), isActive: true, startDate: dateOffset(0), ...g };
      return ok(goal);
    },
    createExercise: (e: { name: string; category: string; exerciseType: string }) => {
      const ex = { id: newId(), isCustom: true, ...e };
      exercises.push(ex);
      return ok(ex);
    },
    createWorkout: (w: { workoutDate: string; notes?: string; exercises: string }) => {
      const lines = JSON.parse(w.exercises) as any[];
      const workout = {
        id: newId(),
        workoutDate: w.workoutDate,
        notes: w.notes || null,
        exercises: lines.map((l) => {
          const ex = findEx(l.exerciseId);
          return {
            id: newId(),
            exerciseId: ex.id,
            exerciseName: ex.name,
            category: ex.category,
            exerciseType: ex.exerciseType,
            sets: l.sets ?? null,
            reps: l.reps ?? null,
            weightKg: l.weightKg ?? null,
            durationMinutes: l.durationMinutes ?? null,
            distanceKm: l.distanceKm ?? null,
          };
        }),
      };
      workouts.push(workout);
      return ok(workout);
    },
    deleteWorkout: ({ id }: { id: string }) => {
      workouts = workouts.filter((w) => w.id !== id);
      return ok({ id, deleted: true });
    },
  },
};
