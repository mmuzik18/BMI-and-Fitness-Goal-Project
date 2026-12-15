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

const CATEGORIES = ["chest", "back", "legs", "shoulders", "arms", "core", "full_body", "cardio"];

export default function Workouts() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [unit, setUnit] = useState("imperial");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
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
    if (errors) setError(errors[0].message);
    setWorkouts(data ?? []);
  }

  async function loadExercises() {
    const { data } = await client.queries.listExercises();
    setExercises(data ?? []);
  }

  useEffect(() => {
    async function loadAll() {
      try {
        const [profileRes] = await Promise.all([client.queries.getProfile(), loadExercises(), loadWorkouts()]);
        if (profileRes.data?.unitPreference) setUnit(profileRes.data.unitPreference);
      } catch (err) {
        console.log(err);
        setError("Could not load your workouts. The database might be waking up, try refreshing in a few seconds.");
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

    const filled = rows.filter((r) => r.exerciseId !== "");
    if (filled.length === 0) {
      setError("Pick at least one exercise before saving.");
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
    const { errors } = await client.mutations.createWorkout({
      workoutDate: date,
      notes: notes,
      exercises: JSON.stringify(exerciseData),
    });
    setSaving(false);

    if (errors) {
      setError(errors[0].message);
      return;
    }

    setMessage("Workout saved with " + plural(filled.length, "exercise") + ".");
    setNotes("");
    setRows([{ ...emptyRow }]);
    loadWorkouts();
  }

  async function deleteWorkout(w: Workout) {
    if (!confirm("Delete the workout from " + prettyDate(w.workoutDate) + "?")) return;
    const { errors } = await client.mutations.deleteWorkout({ id: w.id });
    if (errors) {
      setError(errors[0].message);
      return;
    }
    loadWorkouts();
  }

  async function addCustomExercise(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (customName.trim() === "") {
      setError("Give the exercise a name.");
      return;
    }

    const { errors } = await client.mutations.createExercise({
      name: customName.trim(),
      category: customCategory,
      exerciseType: customCategory === "cardio" ? "cardio" : "strength",
    });
    if (errors) {
      setError(errors[0].message);
      return;
    }
    setCustomName("");
    setMessage("Added " + customName.trim() + " to your exercise list.");
    loadExercises();
  }

  // the numbers for one exercise, ex: "3 × 10 @ 135 lbs" or "30 min · 3.10 mi"
  function describe(ex: Workout["exercises"][number]) {
    if (ex.exerciseType === "cardio") {
      const parts = [];
      if (ex.durationMinutes) parts.push(ex.durationMinutes + " min");
      if (ex.distanceKm) parts.push(showDistance(ex.distanceKm, unit).toFixed(2) + " " + distanceUnit(unit));
      return parts.join(" · ");
    }
    let text = (ex.sets ?? "?") + " × " + (ex.reps ?? "?");
    if (ex.weightKg) text += " @ " + Math.round(showWeight(ex.weightKg, unit)) + " " + weightUnit(unit);
    return text;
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
              <input id="wnotes" type="text" placeholder="e.g. push day, felt strong" value={notes} onChange={(e) => setNotes(e.target.value)} />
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
                          <input id={"min-" + i} type="number" min="0" inputMode="decimal" className="input-num input-short" value={row.minutes} onChange={(e) => updateRow(i, "minutes", e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label htmlFor={"dist-" + i}>Distance ({distanceUnit(unit)})</label>
                          <input id={"dist-" + i} type="number" min="0" step="0.01" inputMode="decimal" className="input-num input-short" value={row.distance} onChange={(e) => updateRow(i, "distance", e.target.value)} />
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="form-group">
                          <label htmlFor={"sets-" + i}>Sets</label>
                          <input id={"sets-" + i} type="number" min="0" inputMode="numeric" className="input-num input-tiny" value={row.sets} onChange={(e) => updateRow(i, "sets", e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label htmlFor={"reps-" + i}>Reps</label>
                          <input id={"reps-" + i} type="number" min="0" inputMode="numeric" className="input-num input-tiny" value={row.reps} onChange={(e) => updateRow(i, "reps", e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label htmlFor={"wt-" + i}>Weight ({weightUnit(unit)})</label>
                          <input id={"wt-" + i} type="number" min="0" inputMode="decimal" className="input-num input-short" value={row.weight} onChange={(e) => updateRow(i, "weight", e.target.value)} />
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
              <input id="cname" type="text" placeholder="e.g. Cable Crunch" value={customName} onChange={(e) => setCustomName(e.target.value)} />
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
            <button type="submit" className="btn">
              Add exercise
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
