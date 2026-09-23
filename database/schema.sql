-- BMI & Fitness Goal Tracker schema (Aurora MySQL 8.0)
--
-- Every table that holds user data has an `owner` column. It stores the
-- user's Cognito ID (the `sub` claim), and the API only ever reads or writes
-- rows where owner matches the signed in user.
--
-- Measurements are stored in metric (kg, cm, km) so BMI and chart math always
-- use the same units. The frontend converts to pounds, inches, or miles for
-- display based on profiles.unitPreference.

CREATE TABLE IF NOT EXISTS profiles (
  owner          VARCHAR(64)  NOT NULL PRIMARY KEY,
  displayName    VARCHAR(100),
  heightCm       DECIMAL(5,1),
  unitPreference ENUM('imperial', 'metric') NOT NULL DEFAULT 'imperial',
  createdAt      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS weight_entries (
  id        CHAR(36)     NOT NULL PRIMARY KEY DEFAULT (UUID()),
  owner     VARCHAR(64)  NOT NULL,
  entryDate DATE         NOT NULL,
  weightKg  DECIMAL(6,2) NOT NULL,
  notes     TEXT,
  createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_weight_owner_date (owner, entryDate)
);

CREATE TABLE IF NOT EXISTS goals (
  id             CHAR(36)     NOT NULL PRIMARY KEY DEFAULT (UUID()),
  owner          VARCHAR(64)  NOT NULL,
  startWeightKg  DECIMAL(6,2),
  targetWeightKg DECIMAL(6,2) NOT NULL,
  startDate      DATE         NOT NULL,
  targetDate     DATE,
  isActive       BOOLEAN      NOT NULL DEFAULT TRUE,
  createdAt      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_goals_owner_active (owner, isActive)
);

-- Rows with owner = NULL are the preset exercises everyone can pick from.
-- Rows with an owner are custom exercises added by that user.
CREATE TABLE IF NOT EXISTS exercises (
  id           VARCHAR(64)  NOT NULL PRIMARY KEY DEFAULT (UUID()),
  name         VARCHAR(100) NOT NULL,
  category     ENUM('chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'full_body', 'cardio') NOT NULL,
  exerciseType ENUM('strength', 'cardio') NOT NULL,
  owner        VARCHAR(64),
  createdAt    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_exercises_owner (owner)
);

CREATE TABLE IF NOT EXISTS workouts (
  id          CHAR(36)    NOT NULL PRIMARY KEY DEFAULT (UUID()),
  owner       VARCHAR(64) NOT NULL,
  workoutDate DATE        NOT NULL,
  notes       TEXT,
  createdAt   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_workouts_owner_date (owner, workoutDate)
);

-- One row per exercise done in a workout. Strength exercises fill in
-- sets/reps/weightKg, cardio exercises fill in durationMinutes/distanceKm.
CREATE TABLE IF NOT EXISTS workout_exercises (
  id              CHAR(36)    NOT NULL PRIMARY KEY DEFAULT (UUID()),
  workoutId       CHAR(36)    NOT NULL,
  exerciseId      VARCHAR(64) NOT NULL,
  sortOrder       INT         NOT NULL DEFAULT 0,
  sets            INT,
  reps            INT,
  weightKg        DECIMAL(6,2),
  durationMinutes DECIMAL(6,2),
  distanceKm      DECIMAL(7,2),
  CONSTRAINT fk_we_workout  FOREIGN KEY (workoutId)  REFERENCES workouts (id)  ON DELETE CASCADE,
  CONSTRAINT fk_we_exercise FOREIGN KEY (exerciseId) REFERENCES exercises (id)
);
