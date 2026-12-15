// Shared logic for goal progress, workout categories, and date ranges,
// so every page shows the same numbers the same way.
import type { Goal } from "./client";
import { prettyDate } from "./units";

export type GoalState = "reached" | "on-pace" | "behind";

export const GOAL_STATE_LABEL: Record<GoalState, string> = {
  reached: "Reached",
  "on-pace": "On pace",
  behind: "Behind",
};

const DAY = 1000 * 60 * 60 * 24;

function toTime(date: string) {
  return new Date(date + "T00:00:00").getTime();
}

// Works for losing and gaining goals: the signs cancel out either way.
export function goalProgress(goal: Goal, currentKg: number) {
  const start = goal.startWeightKg ?? currentKg;
  const total = start - goal.targetWeightKg;
  const done = start - currentKg;

  const remainingKg = Math.abs(currentKg - goal.targetWeightKg);
  const losing = total >= 0;
  // within 0.05 kg counts as there (the database rounds to 2 decimals)
  const reached = remainingKg < 0.05 || (losing ? currentKg <= goal.targetWeightKg : currentKg >= goal.targetWeightKg);

  // raw can go below 0 when the weight moved the wrong way since the start
  let raw: number;
  if (total === 0) raw = reached ? 100 : 0;
  else raw = (done / total) * 100;
  const percent = Math.max(0, Math.min(100, raw));

  let daysLeft: number | null = null;
  let expectedPercent: number | null = null;
  if (goal.targetDate) {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    daysLeft = Math.ceil((toTime(goal.targetDate) - now.getTime()) / DAY);
    const span = toTime(goal.targetDate) - toTime(goal.startDate);
    if (span > 0) {
      expectedPercent = Math.max(0, Math.min(100, ((now.getTime() - toTime(goal.startDate)) / span) * 100));
    }
  }

  // On pace = at least as far along as a straight line from start to target
  // date would be (with a little slack). Without a date, you're on pace unless
  // the weight has moved the wrong way since the goal was set.
  let state: GoalState;
  if (reached) state = "reached";
  else if (daysLeft !== null && daysLeft < 0) state = "behind";
  else if (expectedPercent !== null) state = percent + 5 >= expectedPercent ? "on-pace" : "behind";
  else state = raw >= 0 ? "on-pace" : "behind";

  // weight per week still needed to hit the target date
  let perWeekKg: number | null = null;
  if (!reached && daysLeft !== null && daysLeft > 0) perWeekKg = remainingKg / (daysLeft / 7);

  // round down until the goal is really reached, so it never says 100% too early
  const shown = reached ? 100 : Math.min(99, Math.floor(percent));

  return { percent: shown, remainingKg, reached, losing, daysLeft, state, perWeekKg };
}

// One fixed color per category, used everywhere a category shows up.
export const CATEGORY_COLOR: Record<string, string> = {
  chest: "#d4572f",
  back: "#2d62c9",
  legs: "#7048c4",
  shoulders: "#b07d00",
  arms: "#b8346f",
  core: "#3a8248",
  full_body: "#13294b",
  cardio: "#167c82",
};

export function categoryLabel(cat: string) {
  const text = cat.replace("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// "Sep 18 – Dec 15" for the header line under each page title
export function dateSpan(first?: string, last?: string) {
  if (!first || !last) return "";
  const short = (d: string) => prettyDate(d).replace(/, \d{4}$/, "");
  const sameYear = first.slice(0, 4) === last.slice(0, 4);
  return (sameYear ? short(first) : prettyDate(first)) + " – " + (sameYear ? short(last) : prettyDate(last));
}

export function plural(n: number, word: string, pluralWord = word + "s") {
  return n + " " + (n === 1 ? word : pluralWord);
}
