"use client";

import { useEffect, useState } from "react";
import { client, Goal, WeightEntry } from "@/lib/client";
import { showWeight, toKg, weightUnit, todayString, prettyDate } from "@/lib/units";

export default function Goals() {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [latest, setLatest] = useState<WeightEntry | null>(null);
  const [unit, setUnit] = useState("imperial");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [target, setTarget] = useState("");
  const [targetDate, setTargetDate] = useState("");

  async function loadData() {
    const [goalRes, entriesRes, profileRes] = await Promise.all([
      client.queries.getActiveGoal(),
      client.queries.listWeightEntries({}),
      client.queries.getProfile(),
    ]);
    setGoal(goalRes.data ?? null);
    const list = entriesRes.data ?? [];
    setLatest(list.length > 0 ? list[list.length - 1] : null);
    if (profileRes.data?.unitPreference) setUnit(profileRes.data.unitPreference);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function saveGoal(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!latest) {
      setError("Log at least one weight entry before setting a goal.");
      return;
    }

    const { errors } = await client.mutations.setGoal({
      targetWeightKg: toKg(Number(target), unit),
      targetDate: targetDate || null,
      startWeightKg: latest.weightKg, // start from the most recent weight
      startDate: todayString(),
    });

    if (errors) {
      setError(errors[0].message);
      return;
    }
    setMessage("Goal saved!");
    setTarget("");
    setTargetDate("");
    loadData();
  }

  // percent of the way from start weight to target weight
  let percent = 0;
  if (goal && latest && goal.startWeightKg) {
    const total = goal.startWeightKg - goal.targetWeightKg;
    const done = goal.startWeightKg - latest.weightKg;
    percent = Math.round((done / total) * 100);
  }

  // days left until the target date
  let daysLeft = null;
  if (goal?.targetDate) {
    const diff = new Date(goal.targetDate).getTime() - new Date().getTime();
    daysLeft = Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  return (
    <div>
      <div className="page-header">
        <h1>Goals</h1>
        <p>Set a target weight and a date you want to reach it by.</p>
      </div>

      {error && <div className="error">{error}</div>}
      {message && <div className="success">{message}</div>}

      <div className="two-col">
        <div className="card">
          <h2>Current goal</h2>
          {!goal ? (
            <p className="empty">You don&apos;t have a goal yet.</p>
          ) : (
            <div>
              <p>
                <strong>Target:</strong> {showWeight(goal.targetWeightKg, unit).toFixed(1)} {weightUnit(unit)}
              </p>
              {goal.startWeightKg && (
                <p>
                  <strong>Started at:</strong> {showWeight(goal.startWeightKg, unit).toFixed(1)} {weightUnit(unit)} on{" "}
                  {prettyDate(goal.startDate)}
                </p>
              )}
              {goal.targetDate && (
                <p>
                  <strong>Target date:</strong> {prettyDate(goal.targetDate)} ({daysLeft} days left)
                </p>
              )}

              <div className="progress">
                <div className="progress-fill" style={{ width: percent + "%" }}></div>
              </div>
              <p className="stat-sub">{percent}% of the way there</p>
            </div>
          )}
        </div>

        <div className="card">
          <h2>{goal ? "Set a new goal" : "Set a goal"}</h2>
          <form onSubmit={saveGoal}>
            <div className="form-group">
              <label htmlFor="target">Target weight ({weightUnit(unit)})</label>
              <input id="target" type="number" step="0.1" value={target} onChange={(e) => setTarget(e.target.value)} required />
            </div>
            <div className="form-group">
              <label htmlFor="targetDate">Target date (optional)</label>
              <input id="targetDate" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
            </div>
            <button type="submit" className="btn">
              Save goal
            </button>
          </form>
          {goal && <p className="stat-sub">Saving a new goal will replace your current one.</p>}
        </div>
      </div>
    </div>
  );
}
