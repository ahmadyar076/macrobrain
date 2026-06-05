"use client";

import { useEffect, useState } from "react";

export interface DayBar {
  label: string;
  calories: number;
  isToday: boolean;
}

/**
 * A 7-day calorie bar chart with a dashed target reference line.
 * Bars grow on mount; bars over target turn pink.
 */
export function WeekBarChart({
  data,
  target,
}: {
  data: DayBar[];
  target: number;
}) {
  const max = Math.max(target, ...data.map((d) => d.calories), 1);
  const targetPct = target > 0 ? (target / max) * 100 : 0;

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div>
      <div className="relative flex h-40 items-end justify-between gap-2">
        {target > 0 && (
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-brand/50"
            style={{ bottom: `${targetPct}%` }}
          >
            <span className="absolute -top-4 right-0 text-[10px] text-brand/70">
              {target.toLocaleString()} target
            </span>
          </div>
        )}

        {data.map((d, i) => {
          const over = target > 0 && d.calories > target;
          const height = mounted ? (d.calories / max) * 100 : 0;
          const barColor = over ? "var(--fat)" : "var(--brand)";
          return (
            <div
              key={i}
              className="flex-1 rounded-t-lg transition-[height] duration-700 ease-out"
              style={{
                height: `${height}%`,
                minHeight: d.calories > 0 ? "4px" : "0px",
                background: barColor,
                boxShadow: d.calories > 0 ? `0 0 12px ${barColor}66` : "none",
              }}
              title={`${d.calories.toLocaleString()} kcal`}
            />
          );
        })}
      </div>

      <div className="mt-2 flex justify-between gap-2">
        {data.map((d, i) => (
          <div
            key={i}
            className={`flex-1 text-center text-[10px] ${
              d.isToday ? "font-semibold text-foreground" : "text-muted"
            }`}
          >
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
}
