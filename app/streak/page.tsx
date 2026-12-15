"use client";

// Streak page. The backend (getActivitySummary) returns every day the user
// logged something plus the current/longest streak, and StreakCalendar draws
// the GitHub-style grid from it.
import { useEffect, useState } from "react";
import Link from "next/link";
import { client } from "@/lib/client";
import { todayString, prettyDate } from "@/lib/units";
import { plural } from "@/lib/progress";
import { errorMessage } from "@/lib/errors";
import StreakCalendar from "@/components/StreakCalendar";
import Loading from "@/components/Loading";

type Day = { date: string; count: number };

export default function Streak() {
  const [days, setDays] = useState<Day[]>([]);
  const [current, setCurrent] = useState(0);
  const [longest, setLongest] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const { data, errors } = await client.queries.getActivitySummary({ today: todayString(), days: 371 });
        if (errors) setError(errorMessage(errors, "Could not load your activity."));
        if (data) {
          setDays(data.days);
          setCurrent(data.currentStreak);
          setLongest(data.longestStreak);
        }
      } catch (err) {
        console.log(err);
        setError(errorMessage(err, "Could not load your activity."));
      }
      setLoading(false);
    }
    load();
  }, []);

  if (loading) return <Loading rows={2} />;

  const totalLogs = days.reduce((sum, d) => sum + d.count, 0);
  const loggedToday = days.some((d) => d.date === todayString());

  return (
    <div>
      <div className="page-header">
        <h1>Streak</h1>
        <p>
          {current === 0
            ? "Log a weight or a workout today to start a streak."
            : loggedToday
              ? "You logged today. Come back tomorrow to keep it going."
              : "Nothing logged yet today. Log something to keep your streak alive."}
        </p>
      </div>

      {error && <div className="error" role="alert">{error}</div>}

      <div className="stats">
        <div className="stat">
          <p className="stat-label">Current streak</p>
          <p className="stat-value">
            {current}
            <small>{current === 1 ? "day" : "days"}</small>
          </p>
        </div>
        <div className="stat">
          <p className="stat-label">Longest streak</p>
          <p className="stat-value">
            {longest}
            <small>{longest === 1 ? "day" : "days"}</small>
          </p>
        </div>
        <div className="stat">
          <p className="stat-label">Active days</p>
          <p className="stat-value">{days.length}</p>
          <p className="stat-sub">in the past year</p>
        </div>
        <div className="stat">
          <p className="stat-label">Total logs</p>
          <p className="stat-value">{totalLogs}</p>
          <p className="stat-sub">weigh-ins plus workouts</p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Past year</h2>
          <span className="legend">One tile per day</span>
        </div>
        <StreakCalendar days={days} weeks={53} />
      </section>

      <section className="panel">
        <h2>Recent active days</h2>
        {days.length === 0 ? (
          <div className="empty">
            <p>Nothing logged yet.</p>
            <p className="empty-hint">
              <Link href="/weight">Log a weight</Link> or <Link href="/workouts">a workout</Link> and the first tile lights up.
            </p>
          </div>
        ) : (
          <ul className="day-list">
            {days
              .slice(-8)
              .reverse()
              .map((d) => (
                <li key={d.date}>
                  <span>{prettyDate(d.date)}</span>
                  <span className="num">{plural(d.count, "log")}</span>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}
