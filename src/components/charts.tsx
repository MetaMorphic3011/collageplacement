import { Badge } from './ui';
import { cx, TIER_STYLES, TIER_DOT } from '../lib/utils';
import { TIER_SHORT } from '../lib/types';
import type { Tier } from '../lib/types';

export function BarChart({
  data,
  color = 'teal',
}: {
  data: Array<{ label: string; placed: number; unplaced: number }>;
  color?: string;
}) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.placed, d.unplaced)));
  return (
    <div className="flex items-end justify-around gap-4 px-2 pt-2" style={{ minHeight: 220 }}>
      {data.map((d) => (
        <div key={d.label} className="flex flex-1 flex-col items-center gap-2">
          <div className="flex h-44 w-full max-w-14 items-end justify-center gap-1.5">
            <div
              className="w-5 rounded-t-md bg-maroon-700 transition-all duration-500"
              style={{ height: `${(d.placed / max) * 100}%`, minHeight: d.placed > 0 ? 6 : 2 }}
              title={`Placed: ${d.placed}`}
            />
            <div
              className="w-5 rounded-t-md bg-slate-200 transition-all duration-500"
              style={{ height: `${(d.unplaced / max) * 100}%`, minHeight: d.unplaced > 0 ? 6 : 2 }}
              title={`Unplaced: ${d.unplaced}`}
            />
          </div>
          <span className="truncate text-xs font-medium text-slate-600" title={d.label}>
            {d.label}
          </span>
          <span className="text-[11px] text-slate-400">
            {d.placed}P / {d.unplaced}U
          </span>
        </div>
      ))}
    </div>
  );
}

export function PieChart({
  data,
}: {
  data: Array<{ label: string; value: number; colorClass: string }>;
}) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  if (total === 0) {
    return <p className="py-14 text-center text-sm text-slate-400">No data yet.</p>;
  }

  const gradient = (() => {
    let acc = 0;
    const stops = data
      .filter((d) => d.value > 0)
      .map((d) => {
        const start = (acc / total) * 100;
        acc += d.value;
        const end = (acc / total) * 100;
        return `${d.colorClass} ${start}% ${end}%`;
      });
    return `conic-gradient(${stops.join(', ')})`;
  })();

  return (
    <div className="flex flex-col items-center gap-6 py-4 sm:flex-row sm:justify-around">
      <div
        className="h-44 w-44 rounded-full transition-all duration-500"
        style={{ background: gradient }}
        role="img"
        aria-label="Distribution chart"
      >
        <div className="flex h-full w-full items-center justify-center">
          <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-white shadow-inner">
            <span className="text-xl font-semibold text-slate-900">{total}</span>
            <span className="text-[11px] text-slate-400">total</span>
          </div>
        </div>
      </div>
      <ul className="space-y-2">
        {data.map((d) => (
          <li key={d.label} className="flex items-center gap-2.5 text-sm">
            <span className={cx('h-3 w-3 rounded-sm', d.colorClass)} />
            <span className="text-slate-600">{d.label}</span>
            <span className="font-medium text-slate-900">{d.value}</span>
            <span className="text-xs text-slate-400">({Math.round((d.value / total) * 100)}%)</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TierBadge({ tier }: { tier: Tier }) {
  return (
    <Badge className={TIER_STYLES[tier]}>
      <span className={cx('h-1.5 w-1.5 rounded-full', TIER_DOT[tier])} />
      {TIER_SHORT[tier]}
    </Badge>
  );
}
