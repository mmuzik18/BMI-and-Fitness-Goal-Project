"use client";

// Line chart of the user's weight over time using Chart.js.
// If there is a goal we also draw a dashed line at the target weight.
import { useEffect, useRef } from "react";
import Chart from "chart.js/auto";
import { showWeight, weightUnit, prettyDate } from "@/lib/units";
import type { WeightEntry } from "@/lib/client";

type Props = {
  entries: WeightEntry[];
  unit: string;
  targetKg?: number | null;
};

export default function WeightChart({ entries, unit, targetKg }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    const labels = entries.map((e) => prettyDate(e.entryDate));
    const weights = entries.map((e) => Number(showWeight(e.weightKg, unit).toFixed(1)));

    const datasets: any[] = [
      {
        label: "Weight (" + weightUnit(unit) + ")",
        data: weights,
        borderColor: "#2e8b57",
        backgroundColor: "rgba(46, 139, 87, 0.15)",
        fill: true,
        tension: 0.3,
        pointRadius: 4,
      },
    ];

    if (targetKg) {
      const target = Number(showWeight(targetKg, unit).toFixed(1));
      datasets.push({
        label: "Goal",
        data: entries.map(() => target),
        borderColor: "#e67e22",
        borderDash: [6, 6],
        pointRadius: 0,
        fill: false,
      });
    }

    const chart = new Chart(canvasRef.current, {
      type: "line",
      data: { labels: labels, datasets: datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "bottom" },
        },
      },
    });

    // destroy the old chart when the data changes, otherwise chart.js
    // throws "Canvas is already in use"
    return () => chart.destroy();
  }, [entries, unit, targetKg]);

  if (entries.length === 0) {
    return <p className="empty">No weight entries yet. Add one to see your chart.</p>;
  }

  return (
    <div style={{ height: "300px" }}>
      <canvas ref={canvasRef}></canvas>
    </div>
  );
}
