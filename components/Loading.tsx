"use client";

// Grey placeholder blocks shown while data loads. After a few seconds we also
// explain the wait, because the first request wakes the database up (~15s).
import { useEffect, useState } from "react";

export default function Loading({ rows = 3 }: { rows?: number }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="loading" aria-busy="true" aria-live="polite">
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-strip" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton skeleton-block" />
      ))}
      <p className="loading-note">
        {slow
          ? "Waking up the database. The first load after a break can take about 15 seconds."
          : "Loading…"}
      </p>
    </div>
  );
}
