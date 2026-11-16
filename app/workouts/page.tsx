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
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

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
    async function loadUnit() {
      const { data } = await client.queries.getProfile();
      if (data?.unitPreference) setUnit(data.unitPreference);
    }
    loadUnit();
    loadExercises();
    loadWorkouts();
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
      setError("Pick at least one exercise.");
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

    setMessage("Workout saved!");
    setNotes("");
    setRows([{ ...emptyRow }]);
    loadWorkouts();
  }

  async function deleteWorkout(id: string) {
    if (!confirm("Delete this workout?")) return;
    await client.mutations.deleteWorkout({ id });
    loadWorkouts();
  }

  async function addCustomExercise(e: React.FormEvent) {
    e.preventDefault();
    if (customName.trim() === "") return;

    const { errors } = await client.mutations.createExercise({
      name: customName,
      category: customCategory,
      exerciseType: customCategory === "cardio" ? "cardio" : "strength",
    });
    if (errors) {
      setError(errors[0].message);
      return;
    }
    setCustomName("");
    setMessage("Added " + customName + " to your exercise list.");
    loadExercises();
  }

  // text shown under each workout, ex: "Bench Press: 3 x 10 @ 135 lbs"
  function describe(ex: Workout["exercises"][number]) {
    if (ex.exerciseType === "cardio") {
      let text = ex.exerciseName + ": ";
      if (ex.durationMinutes) text += ex.durationMinutes + " min ";
      if (ex.distanceKm) text += showDistance(ex.distanceKm, unit).toFixed(2) + " " + distanceUnit(unit);
      return text;
    }
    let text = ex.exerciseName + ": " + (ex.sets ?? "?") + " x " + (ex.reps ?? "?");
    if (ex.weightKg) text += " @ " + Math.round(showWeight(ex.weightKg, unit)) + " " + weightUnit(unit);
    return text;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Workouts</h1>
        <p>Log strength training or cardio. You can add more than one exercise per workout.</p>
      </div>

      {error && <div className="error">{error}</div>}
      {message && <div className="success">{message}</div>}

      <div className="card">
        <h2>Log a workout</h2>
        <form onSubmit={saveWorkout}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="wdate">Date</label>
              <input id="wdate" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label htmlFor="wnotes">Notes</label>
              <input id="wnotes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>

          {rows.map((row, i) => {
            const selected = getExercise(row.exerciseId);
            return (
              <div className="exercise-row" key={i}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Exercise</label>
                    <select value={row.exerciseId} onChange={(e) => updateRow(i, "exerciseId", e.target.value)}>
                      <option value="">-- choose --</option>
                      {CATEGORIES.map((cat) => (
                        <optgroup key={cat} label={cat.replace("_", " ")}>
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
                        <label>Minutes</label>
                        <input type="number" value={row.minutes} onChange={(e) => updateRow(i, "minutes", e.target.value)} style={{ width: "90px" }} />
                      </div>
                      <div className="form-group">
                        <label>Distance ({distanceUnit(unit)})</label>
                        <input type="number" step="0.01" value={row.distance} onChange={(e) => updateRow(i, "distance", e.target.value)} style={{ width: "90px" }} />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="form-group">
                        <label>Sets</label>
                        <input type="number" value={row.sets} onChange={(e) => updateRow(i, "sets", e.target.value)} style={{ width: "70px" }} />
                      </div>
                      <div className="form-group">
                        <label>Reps</label>
                        <input type="number" value={row.reps} onChange={(e) => updateRow(i, "reps", e.target.value)} style={{ width: "70px" }} />
                      </div>
                      <div className="form-group">
                        <label>Weight ({weightUnit(unit)})</label>
                        <input type="number" value={row.weight} onChange={(e) => updateRow(i, "weight", e.target.value)} style={{ width: "90px" }} />
                      </div>
                    </>
                  )}

                  {rows.length > 1 && (
                    <div className="form-group">
                      <button type="button" className="btn btn-small btn-danger" onClick={() => removeRow(i)}>
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          <div className="form-row">
            <button type="button" className="btn btn-outline" onClick={addRow}>
              + Add exercise
            </button>
            <button type="submit" className="btn" disabled={saving}>
              {saving ? "Saving..." : "Save workout"}
            </button>
          </div>
        </form>
      </div>

      <div className="two-col">
        <div className="card">
          <h2>Past workouts</h2>
          {workouts.length === 0 ? (
            <p className="empty">No workouts yet.</p>
          ) : (
            workouts.map((w) => (
              <div className="workout-item" key={w.id}>
                <div className="workout-top">
                  <strong>{prettyDate(w.workoutDate)}</strong>
                  <button className="btn btn-small btn-danger" onClick={() => deleteWorkout(w.id)}>
                    Delete
                  </button>
                </div>
                {w.notes && <p className="stat-sub">{w.notes}</p>}
                <ul>
                  {w.exercises.map((ex) => (
                    <li key={ex.id}>{describe(ex)}</li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <h2>Add a custom exercise</h2>
          <p className="stat-sub">Don&apos;t see your exercise in the list? Add it here.</p>
          <form onSubmit={addCustomExercise}>
            <div className="form-group">
              <label htmlFor="cname">Name</label>
              <input id="cname" type="text" value={customName} onChange={(e) => setCustomName(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="ccat">Category</label>
              <select id="ccat" value={customCategory} onChange={(e) => setCustomCategory(e.target.value)}>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn">
              Add exercise
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
