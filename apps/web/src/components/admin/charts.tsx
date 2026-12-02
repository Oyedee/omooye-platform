'use client';

import { useId, useState } from 'react';

/*
 * Small, dependency-free charts for the analytics page. Single-series only, so one hue
 * (navy-500) carries every mark and text stays in the text inks. Thin marks: columns at most
 * 24px wide with 4px rounded tops, square at the baseline; a recessive grid.
 */

const BAR = 'var(--navy-500)';
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

/** A headline number with its label and an optional note (stat tile). */
export function StatTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-surface-raised p-4">
      <span className="text-body-sm text-ink-muted">{label}</span>
      <span className="font-display text-headline font-semibold tabular-nums">{value}</span>
      {note && <span className="text-caption text-ink-muted">{note}</span>}
    </div>
  );
}

/** "Nice" axis maximum and three or four tick values. */
function ticks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const step = 10 ** Math.floor(Math.log10(max));
  const nice = [1, 2, 2.5, 5, 10].map((m) => m * step).find((s) => max / s <= 4) ?? step * 10;
  const top = Math.ceil(max / nice) * nice;
  return Array.from({ length: Math.round(top / nice) + 1 }, (_, i) => i * nice);
}

/**
 * Counts over time as columns, with a hover tooltip per column and a table view.
 * `points` come from the API with empty days already filled in.
 */
export function ColumnChart({
  points,
  label,
  bucket,
}: {
  points: { date: string; count: number }[];
  label: string;
  bucket: 'day' | 'week';
}) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const width = 720;
  const height = 220;
  const pad = { top: 12, right: 8, bottom: 28, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const max = Math.max(0, ...points.map((p) => p.count));
  const axis = ticks(max);
  const top = axis.at(-1)!;
  const slot = plotW / Math.max(points.length, 1);
  const barW = Math.min(24, Math.max(2, slot - 2)); // 2px surface gap between touching columns
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;
  const fmtDate = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
  const labelEvery = Math.ceil(points.length / 8);
  const total = points.reduce((sum, p) => sum + p.count, 0);
  const hovered = hover === null ? null : points[hover];

  return (
    <figure className="flex flex-col gap-2">
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full"
          role="img"
          aria-label={`${label}: ${total} in all, at most ${max} in one ${bucket}.`}
          onMouseLeave={() => setHover(null)}
        >
          {axis.map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="var(--border)"
                strokeWidth={1}
              />
              <text
                x={pad.left - 6}
                y={y(tick)}
                dy="0.32em"
                textAnchor="end"
                fontSize={11}
                fill="var(--ink-muted)"
              >
                {compact.format(tick)}
              </text>
            </g>
          ))}
          {points.map((p, i) => {
            const x = pad.left + i * slot + (slot - barW) / 2;
            const h = (p.count / top) * plotH;
            const r = Math.min(4, barW / 2, h);
            const base = pad.top + plotH;
            return (
              <g key={p.date}>
                {/* Hit target: the whole slot, taller than the mark */}
                <rect
                  x={pad.left + i * slot}
                  y={pad.top}
                  width={slot}
                  height={plotH}
                  fill={hover === i ? 'var(--surface-sky)' : 'transparent'}
                  onMouseEnter={() => setHover(i)}
                />
                {p.count > 0 && (
                  <path
                    pointerEvents="none"
                    fill={BAR}
                    d={`M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + barW - r} Q${x + barW},${base - h} ${x + barW},${base - h + r} V${base} Z`}
                  />
                )}
                {i % labelEvery === 0 && (
                  <text
                    x={pad.left + i * slot + slot / 2}
                    y={height - 8}
                    textAnchor="middle"
                    fontSize={11}
                    fill="var(--ink-muted)"
                  >
                    {fmtDate(p.date)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {hovered && hover !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 rounded-md bg-ink px-2 py-1 text-caption whitespace-nowrap text-white shadow-lift"
            style={{
              left: `${((pad.left + hover * slot + slot / 2) / width) * 100}%`,
              transform: 'translateX(-50%)',
            }}
          >
            {bucket === 'week' ? 'Week of ' : ''}
            {fmtDate(hovered.date)}: <strong>{hovered.count}</strong>
          </div>
        )}
      </div>
      <details>
        <summary className="cursor-pointer font-ui text-body-sm text-link">Show as a table</summary>
        <table className="mt-2 text-body-sm" aria-describedby={id}>
          <caption id={id} className="sr-only">
            {label}
          </caption>
          <thead>
            <tr>
              <th className="pr-6 text-left text-ink-muted">
                {bucket === 'week' ? 'Week of' : 'Day'}
              </th>
              <th className="text-right text-ink-muted">Count</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.date}>
                <td className="pr-6">{fmtDate(p.date)}</td>
                <td className="text-right tabular-nums">{p.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/**
 * Ranked horizontal bars, one row per part: name, bar and figure, bars on one baseline.
 * The figures are printed, so the bars need no tooltip. Keeps the given order when it matters
 * (price bands), otherwise pass rows largest first.
 */
export function BarList({
  rows,
  format = (n) => String(n),
  empty = 'Nothing in this period.',
}: {
  rows: { label: string; value: number; note?: string }[];
  format?: (n: number) => string;
  empty?: string;
}) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (!rows.length || max === 0) return <p className="text-body-sm text-ink-muted">{empty}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <li
          key={row.label}
          className="grid grid-cols-[minmax(7rem,10rem)_1fr_auto] items-center gap-3 text-body-sm"
        >
          <span className="truncate" title={row.label}>
            {row.label}
          </span>
          <span className="h-3 overflow-hidden" aria-hidden>
            <span
              className="block h-full rounded-r-[4px]"
              style={{
                width: `${(row.value / max) * 100}%`,
                minWidth: row.value > 0 ? 2 : 0,
                background: BAR,
              }}
            />
          </span>
          <span className="text-right tabular-nums">
            {format(row.value)}
            {row.note && <span className="ml-1 text-ink-muted">{row.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
