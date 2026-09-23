import { randomUUID } from "node:crypto";
import { database } from "../../database";
import { createDb, type Params } from "./db";

const db = createDb(database);

/** The parts of the event Amplify sends this function that the handler uses. */
type ApiEvent = {
  fieldName: string;
  arguments: Record<string, any>;
  identity: { sub?: string } | null;
};

type Row = Record<string, any>;

const CATEGORIES = ["chest", "back", "legs", "shoulders", "arms", "core", "full_body", "cardio"];
const EXERCISE_TYPES = ["strength", "cardio"];
const UNIT_PREFERENCES = ["imperial", "metric"];

// The Data API returns DECIMAL columns as strings and BOOLEAN columns as 0/1,
// so these helpers turn them back into normal JavaScript values.
const num = (value: unknown) => (value === null || value === undefined ? null : Number(value));
const bool = (value: unknown) => value === true || value === 1 || value === "1";

function requireOneOf(value: string, allowed: string[], field: string) {
  if (!allowed.includes(value)) {
    throw new Error(`${field} must be one of: ${allowed.join(", ")}`);
  }
}

const toProfile = (row: Row) => ({
  displayName: row.displayName,
  heightCm: num(row.heightCm),
  unitPreference: row.unitPreference,
});

const toWeightEntry = (row: Row) => ({
  id: row.id,
  entryDate: row.entryDate,
  weightKg: num(row.weightKg),
  notes: row.notes,
});

const toGoal = (row: Row) => ({
  id: row.id,
  startWeightKg: num(row.startWeightKg),
  targetWeightKg: num(row.targetWeightKg),
  startDate: row.startDate,
  targetDate: row.targetDate,
  isActive: bool(row.isActive),
});

const toExercise = (row: Row) => ({
  id: row.id,
  name: row.name,
  category: row.category,
  exerciseType: row.exerciseType,
  isCustom: row.owner !== null && row.owner !== undefined,
});

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

async function getProfile(owner: string) {
  const [row] = await db.query(
    "SELECT displayName, heightCm, unitPreference FROM profiles WHERE owner = :owner",
    { owner }
  );
  return row ? toProfile(row) : null;
}

async function saveProfile(owner: string, args: Row) {
  if (args.unitPreference) requireOneOf(args.unitPreference, UNIT_PREFERENCES, "unitPreference");
  await db.execute(
    `INSERT INTO profiles (owner, displayName, heightCm, unitPreference)
     VALUES (:owner, :displayName, :heightCm, COALESCE(:unitPreference, 'imperial'))
     ON DUPLICATE KEY UPDATE
       displayName = VALUES(displayName),
       heightCm = VALUES(heightCm),
       unitPreference = VALUES(unitPreference)`,
    {
      owner,
      displayName: args.displayName,
      heightCm: args.heightCm,
      unitPreference: args.unitPreference,
    }
  );
  return getProfile(owner);
}

// ---------------------------------------------------------------------------
// Weight entries
// ---------------------------------------------------------------------------

async function listWeightEntries(owner: string, args: Row) {
  const rows = await db.query(
    `SELECT id, entryDate, weightKg, notes FROM weight_entries
     WHERE owner = :owner
       AND (:fromDate IS NULL OR entryDate >= :fromDate)
       AND (:toDate IS NULL OR entryDate <= :toDate)
     ORDER BY entryDate ASC, createdAt ASC`,
    { owner, fromDate: args.fromDate, toDate: args.toDate }
  );
  return rows.map(toWeightEntry);
}

async function getWeightEntry(owner: string, id: string) {
  const [row] = await db.query(
    "SELECT id, entryDate, weightKg, notes FROM weight_entries WHERE id = :id AND owner = :owner",
    { id, owner }
  );
  if (!row) throw new Error("Weight entry not found");
  return toWeightEntry(row);
}

async function createWeightEntry(owner: string, args: Row) {
  const id = randomUUID();
  await db.execute(
    `INSERT INTO weight_entries (id, owner, entryDate, weightKg, notes)
     VALUES (:id, :owner, :entryDate, :weightKg, :notes)`,
    { id, owner, entryDate: args.entryDate, weightKg: args.weightKg, notes: args.notes }
  );
  return getWeightEntry(owner, id);
}

/** Replaces the entry's date, weight, and notes (leaving notes out clears them). */
async function updateWeightEntry(owner: string, args: Row) {
  await db.execute(
    `UPDATE weight_entries SET entryDate = :entryDate, weightKg = :weightKg, notes = :notes
     WHERE id = :id AND owner = :owner`,
    { id: args.id, owner, entryDate: args.entryDate, weightKg: args.weightKg, notes: args.notes }
  );
  // MySQL reports 0 changed rows when the values didn't change, so check by reading it back.
  return getWeightEntry(owner, args.id);
}

async function deleteWeightEntry(owner: string, args: Row) {
  const deleted = await db.execute(
    "DELETE FROM weight_entries WHERE id = :id AND owner = :owner",
    { id: args.id, owner }
  );
  if (deleted === 0) throw new Error("Weight entry not found");
  return { id: args.id, deleted: true };
}

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------

async function getActiveGoal(owner: string) {
  const [row] = await db.query(
    `SELECT id, startWeightKg, targetWeightKg, startDate, targetDate, isActive FROM goals
     WHERE owner = :owner AND isActive = TRUE
     ORDER BY createdAt DESC LIMIT 1`,
    { owner }
  );
  return row ? toGoal(row) : null;
}

/** Sets a new goal. The previous goal is kept for history but marked inactive. */
async function setGoal(owner: string, args: Row) {
  const id = randomUUID();
  await db.transaction(async (tx) => {
    await db.execute("UPDATE goals SET isActive = FALSE WHERE owner = :owner", { owner }, tx);
    await db.execute(
      `INSERT INTO goals (id, owner, startWeightKg, targetWeightKg, startDate, targetDate)
       VALUES (:id, :owner, :startWeightKg, :targetWeightKg, COALESCE(:startDate, CURDATE()), :targetDate)`,
      {
        id,
        owner,
        startWeightKg: args.startWeightKg,
        targetWeightKg: args.targetWeightKg,
        startDate: args.startDate,
        targetDate: args.targetDate,
      },
      tx
    );
  });
  return getActiveGoal(owner);
}

// ---------------------------------------------------------------------------
// Exercises
// ---------------------------------------------------------------------------

/** Returns the preset exercises plus the user's own custom exercises. */
async function listExercises(owner: string) {
  const rows = await db.query(
    `SELECT id, name, category, exerciseType, owner FROM exercises
     WHERE owner IS NULL OR owner = :owner
     ORDER BY category, name`,
    { owner }
  );
  return rows.map(toExercise);
}

async function createExercise(owner: string, args: Row) {
  requireOneOf(args.category, CATEGORIES, "category");
  requireOneOf(args.exerciseType, EXERCISE_TYPES, "exerciseType");
  const id = randomUUID();
  await db.execute(
    `INSERT INTO exercises (id, name, category, exerciseType, owner)
     VALUES (:id, :name, :category, :exerciseType, :owner)`,
    { id, name: args.name.trim(), category: args.category, exerciseType: args.exerciseType, owner }
  );
  return { id, name: args.name.trim(), category: args.category, exerciseType: args.exerciseType, isCustom: true };
}

// ---------------------------------------------------------------------------
// Workouts
// ---------------------------------------------------------------------------

type WorkoutExerciseInput = {
  exerciseId: string;
  sets?: number;
  reps?: number;
  weightKg?: number;
  durationMinutes?: number;
  distanceKm?: number;
};

async function listWorkouts(owner: string, args: Row) {
  const range = { owner, fromDate: args.fromDate, toDate: args.toDate };
  const rangeFilter = `owner = :owner
    AND (:fromDate IS NULL OR workoutDate >= :fromDate)
    AND (:toDate IS NULL OR workoutDate <= :toDate)`;

  const workouts = await db.query(
    `SELECT id, workoutDate, notes FROM workouts WHERE ${rangeFilter}
     ORDER BY workoutDate DESC, createdAt DESC`,
    range
  );
  const exerciseRows = await db.query(
    `SELECT we.id, we.workoutId, we.exerciseId, e.name AS exerciseName, e.category, e.exerciseType,
            we.sets, we.reps, we.weightKg, we.durationMinutes, we.distanceKm
     FROM workout_exercises we
     JOIN exercises e ON e.id = we.exerciseId
     WHERE we.workoutId IN (SELECT id FROM workouts WHERE ${rangeFilter})
     ORDER BY we.sortOrder`,
    range
  );

  return workouts.map((workout) => ({
    id: workout.id,
    workoutDate: workout.workoutDate,
    notes: workout.notes,
    exercises: exerciseRows
      .filter((row) => row.workoutId === workout.id)
      .map((row) => ({
        id: row.id,
        exerciseId: row.exerciseId,
        exerciseName: row.exerciseName,
        category: row.category,
        exerciseType: row.exerciseType,
        sets: num(row.sets),
        reps: num(row.reps),
        weightKg: num(row.weightKg),
        durationMinutes: num(row.durationMinutes),
        distanceKm: num(row.distanceKm),
      })),
  }));
}

async function createWorkout(owner: string, args: Row) {
  // AWSJSON arguments can arrive as a JSON string or as an already parsed value.
  const exercises: WorkoutExerciseInput[] =
    typeof args.exercises === "string" ? JSON.parse(args.exercises) : args.exercises ?? [];
  if (!Array.isArray(exercises) || exercises.length === 0) {
    throw new Error("A workout needs at least one exercise");
  }

  // Make sure every exercise is a preset or one of this user's custom exercises.
  const idParams: Params = { owner };
  exercises.forEach((exercise, i) => (idParams[`e${i}`] = exercise.exerciseId));
  const placeholders = exercises.map((_, i) => `:e${i}`).join(", ");
  const allowed = await db.query<{ id: string }>(
    `SELECT id FROM exercises WHERE id IN (${placeholders}) AND (owner IS NULL OR owner = :owner)`,
    idParams
  );
  const allowedIds = new Set(allowed.map((row) => row.id));
  const unknown = exercises.find((exercise) => !allowedIds.has(exercise.exerciseId));
  if (unknown) throw new Error(`Unknown exercise: ${unknown.exerciseId}`);

  const workoutId = randomUUID();
  await db.transaction(async (tx) => {
    await db.execute(
      "INSERT INTO workouts (id, owner, workoutDate, notes) VALUES (:id, :owner, :workoutDate, :notes)",
      { id: workoutId, owner, workoutDate: args.workoutDate, notes: args.notes },
      tx
    );
    for (const [sortOrder, exercise] of exercises.entries()) {
      await db.execute(
        `INSERT INTO workout_exercises
           (id, workoutId, exerciseId, sortOrder, sets, reps, weightKg, durationMinutes, distanceKm)
         VALUES (:id, :workoutId, :exerciseId, :sortOrder, :sets, :reps, :weightKg, :durationMinutes, :distanceKm)`,
        {
          id: randomUUID(),
          workoutId,
          exerciseId: exercise.exerciseId,
          sortOrder,
          sets: exercise.sets,
          reps: exercise.reps,
          weightKg: exercise.weightKg,
          durationMinutes: exercise.durationMinutes,
          distanceKm: exercise.distanceKm,
        },
        tx
      );
    }
  });

  const [workout] = (await listWorkouts(owner, { fromDate: args.workoutDate, toDate: args.workoutDate }))
    .filter((w) => w.id === workoutId);
  return workout;
}

async function deleteWorkout(owner: string, args: Row) {
  // workout_exercises rows are removed automatically by ON DELETE CASCADE.
  const deleted = await db.execute("DELETE FROM workouts WHERE id = :id AND owner = :owner", {
    id: args.id,
    owner,
  });
  if (deleted === 0) throw new Error("Workout not found");
  return { id: args.id, deleted: true };
}

// ---------------------------------------------------------------------------
// Streak calendar
// ---------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;
const toDayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_MS;
const fromDayNumber = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);

/**
 * Returns how many things were logged on each day (weight entries plus
 * workouts), along with the current and longest streak of consecutive days.
 * `today` comes from the browser so the streak uses the user's local date.
 */
async function getActivitySummary(owner: string, args: Row) {
  const today = toDayNumber(args.today ?? new Date().toISOString().slice(0, 10));
  const fromDate = fromDayNumber(today - ((args.days ?? 365) - 1));

  const rows = await db.query(
    `SELECT activityDate, COUNT(*) AS count FROM (
       SELECT entryDate AS activityDate FROM weight_entries WHERE owner = :owner AND entryDate >= :fromDate
       UNION ALL
       SELECT workoutDate FROM workouts WHERE owner = :owner AND workoutDate >= :fromDate
     ) activity
     GROUP BY activityDate
     ORDER BY activityDate`,
    { owner, fromDate }
  );
  const days = rows.map((row) => ({ date: row.activityDate as string, count: Number(row.count) }));
  const active = new Set(days.map((day) => toDayNumber(day.date)));

  let longestStreak = 0;
  let run = 0;
  let previous: number | null = null;
  for (const day of [...active].sort((a, b) => a - b)) {
    run = previous !== null && day === previous + 1 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    previous = day;
  }

  // The current streak still counts if the user hasn't logged yet today.
  let cursor = active.has(today) ? today : today - 1;
  let currentStreak = 0;
  while (active.has(cursor)) {
    currentStreak++;
    cursor--;
  }

  return { days, currentStreak, longestStreak };
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

const operations: Record<string, (owner: string, args: Row) => Promise<unknown>> = {
  getProfile,
  saveProfile,
  listWeightEntries,
  createWeightEntry,
  updateWeightEntry,
  deleteWeightEntry,
  getActiveGoal,
  setGoal,
  listExercises,
  createExercise,
  listWorkouts,
  createWorkout,
  deleteWorkout,
  getActivitySummary,
};

export const handler = async (event: ApiEvent) => {
  const owner = event.identity?.sub;
  if (!owner) throw new Error("Not signed in");

  const operation = operations[event.fieldName];
  if (!operation) throw new Error(`Unknown operation: ${event.fieldName}`);

  return operation(owner, event.arguments);
};
