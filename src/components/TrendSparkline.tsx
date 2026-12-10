import { useId } from 'react';
import { formatCurrencyCompact } from '../utils/format';

export interface SparklinePoint {
  date: string;
  value: number;
}

interface TrendSparklineProps {
  points: SparklinePoint[];
  title: string;
  subtitle?: string;
  compact?: boolean;
}

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function TrendSparkline({
  points,
  title,
  subtitle,
  compact = false,
}: TrendSparklineProps) {
  const gradId = useId();
  if (points.length < 2) return null;

  const first = points[0];
  const last = points[points.length - 1];
  const delta = last.value - first.value;
  const deltaPct = first.value > 0 ? (delta / first.value) * 100 : 0;
  const isPositive = delta >= 0;

  const minVal = Math.min(...points.map((p) => p.value));
  const maxVal = Math.max(...points.map((p) => p.value));
  const span = Math.max(maxVal - minVal, maxVal * 0.02, 1);

  const width = compact ? 220 : 480;
  const height = compact ? 44 : 84;
  const padX = 4;
  const padY = 6;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = points.map((p, idx) => {
    const x = padX + (idx / Math.max(points.length - 1, 1)) * innerW;
    const y = padY + innerH - ((p.value - minVal) / span) * innerH;
    return { x, y, ...p };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${height} L${coords[0].x.toFixed(1)},${height} Z`;
  const strokeColor = isPositive ? '#0B7A5C' : '#B45309';

  if (compact) {
    return (
      <div className="mt-2.5 border-t border-[#F0EFEA] pt-2">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-semibold uppercase tracking-wider text-[#5C5C58]">{title}</span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              isPositive ? 'text-[#0B7A5C]' : 'text-[#B45309]'
            }`}
          >
            {isPositive ? '+' : ''}
            {formatCurrencyCompact(delta)} ({isPositive ? '+' : ''}
            {deltaPct.toFixed(1)}%)
          </span>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="mt-1 h-9 w-full overflow-visible">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
            </linearGradient>
          </defs>
          <path d={areaPath} fill={`url(#${gradId})`} />
          <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle
            cx={coords[coords.length - 1].x}
            cy={coords[coords.length - 1].y}
            r="3"
            fill={strokeColor}
          />
        </svg>
        <div className="flex items-center justify-between font-mono text-[10px] text-[#787872]">
          <span>{formatShortDate(first.date)}</span>
          <span>{formatShortDate(last.date)}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-sm border border-[#E5E5E0] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5C5C58]">
            {title}
          </div>
          {subtitle && <div className="mt-0.5 text-xs text-[#5C5C58]">{subtitle}</div>}
        </div>
        <div className="text-right font-mono tabular-nums">
          <span
            className={`inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-bold ${
              isPositive
                ? 'bg-[#0B7A5C]/10 text-[#075942]'
                : 'bg-amber-50 text-[#B45309]'
            }`}
          >
            {isPositive ? '▲ +' : '▼ '}
            {formatCurrencyCompact(delta)} ({isPositive ? '+' : ''}
            {deltaPct.toFixed(1)}%)
          </span>
          <div className="mt-0.5 text-[10px] text-[#787872]">
            {formatShortDate(first.date)} → {formatShortDate(last.date)} ({points.length}d)
          </div>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 h-20 w-full overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={coords[0].x} cy={coords[0].y} r="3" fill="#FFFFFF" stroke={strokeColor} strokeWidth="2" />
        <circle
          cx={coords[coords.length - 1].x}
          cy={coords[coords.length - 1].y}
          r="3.5"
          fill={strokeColor}
        />
      </svg>

      <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-[#5C5C58] tabular-nums">
        <span>
          {formatShortDate(first.date)}: <strong>{formatCurrencyCompact(first.value)}</strong>
        </span>
        <span>
          Latest ({formatShortDate(last.date)}):{' '}
          <strong className="text-[#111111]">{formatCurrencyCompact(last.value)}</strong>
        </span>
      </div>
    </div>
  );
}
