"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { client, Goal, WeightEntry } from "@/lib/client";
import { showWeight, toKg, weightUnit, todayString, prettyDate, weightLimits, dateKey } from "@/lib/units";
import { errorMessage } from "@/lib/errors";
import { goalProgress, GOAL_STATE_LABEL, plural } from "@/lib/progress";
import GoalTrack from "@/components/GoalTrack";
import Loading from "@/components/Loading";

export default function Goals() {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [latest, setLatest] = useState<WeightEntry | null>(null);
  const [unit, setUnit] = useState("imperial");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [target, setTarget] = useState("");
  const [targetDate, setTargetDate] = useState("");

  async function loadData() {
    try {
      const [goalRes, entriesRes, profileRes] = await Promise.all([
        client.queries.getActiveGoal(),
        client.queries.listWeightEntries({}),
        client.queries.getProfile(),
      ]);
      const firstErrors = goalRes.errors ?? entriesRes.errors;
      if (firstErrors) setError(errorMessage(firstErrors, "Could not load your goal."));
      setGoal(goalRes.data ?? null);
      const list = entriesRes.data ?? [];
      setLatest(list.length > 0 ? list[list.length - 1] : null);
      if (profileRes.data?.unitPreference) setUnit(profileRes.data.unitPreference);
    } catch (err) {
      console.log(err);
      setError(errorMessage(err, "Could not load your goal."));
    }
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function saveGoal(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!latest) {
      setError("Log at least one weight entry first, so the goal has a starting point.");
      return;
    }
    const limits = weightLimits(unit);
    const n = Number(target);
    if (target.trim() === "" || isNaN(n)) {
      setError("Enter your target weight as a number.");
      return;
    }
    if (n < limits.min || n > limits.max) {
      setError("Enter a target between " + limits.min + " and " + limits.max + " " + weightUnit(unit) + ".");
      return;
    }
    const targetKg = toKg(n, unit);
    if (Math.abs(targetKg - latest.weightKg) < 0.05) {
      setError("That's the same as your latest weight. Pick a target above or below it.");
      return;
    }
    if (targetDate && targetDate <= todayString()) {
      setError("Pick a target date after today, or leave it blank.");
      return;
    }

    setSaving(true);
    try {
      const { errors } = await client.mutations.setGoal({
        targetWeightKg: targetKg,
        targetDate: targetDate || null,
        startWeightKg: latest.weightKg, // start from the most recent weight
        startDate: todayString(),
      });
      if (errors) {
        setError(errorMessage(errors, "Could not save your goal."));
        return;
      }
    } catch (err) {
      console.log(err);
      setError(errorMessage(err, "Could not save your goal."));
      return;
    } finally {
      setSaving(false);
    }
    setMessage("Goal saved. Your progress starts from today's weight.");
    setTarget("");
    setTargetDate("");
    loadData();
  }

  if (loading) return <Loading rows={1} />;

  const u = weightUnit(unit);
  const p = goal && latest ? goalProgress(goal, latest.weightKg) : null;
  const fmt = (kg: number) => showWeight(kg, unit).toFixed(1);
  const limits = weightLimits(unit);
  // the earliest target date allowed is tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = dateKey(tomorrow);

  return (
    <div>
      <div className="page-header">
        <h1>Goal</h1>
        <p>
          {goal
            ? "Since " + prettyDate(goal.startDate) + (goal.targetDate ? " · target " + prettyDate(goal.targetDate) : "")
            : "Pick a target weight and, if you want, a date to reach it by."}
        </p>
      </div>

      {error && <div className="error" role="alert">{error}</div>}
      {message && <div className="success" role="status">{message}</div>}

      <div className="split">
        <section className="panel">
          <div className="panel-head">
            <h2>Current goal</h2>
            {p && <span className={"state state-" + p.state}>{GOAL_STATE_LABEL[p.state]}</span>}
          </div>

          {!goal ? (
            <div className="empty">
              <p>No goal yet.</p>
              <p className="empty-hint">Set one with the form and your progress shows up here and on the dashboard.</p>
            </div>
          ) : (
            <>
              <div className="goal-figures">
                <div>
                  <p className="stat-label">Target</p>
                  <p className="stat-value">
                    {fmt(goal.targetWeightKg)}
                    <small>{u}</small>
                  </p>
                </div>
                <div>
                  <p className="stat-label">Now</p>
                  <p className="stat-value">
                    {latest ? fmt(latest.weightKg) : "--"}
                    {latest && <small>{u}</small>}
                  </p>
                </div>
                <div>
                  <p className="stat-label">{p?.reached && p.remainingKg >= 0.05 ? "Past target by" : "To go"}</p>
                  <p className="stat-value">
                    {p ? fmt(p.remainingKg) : "--"}
                    {p && <small>{u}</small>}
                  </p>
                </div>
              </div>

              {p ? (
                <>
                  <GoalTrack
                    percent={p.percent}
                    startLabel={goal.startWeightKg ? "Start " + fmt(goal.startWeightKg) + " " + u : undefined}
                    targetLabel={"Target " + fmt(goal.targetWeightKg) + " " + u}
                  />
                  <dl className="facts">
                    <div>
                      <dt>Progress</dt>
                      <dd>{p.percent}% of the way there</dd>
                    </div>
                    {p.daysLeft !== null && (
                      <div>
                        <dt>Time left</dt>
                        <dd>{p.daysLeft > 0 ? plural(p.daysLeft, "day") : p.daysLeft === 0 ? "Target date is today" : "Target date passed"}</dd>
                      </div>
                    )}
                    {p.perWeekKg !== null && (
                      <div>
                        <dt>Needed pace</dt>
                        <dd>
                          {fmt(p.perWeekKg)} {u} per week
                        </dd>
                      </div>
                    )}
                  </dl>
                </>
              ) : (
                <p className="empty-hint">
                  <Link href="/weight">Log a weight</Link> to see how far along you are.
                </p>
              )}
            </>
          )}
        </section>

        <section className="panel">
          <h2>{goal ? "Set a new goal" : "Set a goal"}</h2>
          <form onSubmit={saveGoal}>
            <div className="form-group">
              <label htmlFor="target">Target weight ({u})</label>
              <input
                id="target"
                type="number"
                inputMode="decimal"
                step="any"
                min={limits.min}
                max={limits.max}
                className="input-num"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="targetDate">Target date (optional)</label>
              <input id="targetDate" type="date" min={minDate} value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
            </div>
            <button type="submit" className="btn" disabled={saving || !latest}>
              {saving ? "Saving…" : "Save goal"}
            </button>
          </form>
          {!latest && (
            <p className="form-note">
              <Link href="/weight">Log a weight</Link> first so your goal has a starting point.
            </p>
          )}
          {goal && <p className="form-note">Saving a new goal replaces the current one and starts from your latest weight.</p>}
        </section>
      </div>
    </div>
  );
}
