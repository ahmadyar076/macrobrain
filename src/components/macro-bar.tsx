"use client";

import { useEffect, useState } from "react";

/**
 * A premium animated linear macro progress bar with a soft color glow.
 * Fills on mount; turns to its own color over target.
 */
export function MacroBar({
  label,
  value,
  max,
  color,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
}) {
  const pct = max > 0 ? Math.min(value / max, 1) : 0;
  const over = max > 0 && value > max;

  const [width, setWidth] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setWidth(pct * 100));
    return () => cancelAnimationFrame(frame);
  }, [pct]);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-muted">{label}</span>
        <span className="tabular-nums text-muted">
          <span className="font-semibold" style={{ color }}>
            {value}
          </span>{" "}
          / {max}g
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className="h-full rounded-full transition-[width] duration-1000 ease-out"
          style={{
            width: `${width}%`,
            background: color,
            boxShadow: `0 0 12px ${color}66`,
          }}
        />
      </div>
      {over && (
        <p className="mt-1 text-right text-[10px] font-medium" style={{ color }}>
          {value - max}g over
        </p>
      )}
    </div>
  );
}
