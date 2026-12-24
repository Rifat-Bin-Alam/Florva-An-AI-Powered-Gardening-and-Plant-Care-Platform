import React, { useState } from 'react';
import { BarChart3 } from 'lucide-react';

function ChartEmptyState({ message = 'No data recorded for this period yet.' }) {
  return (
    <div className="h-44 flex flex-col items-center justify-center text-center px-4 rounded-xl bg-offwhite-100/70 dark:bg-night-900/50 border border-dashed border-charcoal-300 dark:border-night-700">
      <BarChart3 className="w-7 h-7 text-charcoal-400 dark:text-night-500 mb-1.5" />
      <p className="text-xs font-medium text-charcoal-600 dark:text-charcoal-400">{message}</p>
    </div>
  );
}

/**
 * Responsive SVG Line Chart with area gradient and hover tooltip.
 */
export function RevenueLineChart({
  data = [],
  valueKey = 'revenue',
  labelKey = 'period',
  formatValue = (v) => `৳${Number(v).toLocaleString()}`,
  emptyMessage = 'No revenue data available for the selected range.'
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data || data.length === 0) {
    return <ChartEmptyState message={emptyMessage} />;
  }

  const width = 560;
  const height = 210;
  const padX = 44;
  const padY = 24;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const values = data.map((d) => Number(d[valueKey]) || 0);
  const maxVal = Math.max(...values, 1);

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? padX + plotW / 2
        : padX + (idx / (data.length - 1)) * plotW;
    const y = padY + plotH - ((Number(d[valueKey]) || 0) / maxVal) * plotH;
    return { x, y, raw: d, val: Number(d[valueKey]) || 0, label: d[labelKey] };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath =
    points.length > 0
      ? `M ${points[0].x},${padY + plotH} L ${points
          .map((p) => `${p.x},${p.y}`)
          .join(' L ')} L ${points[points.length - 1].x},${padY + plotH} Z`
      : '';

  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="relative w-full">
      {hovered && (
        <div className="mb-2 inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-forest-900 text-white dark:bg-sage dark:text-night-950 text-[11px] font-semibold shadow-sm">
          <span>{hovered.label}:</span>
          <span>{formatValue(hovered.val)}</span>
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-48 overflow-visible"
        role="img"
        aria-label="Trend line chart"
      >
        <defs>
          <linearGradient id="florvaLineArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2e6f40" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#2e6f40" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.5, 1].map((ratio) => {
          const y = padY + plotH * (1 - ratio);
          const tickVal = Math.round(maxVal * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                className="stroke-charcoal-200 dark:stroke-night-700"
                strokeDasharray="3 3"
              />
              <text
                x={padX - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-charcoal-500 dark:fill-charcoal-400 text-[9px]"
              >
                {tickVal >= 1000 ? `${(tickVal / 1000).toFixed(1)}k` : tickVal}
              </text>
            </g>
          );
        })}

        {points.length > 1 && <path d={areaPath} fill="url(#florvaLineArea)" />}

        {points.length > 1 && (
          <polyline
            fill="none"
            stroke="#2e6f40"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />
        )}

        {points.map((p, idx) => (
          <g
            key={`${p.label}-${idx}`}
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            className="cursor-pointer"
          >
            <circle
              cx={p.x}
              cy={p.y}
              r={hoveredIdx === idx ? 5.5 : 3.5}
              className="fill-forest stroke-white dark:fill-sage dark:stroke-night-900"
              strokeWidth="2"
            />
            {(idx === 0 || idx === points.length - 1 || idx === Math.floor(points.length / 2)) && (
              <text
                x={p.x}
                y={height - 4}
                textAnchor="middle"
                className="fill-charcoal-600 dark:fill-charcoal-400 text-[9px]"
              >
                {p.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

/**
 * Responsive Vertical Bar Chart.
 */
export function PeriodBarChart({
  data = [],
  valueKey = 'orders',
  labelKey = 'period',
  formatValue = (v) => String(v),
  barColorClass = 'bg-forest dark:bg-sage',
  emptyMessage = 'No period data available yet.'
}) {
  if (!data || data.length === 0) {
    return <ChartEmptyState message={emptyMessage} />;
  }

  const maxVal = Math.max(...data.map((d) => Number(d[valueKey]) || 0), 1);
  const displayData = data.slice(-12);

  return (
    <div className="space-y-2">
      <div className="h-44 flex items-end gap-2 pt-4 px-2 border-b border-charcoal-200 dark:border-night-700">
        {displayData.map((d, idx) => {
          const val = Number(d[valueKey]) || 0;
          const pct = Math.max(4, Math.round((val / maxVal) * 100));
          return (
            <div
              key={`${d[labelKey]}-${idx}`}
              className="flex-1 flex flex-col items-center justify-end h-full group relative"
              title={`${d[labelKey]}: ${formatValue(val)}`}
            >
              <span className="text-[10px] font-bold text-charcoal-700 dark:text-charcoal-300 opacity-0 group-hover:opacity-100 transition-opacity mb-1 whitespace-nowrap">
                {formatValue(val)}
              </span>
              <div
                style={{ height: `${pct}%` }}
                className={`w-full max-w-[32px] rounded-t-md transition-all ${barColorClass} group-hover:opacity-85`}
              />
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-1 px-1">
        {displayData.map((d, idx) => (
          <span
            key={`lbl-${d[labelKey]}-${idx}`}
            className="flex-1 text-center text-[10px] text-charcoal-600 dark:text-charcoal-400 truncate"
          >
            {d[labelKey]}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Horizontal Rank Bar List for Top Products, Revenue by Product, or Payment Methods.
 */
export function HorizontalRankChart({
  items = [],
  labelKey = 'name',
  valueKey = 'revenue',
  subLabel = null,
  formatValue = (v) => `৳${Number(v).toLocaleString()}`,
  emptyMessage = 'No product sales recorded yet.'
}) {
  if (!items || items.length === 0) {
    return <ChartEmptyState message={emptyMessage} />;
  }

  const maxVal = Math.max(...items.map((i) => Number(i[valueKey]) || 0), 1);

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const val = Number(item[valueKey]) || 0;
        const pct = Math.max(4, Math.round((val / maxVal) * 100));
        return (
          <div key={`${item[labelKey]}-${idx}`} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-charcoal-900 dark:text-gray-100 truncate">
                {item[labelKey]}
                {subLabel && (
                  <span className="text-[11px] font-normal text-charcoal-500 dark:text-charcoal-400 ml-1.5">
                    ({subLabel(item)})
                  </span>
                )}
              </span>
              <span className="font-bold text-forest-900 dark:text-sage-300 shrink-0">
                {formatValue(val)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-offwhite-200 dark:bg-night-800 overflow-hidden">
              <div
                style={{ width: `${pct}%` }}
                className="h-full rounded-full bg-forest dark:bg-sage transition-all duration-300"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Segmented Distribution Bar with Legend for Order Statuses or Inventory Health.
 */
export function DistributionList({ segments = [], emptyMessage = 'No records yet.' }) {
  const total = segments.reduce((sum, s) => sum + (Number(s.count) || 0), 0);

  if (total === 0) {
    return <ChartEmptyState message={emptyMessage} />;
  }

  return (
    <div className="space-y-4">
      <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-offwhite-200 dark:bg-night-800">
        {segments
          .filter((s) => s.count > 0)
          .map((s) => (
            <div
              key={s.label}
              style={{ width: `${(s.count / total) * 100}%` }}
              className={`${s.colorClass} transition-all`}
              title={`${s.label}: ${s.count}`}
            />
          ))}
      </div>

      <div className="divide-y divide-charcoal-200/80 dark:divide-night-700 rounded-xl border border-charcoal-200 dark:border-night-700 bg-offwhite-100/60 dark:bg-night-900/50">
        {segments.map((s) => (
          <div
            key={s.label}
            className="px-3.5 py-2.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${s.colorClass}`} />
              <span className="text-xs font-semibold text-charcoal-800 dark:text-gray-200 capitalize whitespace-nowrap">
                {s.label}
              </span>
            </div>
            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-white dark:bg-night-800 border border-charcoal-200 dark:border-night-700 text-forest-900 dark:text-sage-300 tabular-nums shrink-0">
              {s.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
