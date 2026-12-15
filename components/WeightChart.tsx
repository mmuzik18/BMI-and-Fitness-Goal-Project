"use client";

// Line chart of the user's weight over time using Chart.js.
// If there is a goal we draw it as a red-and-white "lane rope" line.
import { useEffect, useRef } from "react";
import Chart from "chart.js/auto";
import { showWeight, weightUnit, prettyDate } from "@/lib/units";
import type { WeightEntry } from "@/lib/client";

type Props = {
  entries: WeightEntry[];
  unit: string;
  targetKg?: number | null;
  height?: number;
};

const NAVY = "#13294b";
const ROPE_RED = "#d63a2f";
const MUTED = "#4f6584";
const GRID = "#e3ecef";

export default function WeightChart({ entries, unit, targetKg, height = 300 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    // use the page font (Barlow) inside the chart too
    const font = getComputedStyle(document.body).fontFamily;
    Chart.defaults.font.family = font;
    Chart.defaults.font.size = 13;
    Chart.defaults.color = MUTED;

    const labels = entries.map((e) => prettyDate(e.entryDate).replace(/, \d{4}$/, ""));
    const weights = entries.map((e) => Number(showWeight(e.weightKg, unit).toFixed(1)));
    const u = weightUnit(unit);

    const datasets: any[] = [
      {
        label: "Weight",
        data: weights,
        borderColor: NAVY,
        borderWidth: 2.5,
        backgroundColor: "rgba(29, 138, 144, 0.10)",
        fill: "start",
        tension: 0.3,
        pointRadius: entries.length > 40 ? 0 : 3,
        pointHoverRadius: 5,
        pointBackgroundColor: NAVY,
        order: 0,
      },
    ];

    if (targetKg) {
      const target = Number(showWeight(targetKg, unit).toFixed(1));
      const flat = entries.map(() => target);
      // red base line with white dashes on top = alternating rope floats
      datasets.push(
        { label: "Goal", data: flat, borderColor: ROPE_RED, borderWidth: 5, pointRadius: 0, fill: false, order: 2 },
        {
          label: "rope-white",
          data: flat,
          borderColor: "#ffffff",
          borderWidth: 3,
          borderDash: [7, 9],
          pointRadius: 0,
          fill: false,
          order: 1,
        }
      );
    }

    const chart = new Chart(canvasRef.current, {
      type: "line",
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false, // draw right away, no grow-in effect
        interaction: { mode: "index", intersect: false },
        scales: {
          x: {
            grid: { display: false },
            border: { color: "#c8d6dc" },
            ticks: { maxTicksLimit: 7, maxRotation: 0 },
          },
          y: {
            grid: { color: GRID },
            border: { display: false },
            ticks: { callback: (v) => v + " " + u, maxTicksLimit: 6 },
            grace: "5%",
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: NAVY,
            titleFont: { weight: 600 },
            padding: 10,
            cornerRadius: 8,
            displayColors: false,
            filter: (item) => item.dataset.label !== "rope-white",
            callbacks: { label: (item) => item.dataset.label + ": " + item.formattedValue + " " + u },
          },
        },
      },
    });

    // destroy the old chart when the data changes, otherwise chart.js
    // throws "Canvas is already in use"
    return () => chart.destroy();
  }, [entries, unit, targetKg]);

  if (entries.length === 0) {
    return (
      <div className="empty">
        <p>No weigh-ins yet.</p>
        <p className="empty-hint">Log your first weight and the chart starts here.</p>
      </div>
    );
  }

  return (
    <div className="chart-wrap" style={{ height }}>
      <canvas ref={canvasRef} role="img" aria-label="Weight over time chart"></canvas>
    </div>
  );
}
