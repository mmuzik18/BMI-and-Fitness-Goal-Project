"use client";

// GitHub-style activity calendar: one tile per day, 7 rows (Sun to Sat) and
// one column per week, ending today. Darker tiles = more things logged.
import { useEffect, useRef } from "react";
import { prettyDate, todayString } from "@/lib/units";

type Day = { date: string; count: number };

type Props = {
  days: Day[];
  weeks?: number;
  compact?: boolean;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function level(count: number) {
  if (count <= 0) return 0;
  if (count >= 4) return 4;
  return count;
}

function toKey(d: Date) {
  return d.toLocaleDateString("en-CA");
}

export default function StreakCalendar({ days, weeks = 53, compact = false }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // on small screens start scrolled to today (the right edge)
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [days]);

  const counts = new Map(days.map((d) => [d.date, d.count]));
  const today = new Date(todayString() + "T00:00:00");

  // start on the Sunday `weeks - 1` weeks before this week's Sunday
  const start = new Date(today);
  start.setDate(start.getDate() - start.getDay() - (weeks - 1) * 7);

  const cells: { key: string; count: number; future: boolean }[] = [];
  const monthLabels: { col: number; label: string }[] = [];
  const cursor = new Date(start);
  for (let i = 0; i < weeks * 7; i++) {
    const key = toKey(cursor);
    const col = Math.floor(i / 7);
    // label a column when the month changes inside its first week
    if (cursor.getDate() <= 7 && cursor.getDay() === 0) {
      monthLabels.push({ col, label: MONTHS[cursor.getMonth()] });
    }
    cells.push({ key, count: counts.get(key) ?? 0, future: cursor > today });
    cursor.setDate(cursor.getDate() + 1);
  }

  return (
    <div className={"calendar" + (compact ? " calendar-compact" : "")}>
      <div className="calendar-scroll" ref={scrollRef}>
        <div className="calendar-grid" style={{ "--weeks": weeks } as React.CSSProperties}>
          <div className="calendar-months" aria-hidden="true">
            {monthLabels.map((m) => (
              <span key={m.col + m.label} style={{ gridColumn: m.col + 1 }}>
                {m.label}
              </span>
            ))}
          </div>
          {!compact && (
            <div className="calendar-weekdays" aria-hidden="true">
              <span style={{ gridRow: 2 }}>Mon</span>
              <span style={{ gridRow: 4 }}>Wed</span>
              <span style={{ gridRow: 6 }}>Fri</span>
            </div>
          )}
          <div className="calendar-tiles" role="img" aria-label={`Activity for the last ${weeks} weeks`}>
            {cells.map((c) =>
              c.future ? (
                <i key={c.key} className="tile tile-future" />
              ) : (
                <i
                  key={c.key}
                  className={"tile l" + level(c.count)}
                  title={`${prettyDate(c.key)}: ${c.count === 0 ? "nothing logged" : c.count + (c.count === 1 ? " log" : " logs")}`}
                />
              )
            )}
          </div>
        </div>
      </div>
      <div className="calendar-legend" aria-hidden="true">
        <span>Less</span>
        <i className="tile l0" />
        <i className="tile l1" />
        <i className="tile l2" />
        <i className="tile l3" />
        <i className="tile l4" />
        <span>More</span>
      </div>
    </div>
  );
}
