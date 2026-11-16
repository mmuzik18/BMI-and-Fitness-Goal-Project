"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { client, WeightEntry, Goal, Workout, Profile } from "@/lib/client";
import WeightChart from "@/components/WeightChart";
import {
  showWeight,
  weightUnit,
  calcBMI,
  bmiCategory,
  todayString,
  prettyDate,
} from "@/lib/units";

export default function Dashboard() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [entries, setEntries] = useState<WeightEntry[]>([]);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [streak, setStreak] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        // load everything at the same time so the page is faster
        const [profileRes, entriesRes, goalRes, workoutsRes, activityRes] = await Promise.all([
          client.queries.getProfile(),
          client.queries.listWeightEntries({}),
          client.queries.getActiveGoal(),
          client.queries.listWorkouts({}),
          client.queries.getActivitySummary({ today: todayString(), days: 60 }),
        ]);

        setProfile(profileRes.data ?? null);
        setEntries(entriesRes.data ?? []);
        setGoal(goalRes.data ?? null);
        setWorkouts(workoutsRes.data ?? []);
        setStreak(activityRes.data?.currentStreak ?? 0);

        if (entriesRes.errors) {
          setError(entriesRes.errors[0].message);
        }
      } catch (err) {
        console.log(err);
        setError("Could not load your dashboard. The database might be waking up, try refreshing in a few seconds.");
      }
      setLoading(false);
    }
    loadDashboard();
  }, []);

  const unit = profile?.unitPreference ?? "imperial";
  const latest = entries.length > 0 ? entries[entries.length - 1] : null;

  let bmi = null;
  if (latest && profile?.heightCm) {
    bmi = calcBMI(latest.weightKg, profile.heightCm);
  }

  // how much weight is left until the goal
  let toGo = null;
  if (latest && goal) {
    toGo = Math.abs(latest.weightKg - goal.targetWeightKg);
  }

  if (loading) {
    return <p className="loading">Loading your dashboard...</p>;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Welcome back{profile?.displayName ? ", " + profile.displayName : ""}</h1>
        <p>Here is a quick look at how you are doing.</p>
      </div>

      {error && <div className="error">{error}</div>}

      {!profile?.heightCm && (
        <div className="success">
          Add your height on the <Link href="/profile">Profile</Link> page so we can calculate your BMI.
        </div>
      )}

      <div className="stats">
        <div className="stat-box">
          <p className="stat-label">Current weight</p>
          <p className="stat-value">
            {latest ? showWeight(latest.weightKg, unit).toFixed(1) + " " + weightUnit(unit) : "--"}
          </p>
          <p className="stat-sub">{latest ? "Logged " + prettyDate(latest.entryDate) : "No entries yet"}</p>
        </div>

        <div className="stat-box">
          <p className="stat-label">BMI</p>
          <p className="stat-value">{bmi ? bmi.toFixed(1) : "--"}</p>
          <p className="stat-sub">{bmi ? bmiCategory(bmi) : "Need height + weight"}</p>
        </div>

        <div className="stat-box">
          <p className="stat-label">Goal</p>
          <p className="stat-value">
            {goal ? showWeight(goal.targetWeightKg, unit).toFixed(0) + " " + weightUnit(unit) : "--"}
          </p>
          <p className="stat-sub">
            {toGo !== null ? showWeight(toGo, unit).toFixed(1) + " " + weightUnit(unit) + " to go" : "No goal set"}
          </p>
        </div>

        <div className="stat-box">
          <p className="stat-label">Current streak</p>
          <p className="stat-value">{streak} days</p>
          <p className="stat-sub">Days in a row with a log</p>
        </div>
      </div>

      <div className="card">
        <h2>Weight progress</h2>
        <WeightChart entries={entries} unit={unit} targetKg={goal?.targetWeightKg} />
      </div>

      <div className="two-col">
        <div className="card">
          <h2>Recent workouts</h2>
          {workouts.length === 0 ? (
            <p className="empty">No workouts logged yet.</p>
          ) : (
            workouts.slice(0, 3).map((w) => (
              <div key={w.id} className="workout-item">
                <strong>{prettyDate(w.workoutDate)}</strong>
                <span className="tag">{w.exercises.length} exercises</span>
                <ul>
                  {w.exercises.map((ex) => (
                    <li key={ex.id}>{ex.exerciseName}</li>
                  ))}
                </ul>
              </div>
            ))
          )}
          <Link href="/workouts">View all workouts</Link>
        </div>

        <div className="card">
          <h2>Quick links</h2>
          <p>
            <Link href="/weight">Log today&apos;s weight</Link>
          </p>
          <p>
            <Link href="/workouts">Log a workout</Link>
          </p>
          <p>
            <Link href="/goals">Update your goal</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
