"use client";

// Streak page. The backend (getActivitySummary) already returns every day
// the user logged something plus the current/longest streak.
//
// TODO (Ryan): build the GitHub-style calendar heatmap. Plan is a grid with
// 7 rows (days of week) and ~53 columns (weeks), each square colored by how
// many things were logged that day. Right now we just show the numbers and
// a plain list of active days.
import { useEffect, useState } from "react";
import { client } from "@/lib/client";
import { todayString, prettyDate } from "@/lib/units";

type Day = { date: string; count: number };

export default function Streak() {
  const [days, setDays] = useState<Day[]>([]);
  const [current, setCurrent] = useState(0);
  const [longest, setLongest] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data } = await client.queries.getActivitySummary({ today: todayString(), days: 365 });
      if (data) {
        setDays(data.days);
        setCurrent(data.currentStreak);
        setLongest(data.longestStreak);
      }
      setLoading(false);
    }
    load();
  }, []);

  if (loading) return <p className="loading">Loading...</p>;

  return (
    <div>
      <div className="page-header">
        <h1>Streak</h1>
        <p>Log a weight or a workout every day to keep your streak going.</p>
      </div>

      <div className="stats">
        <div className="stat-box">
          <p className="stat-label">Current streak</p>
          <p className="stat-value">{current} days</p>
        </div>
        <div className="stat-box">
          <p className="stat-label">Longest streak</p>
          <p className="stat-value">{longest} days</p>
        </div>
        <div className="stat-box">
          <p className="stat-label">Active days this year</p>
          <p className="stat-value">{days.length}</p>
        </div>
      </div>

      <div className="card">
        <h2>Activity calendar</h2>
        <div className="placeholder-box">
          <p>Calendar heatmap coming soon.</p>
        </div>
      </div>

      <div className="card">
        <h2>Recent active days</h2>
        {days.length === 0 ? (
          <p className="empty">Nothing logged yet.</p>
        ) : (
          <ul>
            {days
              .slice(-10)
              .reverse()
              .map((d) => (
                <li key={d.date}>
                  {prettyDate(d.date)} ({d.count} {d.count === 1 ? "log" : "logs"})
                </li>
              ))}
          </ul>
        )}
      </div>
    </div>
  );
}
