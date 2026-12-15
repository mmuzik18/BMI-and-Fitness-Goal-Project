"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { client, WeightEntry, Goal, Workout, Profile } from "@/lib/client";
import WeightChart from "@/components/WeightChart";
import StreakCalendar from "@/components/StreakCalendar";
import Loading from "@/components/Loading";
import {
  showWeight,
  weightUnit,
  calcBMI,
  bmiCategory,
  todayString,
  prettyDate,
} from "@/lib/units";
import { goalProgress, GOAL_STATE_LABEL, CATEGORY_COLOR, categoryLabel, dateSpan, plural } from "@/lib/progress";

type Day = { date: string; count: number };

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Morning";
  if (h < 18) return "Afternoon";
  return "Evening";
}

export default function Dashboard() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [entries, setEntries] = useState<WeightEntry[]>([]);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [days, setDays] = useState<Day[]>([]);
  const [streak, setStreak] = useState(0);
  const [longest, setLongest] = useState(0);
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
          client.queries.getActivitySummary({ today: todayString(), days: 140 }),
        ]);

        setProfile(profileRes.data ?? null);
        setEntries(entriesRes.data ?? []);
        setGoal(goalRes.data ?? null);
        setWorkouts(workoutsRes.data ?? []);
        setDays(activityRes.data?.days ?? []);
        setStreak(activityRes.data?.currentStreak ?? 0);
        setLongest(activityRes.data?.longestStreak ?? 0);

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

  if (loading) {
    return <Loading />;
  }

  const unit = profile?.unitPreference ?? "imperial";
  const u = weightUnit(unit);
  const latest = entries.length > 0 ? entries[entries.length - 1] : null;
  const bmi = latest && profile?.heightCm ? calcBMI(latest.weightKg, profile.heightCm) : null;
  const progress = goal && latest ? goalProgress(goal, latest.weightKg) : null;

  // change since the closest entry at least 7 days before the latest one
  let weekChange: number | null = null;
  if (latest) {
    const cutoff = new Date(latest.entryDate + "T00:00:00");
    cutoff.setDate(cutoff.getDate() - 7);
    const cutoffStr = cutoff.toLocaleDateString("en-CA");
    const older = [...entries].reverse().find((e) => e.entryDate <= cutoffStr);
    if (older) weekChange = showWeight(latest.weightKg, unit) - showWeight(older.weightKg, unit);
  }

  // last 90 days of entries for the chart
  const chartFrom = new Date();
  chartFrom.setDate(chartFrom.getDate() - 90);
  const chartEntries = entries.filter((e) => e.entryDate >= chartFrom.toLocaleDateString("en-CA"));

  const span = dateSpan(entries[0]?.entryDate, latest?.entryDate);

  // how many of the last 7 days (including today) have at least one log
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 6);
  const weekAgoStr = weekAgo.toLocaleDateString("en-CA");
  const daysThisWeek = days.filter((d) => d.date >= weekAgoStr).length;

  return (
    <div>
      <div className="page-header">
        <h1>
          {greeting()}
          {profile?.displayName ? ", " + profile.displayName : ""}
        </h1>
        <p>
          {entries.length === 0 && workouts.length === 0
            ? "Nothing logged yet. Start with today's weight."
            : [span, plural(entries.length, "weigh-in"), plural(workouts.length, "workout")].filter(Boolean).join(" · ")}
        </p>
      </div>

      {/* on phones the log buttons in the side panel are far down, so repeat them here */}
      <div className="button-row quick-log">
        <Link href="/weight" className="btn">
          Log weight
        </Link>
        <Link href="/workouts" className="btn btn-outline">
          Log workout
        </Link>
      </div>

      {error && <div className="error" role="alert">{error}</div>}

      {!profile?.heightCm && (
        <div className="notice">
          Add your height on the <Link href="/profile">Profile</Link> page so we can work out your BMI.
        </div>
      )}

      <div className="stats">
        <div className="stat">
          <p className="stat-label">Weight</p>
          <p className="stat-value">
            {latest ? showWeight(latest.weightKg, unit).toFixed(1) : "--"}
            {latest && <small>{u}</small>}
          </p>
          <p className="stat-sub">
            {weekChange !== null
              ? (weekChange < 0 ? "−" : weekChange > 0 ? "+" : "±") + Math.abs(weekChange).toFixed(1) + " " + u + " this week"
              : latest
                ? "Logged " + prettyDate(latest.entryDate)
                : "No entries yet"}
          </p>
        </div>

        <div className="stat">
          <p className="stat-label">BMI</p>
          <p className="stat-value">{bmi ? bmi.toFixed(1) : "--"}</p>
          <p className="stat-sub">{bmi ? bmiCategory(bmi) : "Needs height and weight"}</p>
        </div>

        <div className="stat">
          <p className="stat-label">Goal</p>
          <p className="stat-value">
            {goal ? showWeight(goal.targetWeightKg, unit).toFixed(0) : "--"}
            {goal && <small>{u}</small>}
          </p>
          <p className="stat-sub">
            {progress ? (
              <>
                <span className={"state state-" + progress.state}>{GOAL_STATE_LABEL[progress.state]}</span>
                {!progress.reached && " " + showWeight(progress.remainingKg, unit).toFixed(1) + " to go"}
              </>
            ) : goal ? (
              "Log a weight to track it"
            ) : (
              <Link href="/goals">Set a goal</Link>
            )}
          </p>
        </div>

        <div className="stat">
          <p className="stat-label">Streak</p>
          <p className="stat-value">
            {streak}
            <small>{streak === 1 ? "day" : "days"}</small>
          </p>
          <p className="stat-sub">Best: {plural(longest, "day")}</p>
        </div>
      </div>

      <div className="dash-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Weight, last 90 days</h2>
            {goal && (
              <span className="legend">
                <i className="legend-line" /> Weight
                <i className="legend-rope" /> Goal {showWeight(goal.targetWeightKg, unit).toFixed(0)} {u}
              </span>
            )}
          </div>
          <WeightChart entries={chartEntries} unit={unit} targetKg={goal?.targetWeightKg} />
        </section>

        <section className="panel panel-fill">
          <div className="panel-head">
            <h2>Last 20 weeks</h2>
            <Link href="/streak" className="panel-link">
              Full year
            </Link>
          </div>
          <StreakCalendar days={days} weeks={20} compact />
          <p className="week-count">
            <strong>{daysThisWeek} of 7</strong> days logged this week
          </p>
          <div className="button-row">
            <Link href="/weight" className="btn">
              Log weight
            </Link>
            <Link href="/workouts" className="btn btn-outline">
              Log workout
            </Link>
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Recent workouts</h2>
          <Link href="/workouts" className="panel-link">
            All workouts
          </Link>
        </div>
        {workouts.length === 0 ? (
          <div className="empty">
            <p>No workouts logged yet.</p>
            <p className="empty-hint">
              <Link href="/workouts">Log one</Link> and it shows up here with what you did.
            </p>
          </div>
        ) : (
          <ul className="recent-list">
            {workouts.slice(0, 4).map((w) => {
              const cats = Array.from(new Set(w.exercises.map((ex) => ex.category)));
              return (
                <li key={w.id}>
                  <span className="recent-date">{prettyDate(w.workoutDate).replace(/, \d{4}$/, "")}</span>
                  <span className="recent-names">{w.exercises.map((ex) => ex.exerciseName).join(", ")}</span>
                  <span className="recent-cats">
                    {cats.map((c) => (
                      <span key={c} className="cat" style={{ "--cat": CATEGORY_COLOR[c] } as React.CSSProperties}>
                        {categoryLabel(c)}
                      </span>
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
