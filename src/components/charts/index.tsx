import React, { useState } from 'react';
import type {
  CategoryBreakdownItem,
  DayScoreSummary,
  TimeOfDayBucket,
  WeekdayPerformance,
} from '../../lib/scoring';
import { formatShortDate } from '../../lib/dates';

export function ProgressRing({
  percentage,
  size = 112,
  strokeWidth = 9,
  pulse = false,
  children,
}: {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  pulse?: boolean;
  children?: React.ReactNode;
}) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${
        pulse ? 'ring-completion-pulse' : ''
      }`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent-soft)"
          strokeOpacity={0.35}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent-deep)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
      </svg>
      {children && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {children}
        </div>
      )}
    </div>
  );
}

export function ConsistencyTrendChart({
  series,
  height = 176,
}: {
  series: DayScoreSummary[];
  height?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const validPoints = series
    .map((d, idx) => ({ ...d, idx }))
    .filter((d) => d.rate !== null);

  if (validPoints.length < 2) {
    return (
      <div className="flex h-36 items-center justify-center rounded-[12px] bg-[var(--bg-soft)] px-4 text-center text-[13px] text-[var(--text-muted)]">
        Log at least two scheduled days in this window to display a trend line.
      </div>
    );
  }

  const w = 520;
  const h = height;
  const padL = 32;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxIdx = Math.max(1, series.length - 1);
  const coords = validPoints.map((pt) => {
    const x = padL + (pt.idx / maxIdx) * plotW;
    const y = padT + plotH - ((pt.rate ?? 0) / 100) * plotH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
    padT + plotH
  ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const activePoint =
    hoveredIdx !== null
      ? coords.find((c) => c.idx === hoveredIdx) ?? coords[coords.length - 1]
      : coords[coords.length - 1];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)]">
        <span>
          {activePoint
            ? `${formatShortDate(activePoint.date)}: ${activePoint.rate}% (${activePoint.completed}/${activePoint.eligible})`
            : 'Daily completion rate'}
        </span>
        <span className="tabular-nums">0% – 100%</span>
      </div>
      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="Daily consistency trend chart"
        >
          <defs>
            <linearGradient id="becomingTrendGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 50, 100].map((tick) => {
            const y = padT + plotH - (tick / 100) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray={tick === 0 ? undefined : '3 4'}
                />
                <text
                  x={padL - 6}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--text-muted)"
                  className="tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="url(#becomingTrendGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="var(--accent-deep)"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {coords.map((pt) => {
            const isSelected = activePoint?.idx === pt.idx;
            return (
              <g key={pt.date}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 4.5 : coords.length > 35 ? 2 : 3}
                  fill={isSelected ? 'var(--accent-deep)' : 'var(--card)'}
                  stroke="var(--accent-deep)"
                  strokeWidth="1.75"
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={12}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(pt.idx)}
                  onClick={() => setHoveredIdx(pt.idx)}
                />
              </g>
            );
          })}

          <text
            x={padL}
            y={h - 6}
            fontSize="10"
            fill="var(--text-muted)"
          >
            {formatShortDate(coords[0].date)}
          </text>
          <text
            x={w - padR}
            y={h - 6}
            textAnchor="end"
            fontSize="10"
            fill="var(--text-muted)"
          >
            {formatShortDate(coords[coords.length - 1].date)}
          </text>
        </svg>
      </div>
    </div>
  );
}

export function WeekdayBarsChart({
  data,
}: {
  data: WeekdayPerformance[];
}) {
  const hasAny = data.some((d) => d.eligible > 0);
  if (!hasAny) {
    return (
      <div className="flex h-32 items-center justify-center rounded-[12px] bg-[var(--bg-soft)] text-[13px] text-[var(--text-muted)]">
        No weekday data in this window yet.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-7 items-end gap-2 pt-4">
      {data.map((d) => {
        const pct = d.rate ?? 0;
        const barHeight = d.rate === null ? 6 : Math.max(10, Math.round((pct / 100) * 88));
        return (
          <div
            key={d.weekday}
            className="flex flex-col items-center gap-1.5"
            title={
              d.rate !== null
                ? `${d.label}: ${d.rate}% (${d.completed}/${d.eligible})`
                : `${d.label}: no scheduled habits`
            }
          >
            <span className="text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
              {d.rate !== null ? `${d.rate}%` : '—'}
            </span>
            <div className="flex h-24 w-full max-w-[32px] items-end justify-center rounded-[8px] bg-[var(--bg-soft)] p-1">
              <div
                className="w-full rounded-[5px] transition-all duration-300"
                style={{
                  height: `${barHeight}%`,
                  backgroundColor:
                    d.rate === null
                      ? 'var(--border)'
                      : pct >= 75
                        ? 'var(--accent-deep)'
                        : 'var(--accent)',
                }}
              />
            </div>
            <span className="text-[12px] font-medium text-[var(--text)]">
              {d.label.slice(0, 2)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function CategorySplitBars({
  items,
}: {
  items: CategoryBreakdownItem[];
}) {
  if (items.length === 0) {
    return (
      <p className="text-[13px] text-[var(--text-muted)]">
        Complete or schedule habits to see category distribution.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => {
        const pct = item.rate ?? 0;
        return (
          <div key={item.categoryName} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 text-[13px]">
              <span className="truncate font-medium text-[var(--text)]">
                {item.categoryName}
              </span>
              <span className="shrink-0 tabular-nums text-[var(--text-muted)]">
                {item.completed}/{item.eligible} · {pct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
              <div
                className="h-full rounded-full bg-[var(--accent-deep)] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function TimeOfDayBars({ buckets }: { buckets: TimeOfDayBucket[] }) {
  const total = buckets.reduce((a, b) => a + b.count, 0);
  if (total === 0) {
    return (
      <p className="text-[13px] text-[var(--text-muted)]">
        Completion timestamps will appear here once you check off habits.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {buckets.map((b) => (
        <div key={b.key} className="becoming-tile flex flex-col gap-1 p-3">
          <span className="text-[12px] font-medium text-[var(--text)]">
            {b.label}
          </span>
          <span className="font-display text-[20px] font-semibold tabular-nums text-[var(--accent-deep)]">
            {b.percentage}%
          </span>
          <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
            {b.count} logged · {b.rangeLabel}
          </span>
        </div>
      ))}
    </div>
  );
}
