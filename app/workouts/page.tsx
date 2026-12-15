"use client";

import { useEffect, useState } from "react";
import { client, Exercise, Workout } from "@/lib/client";
import {
  showWeight,
  toKg,
  weightUnit,
  showDistance,
  toKm,
  distanceUnit,
  todayString,
  prettyDate,
} from "@/lib/units";
import { errorMessage } from "@/lib/errors";
import { CATEGORY_COLOR, categoryLabel, dateSpan, plural } from "@/lib/progress";
import Loading from "@/components/Loading";

// one row in the "log a workout" form
type ExerciseRow = {
  exerciseId: string;
  sets: string;
  reps: string;
  weight: string;
  minutes: string;
  distance: string;
};

const emptyRow: ExerciseRow = { exerciseId: "", sets: "", reps: "", weight: "", minutes: "", distance: "" };

// upper limits so a typo like 1000 sets doesn't get saved
const MAX_SETS = 100;
const MAX_REPS = 1000;
const MAX_MINUTES = 1440; // a whole day
const LIFT_MAX = { imperial: 1500, metric: 700 }; // lbs or kg
const DIST_MAX = { imperial: 600, metric: 1000 }; // mi or km

function isBlank(value: string) {
  return value.trim() === "";
}

// checks one number field. Returns an error message or "" when it's fine.
function checkNumber(value: string, label: string, max: number, wholeNumber: boolean) {
  if (isBlank(value)) return "";
  const n = Number(value);
  if (isNaN(n) || n <= 0) return label + " has to be more than 0.";
  if (wholeNumber && !Number.isInteger(n)) return label + " has to be a whole number.";
  if (n > max) return label + " can't be more than " + max + ".";
  return "";
}

const CATEGORIES = ["chest", "back", "legs", "shoulders", "arms", "core", "full_body", "cardio"];

export default function Workouts() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [unit, setUnit] = useState("imperial");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingCustom, setSavingCustom] = useState(false);
  const [showAll, setShowAll] = useState(false);

  // workout form
  const [date, setDate] = useState(todayString());
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<ExerciseRow[]>([{ ...emptyRow }]);

  // custom exercise form
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState("chest");

  async function loadWorkouts() {
    const { data, errors } = await client.queries.listWorkouts({});
    if (errors) setError(errorMessage(errors, "Could not load your workouts."));
    setWorkouts(data ?? []);
  }

  async function loadExercises() {
    const { data, errors } = await client.queries.listExercises();
    if (errors) setError(errorMessage(errors, "Could not load the exercise list."));
    setExercises(data ?? []);
  }

  useEffect(() => {
    async function loadAll() {
      try {
        const [profileRes] = await Promise.all([client.queries.getProfile(), loadExercises(), loadWorkouts()]);
        if (profileRes.data?.unitPreference) setUnit(profileRes.data.unitPreference);
      } catch (err) {
        console.log(err);
        setError(errorMessage(err, "Could not load your workouts."));
      }
      setLoading(false);
    }
    loadAll();
  }, []);

  // find the exercise object for a row so we know if it is strength or cardio
  function getExercise(id: string) {
    return exercises.find((ex) => ex.id === id);
  }

  function updateRow(index: number, field: keyof ExerciseRow, value: string) {
    const copy = [...rows];
    copy[index] = { ...copy[index], [field]: value };
    setRows(copy);
  }

  function addRow() {
    setRows([...rows, { ...emptyRow }]);
  }

  function removeRow(index: number) {
    setRows(rows.filter((_, i) => i !== index));
  }

  async function saveWorkout(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!date || date > todayString()) {
      setError("Pick a date that isn't in the future.");
      return;
    }

    // a row with numbers but no exercise picked is probably a mistake
    const strayRow = rows.findIndex(
      (r) => r.exerciseId === "" && [r.sets, r.reps, r.weight, r.minutes, r.distance].some((v) => !isBlank(v))
    );
    if (strayRow !== -1) {
      setError("Choose an exercise for row " + (strayRow + 1) + ", or remove that row.");
      return;
    }

    const filled = rows.filter((r) => r.exerciseId !== "");
    if (filled.length === 0) {
      setError("Pick at least one exercise before saving.");
      return;
    }

    const problem = checkRows(filled);
    if (problem) {
      setError(problem);
      return;
    }

    // turn the form rows into what the API expects (metric numbers)
    const exerciseData = filled.map((r) => {
      const ex = getExercise(r.exerciseId);
      if (ex?.exerciseType === "cardio") {
        return {
          exerciseId: r.exerciseId,
          durationMinutes: r.minutes ? Number(r.minutes) : undefined,
          distanceKm: r.distance ? toKm(Number(r.distance), unit) : undefined,
        };
      }
      return {
        exerciseId: r.exerciseId,
        sets: r.sets ? Number(r.sets) : undefined,
        reps: r.reps ? Number(r.reps) : undefined,
        weightKg: r.weight ? toKg(Number(r.weight), unit) : undefined,
      };
    });

    setSaving(true);
    try {
      const { errors } = await client.mutations.createWorkout({
        workoutDate: date,
        notes: notes.trim(),
        exercises: JSON.stringify(exerciseData),
      });
      if (errors) {
        setError(errorMessage(errors, "Could not save the workout."));
        return;
      }
    } catch (err) {
      console.log(err);
      setError(errorMessage(err, "Could not save the workout."));
      return;
    } finally {
      setSaving(false);
    }

    setMessage("Workout saved with " + plural(filled.length, "exercise") + ".");
    setNotes("");
    setRows([{ ...emptyRow }]);
    loadWorkouts();
  }

  // makes sure each picked exercise has its numbers filled in
  function checkRows(filled: ExerciseRow[]) {
    const liftMax = unit === "metric" ? LIFT_MAX.metric : LIFT_MAX.imperial;
    const distMax = unit === "metric" ? DIST_MAX.metric : DIST_MAX.imperial;

    for (const r of filled) {
      const ex = getExercise(r.exerciseId);
      const name = ex ? ex.name : "an exercise";
      let problem = "";
      if (ex?.exerciseType === "cardio") {
        if (isBlank(r.minutes) && isBlank(r.distance)) {
          return "Add minutes or distance for " + name + ".";
        }
        problem =
          checkNumber(r.minutes, "Minutes for " + name, MAX_MINUTES, false) ||
          checkNumber(r.distance, "Distance for " + name, distMax, false);
      } else {
        if (isBlank(r.sets) || isBlank(r.reps)) {
          return "Add sets and reps for " + name + ".";
        }
        problem =
          checkNumber(r.sets, "Sets for " + name, MAX_SETS, true) ||
          checkNumber(r.reps, "Reps for " + name, MAX_REPS, true) ||
          checkNumber(r.weight, "Weight for " + name, liftMax, false);
      }
      if (problem) return problem;
    }
    return "";
  }

  async function deleteWorkout(w: Workout) {
    if (!confirm("Delete the workout from " + prettyDate(w.workoutDate) + "?")) return;
    setError("");
    setMessage("");
    try {
      const { errors } = await client.mutations.deleteWorkout({ id: w.id });
      if (errors) {
        setError(errorMessage(errors, "Could not delete that workout."));
        return;
      }
    } catch (err) {
      console.log(err);
      setError(errorMessage(err, "Could not delete that workout."));
      return;
    }
    loadWorkouts();
  }

  async function addCustomExercise(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    // squash extra spaces so "Cable  Crunch " matches "Cable Crunch"
    const name = customName.trim().replace(/\s+/g, " ");
    if (name === "") {
      setError("Give the exercise a name.");
      return;
    }
    const existing = exercises.find((ex) => ex.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      setError(existing.name + " is already in the exercise list.");
      return;
    }

    setSavingCustom(true);
    try {
      const { errors } = await client.mutations.createExercise({
        name: name,
        category: customCategory,
        exerciseType: customCategory === "cardio" ? "cardio" : "strength",
      });
      if (errors) {
        setError(errorMessage(errors, "Could not add that exercise."));
        return;
      }
      // refresh the list before letting the button be pressed again
      await loadExercises();
    } catch (err) {
      console.log(err);
      setError(errorMessage(err, "Could not add that exercise."));
      return;
    } finally {
      setSavingCustom(false);
    }
    setCustomName("");
    setMessage("Added " + name + " to your exercise list.");
  }

  // the numbers for one exercise, ex: "3 × 10 @ 135 lbs" or "30 min · 3.10 mi"
  function describe(ex: Workout["exercises"][number]) {
    if (ex.exerciseType === "cardio") {
      const parts = [];
      if (ex.durationMinutes) parts.push(ex.durationMinutes + " min");
      if (ex.distanceKm) parts.push(showDistance(ex.distanceKm, unit).toFixed(2) + " " + distanceUnit(unit));
      return parts.length > 0 ? parts.join(" · ") : "No details";
    }
    let text = "";
    if (ex.sets && ex.reps) text = ex.sets + " × " + ex.reps;
    else if (ex.sets) text = plural(ex.sets, "set");
    else if (ex.reps) text = plural(ex.reps, "rep");
    if (ex.weightKg) {
      const w = Math.round(showWeight(ex.weightKg, unit)) + " " + weightUnit(unit);
      text = text ? text + " @ " + w : w;
    }
    return text || "No details";
  }

  if (loading) return <Loading rows={2} />;

  const span = dateSpan(workouts[workouts.length - 1]?.workoutDate, workouts[0]?.workoutDate);

  return (
    <div>
      <div className="page-header">
        <h1>Workouts</h1>
        <p>{workouts.length > 0 ? span + " · " + plural(workouts.length, "workout") : "Log strength or cardio. A workout can have as many exercises as you did."}</p>
      </div>

      {error && <div className="error" role="alert">{error}</div>}
      {message && <div className="success" role="status">{message}</div>}

      <section className="panel">
        <h2>Log a workout</h2>
        <form onSubmit={saveWorkout}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="wdate">Date</label>
              <input id="wdate" type="date" max={todayString()} value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="form-group grow">
              <label htmlFor="wnotes">Notes (optional)</label>
              <input id="wnotes" type="text" maxLength={200} placeholder="e.g. push day, felt strong" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>

          <ol className="exercise-rows">
            {rows.map((row, i) => {
              const selected = getExercise(row.exerciseId);
              const n = i + 1;
              return (
                <li className="exercise-row" key={i}>
                  <div className="form-row">
                    <div className="form-group grow">
                      <label htmlFor={"ex-" + i}>Exercise {rows.length > 1 ? n : ""}</label>
                      <select id={"ex-" + i} value={row.exerciseId} onChange={(e) => updateRow(i, "exerciseId", e.target.value)}>
                        <option value="">Choose an exercise</option>
                        {CATEGORIES.map((cat) => (
                          <optgroup key={cat} label={categoryLabel(cat)}>
                            {exercises
                              .filter((ex) => ex.category === cat)
                              .map((ex) => (
                                <option key={ex.id} value={ex.id}>
                                  {ex.name}
                                </option>
                              ))}
                          </optgroup>
                        ))}
                      </select>
                    </div>

                    {selected?.exerciseType === "cardio" ? (
                      <>
                        <div className="form-group">
                          <label htmlFor={"min-" + i}>Minutes</label>
                          <input id={"min-" + i} type="number" min="0" step="any" inputMode="decimal" className="input-num input-short" value={row.minutes} onChange={(e) => updateRow(i, "minutes", e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label htmlFor={"dist-" + i}>Distance ({distanceUnit(unit)})</label>
                          <input id={"dist-" + i} type="number" min="0" step="any" inputMode="decimal" className="input-num input-short" value={row.distance} onChange={(e) => updateRow(i, "distance", e.target.value)} />
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="form-group">
                          <label htmlFor={"sets-" + i}>Sets</label>
                          <input id={"sets-" + i} type="number" min="1" max={MAX_SETS} inputMode="numeric" className="input-num input-tiny" value={row.sets} onChange={(e) => updateRow(i, "sets", e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label htmlFor={"reps-" + i}>Reps</label>
                          <input id={"reps-" + i} type="number" min="1" max={MAX_REPS} inputMode="numeric" className="input-num input-tiny" value={row.reps} onChange={(e) => updateRow(i, "reps", e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label htmlFor={"wt-" + i}>Weight ({weightUnit(unit)})</label>
                          <input id={"wt-" + i} type="number" min="0" step="any" inputMode="decimal" className="input-num input-short" value={row.weight} onChange={(e) => updateRow(i, "weight", e.target.value)} />
                        </div>
                      </>
                    )}

                    {rows.length > 1 && (
                      <div className="form-group">
                        <button type="button" className="btn btn-small btn-ghost btn-danger" onClick={() => removeRow(i)}>
                          Remove<span className="sr-only"> exercise {n}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="button-row">
            <button type="button" className="btn btn-outline" onClick={addRow}>
              Add another exercise
            </button>
            <button type="submit" className="btn" disabled={saving}>
              {saving ? "Saving…" : "Save workout"}
            </button>
          </div>
        </form>
      </section>

      <div className="split split-wide">
        <section className="panel">
          <h2>Past workouts</h2>
          {workouts.length === 0 ? (
            <div className="empty">
              <p>No workouts yet.</p>
              <p className="empty-hint">Saved workouts show up here, newest first.</p>
            </div>
          ) : (
            <ul className="workout-list">
              {(showAll ? workouts : workouts.slice(0, 8)).map((w) => (
                <li className="workout-item" key={w.id}>
                  <div className="workout-top">
                    <h3>{prettyDate(w.workoutDate)}</h3>
                    <button className="btn btn-small btn-ghost btn-danger" onClick={() => deleteWorkout(w)}>
                      Delete
                    </button>
                  </div>
                  {w.notes && <p className="workout-notes">{w.notes}</p>}
                  <table className="sets-table">
                    <tbody>
                      {w.exercises.map((ex) => (
                        <tr key={ex.id}>
                          <td>
                            <span className="cat-dot" style={{ background: CATEGORY_COLOR[ex.category] }} aria-hidden="true" />
                            {ex.exerciseName}
                          </td>
                          <td className="num">{describe(ex)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </li>
              ))}
            </ul>
          )}
          {!showAll && workouts.length > 8 && (
            <button type="button" className="btn btn-outline show-more" onClick={() => setShowAll(true)}>
              Show all {workouts.length} workouts
            </button>
          )}
        </section>

        <section className="panel panel-side">
          <h2>Add a custom exercise</h2>
          <p className="panel-intro">Not in the list? Add it once and it shows up in the exercise picker.</p>
          <form onSubmit={addCustomExercise}>
            <div className="form-group">
              <label htmlFor="cname">Name</label>
              <input id="cname" type="text" maxLength={100} placeholder="e.g. Cable Crunch" value={customName} onChange={(e) => setCustomName(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="ccat">Category</label>
              <select id="ccat" value={customCategory} onChange={(e) => setCustomCategory(e.target.value)}>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {categoryLabel(cat)}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn" disabled={savingCustom}>
              {savingCustom ? "Adding…" : "Add exercise"}
            </button>
          </form>

          <h3 className="side-heading">Categories</h3>
          <ul className="cat-key">
            {CATEGORIES.map((cat) => (
              <li key={cat}>
                <span className="cat-dot" style={{ background: CATEGORY_COLOR[cat] }} aria-hidden="true" />
                {categoryLabel(cat)}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
