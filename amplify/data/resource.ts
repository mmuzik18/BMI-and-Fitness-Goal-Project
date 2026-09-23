import { type ClientSchema, a, defineData } from "@aws-amplify/backend";
import { fitnessApi } from "../functions/fitness-api/resource";

/*
 * The app's API. The data lives in Aurora MySQL (see database/schema.sql), so
 * instead of Amplify models every operation is a custom query or mutation
 * handled by the fitness-api function.
 *
 * Every operation requires a signed in user, and the function only reads or
 * writes that user's own rows.
 *
 * Units are metric (kg, cm, km). Dates are "YYYY-MM-DD" strings.
 */

const handler = a.handler.function(fitnessApi);

const schema = a.schema({
  Profile: a.customType({
    displayName: a.string(),
    heightCm: a.float(),
    unitPreference: a.string(),
  }),

  WeightEntry: a.customType({
    id: a.id().required(),
    entryDate: a.date().required(),
    weightKg: a.float().required(),
    notes: a.string(),
  }),

  Goal: a.customType({
    id: a.id().required(),
    startWeightKg: a.float(),
    targetWeightKg: a.float().required(),
    startDate: a.date().required(),
    targetDate: a.date(),
    isActive: a.boolean().required(),
  }),

  Exercise: a.customType({
    id: a.id().required(),
    name: a.string().required(),
    category: a.string().required(),
    exerciseType: a.string().required(),
    isCustom: a.boolean().required(),
  }),

  WorkoutExercise: a.customType({
    id: a.id().required(),
    exerciseId: a.id().required(),
    exerciseName: a.string().required(),
    category: a.string().required(),
    exerciseType: a.string().required(),
    sets: a.integer(),
    reps: a.integer(),
    weightKg: a.float(),
    durationMinutes: a.float(),
    distanceKm: a.float(),
  }),

  Workout: a.customType({
    id: a.id().required(),
    workoutDate: a.date().required(),
    notes: a.string(),
    exercises: a.ref("WorkoutExercise").required().array().required(),
  }),

  ActivityDay: a.customType({
    date: a.date().required(),
    count: a.integer().required(),
  }),

  ActivitySummary: a.customType({
    days: a.ref("ActivityDay").required().array().required(),
    currentStreak: a.integer().required(),
    longestStreak: a.integer().required(),
  }),

  DeleteResult: a.customType({
    id: a.id().required(),
    deleted: a.boolean().required(),
  }),

  // Profile ------------------------------------------------------------------

  getProfile: a
    .query()
    .returns(a.ref("Profile"))
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  saveProfile: a
    .mutation()
    .arguments({
      displayName: a.string(),
      heightCm: a.float(),
      unitPreference: a.string(), // "imperial" or "metric"
    })
    .returns(a.ref("Profile"))
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  // Weight entries -----------------------------------------------------------

  listWeightEntries: a
    .query()
    .arguments({ fromDate: a.date(), toDate: a.date() })
    .returns(a.ref("WeightEntry").required().array().required())
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  createWeightEntry: a
    .mutation()
    .arguments({ entryDate: a.date().required(), weightKg: a.float().required(), notes: a.string() })
    .returns(a.ref("WeightEntry"))
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  updateWeightEntry: a
    .mutation()
    .arguments({
      id: a.id().required(),
      entryDate: a.date().required(),
      weightKg: a.float().required(),
      notes: a.string(),
    })
    .returns(a.ref("WeightEntry"))
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  deleteWeightEntry: a
    .mutation()
    .arguments({ id: a.id().required() })
    .returns(a.ref("DeleteResult"))
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  // Goals --------------------------------------------------------------------

  getActiveGoal: a
    .query()
    .returns(a.ref("Goal"))
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  setGoal: a
    .mutation()
    .arguments({
      targetWeightKg: a.float().required(),
      targetDate: a.date(),
      startWeightKg: a.float(),
      startDate: a.date(), // defaults to today
    })
    .returns(a.ref("Goal"))
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  // Exercises ----------------------------------------------------------------

  listExercises: a
    .query()
    .returns(a.ref("Exercise").required().array().required())
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  createExercise: a
    .mutation()
    .arguments({
      name: a.string().required(),
      category: a.string().required(), // chest, back, legs, shoulders, arms, core, full_body, cardio
      exerciseType: a.string().required(), // strength or cardio
    })
    .returns(a.ref("Exercise"))
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  // Workouts -----------------------------------------------------------------

  listWorkouts: a
    .query()
    .arguments({ fromDate: a.date(), toDate: a.date() })
    .returns(a.ref("Workout").required().array().required())
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  createWorkout: a
    .mutation()
    .arguments({
      workoutDate: a.date().required(),
      notes: a.string(),
      // JSON array of { exerciseId, sets?, reps?, weightKg?, durationMinutes?, distanceKm? }
      exercises: a.json().required(),
    })
    .returns(a.ref("Workout"))
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  deleteWorkout: a
    .mutation()
    .arguments({ id: a.id().required() })
    .returns(a.ref("DeleteResult"))
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),

  // Streak calendar ----------------------------------------------------------

  getActivitySummary: a
    .query()
    .arguments({
      today: a.date(), // the user's local date
      days: a.integer(), // how far back to look, defaults to 365
    })
    .returns(a.ref("ActivitySummary"))
    .handler(handler)
    .authorization((allow) => [allow.authenticated()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
  },
});
