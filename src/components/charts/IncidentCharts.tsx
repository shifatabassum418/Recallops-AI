import { motion } from 'framer-motion';
import { useState } from 'react';
import {
  CategoryStat,
  DailyTrendPoint,
  SeverityStat,
} from '../../utils/analytics';
import { IncidentSeverity } from '../../types/incident';

/* -------------------------------------------------------------------------- */
/* 1. Incident Trends Interactive Line / Area Chart                           */
/* -------------------------------------------------------------------------- */
export function IncidentTrendsChart({
  data,
  height = 230,
}: {
  data: DailyTrendPoint[];
  height?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-[#B9ADC9]">
        No incident trend data for the selected filter.
      </div>
    );
  }

  const width = 620;
  const padLeft = 36;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxY = Math.max(3, ...data.map((d) => d.total));
  const getX = (index: number) =>
    data.length === 1
      ? padLeft + chartW / 2
      : padLeft + (index / (data.length - 1)) * chartW;
  const getY = (val: number) => padTop + chartH - (val / maxY) * chartH;

  const buildPolyline = (accessor: (d: DailyTrendPoint) => number) =>
    data.map((d, i) => `${getX(i)},${getY(accessor(d))}`).join(' ');

  const buildAreaPath = (accessor: (d: DailyTrendPoint) => number) => {
    const linePoints = data.map((d, i) => `${getX(i)},${getY(accessor(d))}`);
    const firstX = getX(0);
    const lastX = getX(data.length - 1);
    const baseY = padTop + chartH;
    return `M ${firstX},${baseY} L ${linePoints.join(' L ')} L ${lastX},${baseY} Z`;
  };

  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="relative w-full select-none">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#B9ADC9]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#9255E9]" />
            Total Incidents
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#42D6A0]" />
            Resolved
          </span>
        </div>
        {activePoint ? (
          <div className="rounded-lg border border-[#B995F5]/25 bg-[#171222]/95 px-2.5 py-1 font-mono text-[11px] text-[#F8F5FF]">
            {activePoint.label}: <span className="text-[#B995F5]">{activePoint.total} total</span> ·{' '}
            <span className="text-[#42D6A0]">{activePoint.resolved} resolved</span> ·{' '}
            <span className="text-[#D85BBD]">{activePoint.open} open</span>
          </div>
        ) : (
          <span className="text-[11px] text-[#B9ADC9]/80">Hover points to inspect daily counts</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        role="img"
        aria-label="Incident trends over time chart"
      >
        <defs>
          <linearGradient id="trendAreaTotal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9255E9" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#9255E9" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="trendAreaResolved" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#42D6A0" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#42D6A0" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((step) => {
          const y = padTop + chartH - step * chartH;
          const labelVal = Math.round(step * maxY);
          return (
            <g key={step}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="rgba(185, 149, 245, 0.1)"
                strokeDasharray="4 4"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#B9ADC9] font-mono text-[10px]"
              >
                {labelVal}
              </text>
            </g>
          );
        })}

        {/* Area fills */}
        <motion.path
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6 }}
          d={buildAreaPath((d) => d.total)}
          fill="url(#trendAreaTotal)"
        />
        <motion.path
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          d={buildAreaPath((d) => d.resolved)}
          fill="url(#trendAreaResolved)"
        />

        {/* Animated Lines */}
        <motion.polyline
          fill="none"
          stroke="#9255E9"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={buildPolyline((d) => d.total)}
          initial={{ pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.85, ease: 'easeOut' }}
        />
        <motion.polyline
          fill="none"
          stroke="#42D6A0"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="5 4"
          points={buildPolyline((d) => d.resolved)}
          initial={{ pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.85, delay: 0.12, ease: 'easeOut' }}
        />

        {/* Hover vertical guide */}
        {hoveredIdx !== null && (
          <line
            x1={getX(hoveredIdx)}
            y1={padTop}
            x2={getX(hoveredIdx)}
            y2={padTop + chartH}
            stroke="rgba(85, 214, 229, 0.45)"
            strokeWidth="1.2"
          />
        )}

        {/* Data points & X labels */}
        {data.map((d, i) => {
          const cx = getX(i);
          const cyTotal = getY(d.total);
          const cyResolved = getY(d.resolved);
          const isHovered = hoveredIdx === i;

          return (
            <g
              key={d.dateKey}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <rect
                x={cx - 18}
                y={padTop}
                width={36}
                height={chartH + 24}
                fill="transparent"
              />
              <circle
                cx={cx}
                cy={cyTotal}
                r={isHovered ? 5.5 : 3.5}
                fill={isHovered ? '#55D6E5' : '#B995F5'}
                stroke="#100D19"
                strokeWidth="2"
              />
              <circle
                cx={cx}
                cy={cyResolved}
                r={isHovered ? 4.5 : 3}
                fill="#42D6A0"
                stroke="#100D19"
                strokeWidth="1.5"
              />
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                className="fill-[#B9ADC9] font-mono text-[10px]"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Severity Distribution Interactive Donut Chart                           */
/* -------------------------------------------------------------------------- */
export function SeverityDonutChart({
  data,
  onSelectSeverity,
}: {
  data: SeverityStat[];
  onSelectSeverity?: (severity: IncidentSeverity) => void;
}) {
  const [active, setActive] = useState<IncidentSeverity | null>(null);
  const total = data.reduce((acc, s) => acc + s.count, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  const activeStat = active ? data.find((d) => d.severity === active) : null;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
        <svg viewBox="0 0 150 150" className="h-full w-full -rotate-90">
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="none"
            stroke="rgba(185, 149, 245, 0.1)"
            strokeWidth="18"
          />
          {data.map((item) => {
            const segmentLen = total > 0 ? (item.count / total) * circumference : 0;
            const dashArray = `${Math.max(0, segmentLen - 3)} ${circumference}`;
            const dashOffset = -cumulativeOffset;
            cumulativeOffset += segmentLen;
            const isActive = active === item.severity;

            return (
              <motion.circle
                key={item.severity}
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth={isActive ? 21 : 17}
                strokeLinecap="round"
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
                initial={{ opacity: 0 }}
                animate={{ opacity: active && !isActive ? 0.35 : 1 }}
                transition={{ duration: 0.35 }}
                className="cursor-pointer transition-all"
                onMouseEnter={() => setActive(item.severity)}
                onMouseLeave={() => setActive(null)}
                onClick={() => onSelectSeverity?.(item.severity)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-2xl font-bold text-[#F8F5FF]">
            {activeStat ? activeStat.count : total}
          </span>
          <span className="text-[11px] font-medium text-[#B9ADC9]">
            {activeStat ? activeStat.severity : 'Total'}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5">
        {data.map((item) => {
          const isActive = active === item.severity;
          return (
            <button
              key={item.severity}
              type="button"
              onMouseEnter={() => setActive(item.severity)}
              onMouseLeave={() => setActive(null)}
              onClick={() => onSelectSeverity?.(item.severity)}
              className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                isActive
                  ? 'border-[#B995F5]/45 bg-[#2B2140]/90'
                  : 'border-[#B995F5]/10 bg-[#171222]/60 hover:border-[#B995F5]/25'
              }`}
            >
              <span className="flex items-center gap-2 font-medium text-[#F8F5FF]">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.severity}
              </span>
              <span className="font-mono text-[#B9ADC9]">
                <strong className="text-[#F8F5FF]">{item.count}</strong> ({item.percentage}%)
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Category Breakdown Animated Horizontal Bar Chart                        */
/* -------------------------------------------------------------------------- */
export function CategoryBreakdownChart({
  data,
  onSelectCategory,
}: {
  data: CategoryStat[];
  onSelectCategory?: (category: CategoryStat['category']) => void;
}) {
  const maxVal = Math.max(1, ...data.map((d) => d.total));

  return (
    <div className="space-y-3">
      {data.map((item, idx) => {
        const totalPct = (item.total / maxVal) * 100;
        const resolvedPct = item.total > 0 ? (item.resolved / item.total) * 100 : 0;

        return (
          <button
            key={item.category}
            type="button"
            onClick={() => onSelectCategory?.(item.category)}
            className="group block w-full rounded-xl border border-transparent p-1.5 text-left transition-colors hover:border-[#B995F5]/20 hover:bg-[#2B2140]/45"
          >
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-[#F8F5FF] group-hover:text-[#B995F5]">
                {item.category}
              </span>
              <span className="font-mono text-[11px] text-[#B9ADC9]">
                <span className="text-[#42D6A0]">{item.resolved} resolved</span> ·{' '}
                <span className="text-[#D85BBD]">{item.open} active</span> ·{' '}
                <strong className="text-[#F8F5FF]">{item.total}</strong>
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#171222]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${totalPct}%` }}
                transition={{ duration: 0.55, delay: idx * 0.05, ease: 'easeOut' }}
                className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#9255E9] to-[#D85BBD]"
              >
                <div
                  className="h-full bg-[#42D6A0]/85 transition-all"
                  style={{ width: `${resolvedPct}%` }}
                />
              </motion.div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
