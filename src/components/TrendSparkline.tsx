import { useId, useMemo, useState } from 'react';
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

type RangeOption = '7d' | '14d' | '30d' | 'all';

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
  const [range, setRange] = useState<RangeOption>('all');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const visiblePoints = useMemo(() => {
    if (compact || range === 'all') return points;
    const count = range === '7d' ? 7 : range === '14d' ? 14 : 30;
    return points.length > count ? points.slice(-count) : points;
  }, [points, range, compact]);

  if (visiblePoints.length < 2) return null;

  const first = visiblePoints[0];
  const last = visiblePoints[visiblePoints.length - 1];
  const activePoint =
    hoverIdx != null && visiblePoints[hoverIdx] ? visiblePoints[hoverIdx] : last;
  const delta = activePoint.value - first.value;
  const deltaPct = first.value > 0 ? (delta / first.value) * 100 : 0;
  const isPositive = delta >= 0;

  const minVal = Math.min(...visiblePoints.map((p) => p.value));
  const maxVal = Math.max(...visiblePoints.map((p) => p.value));
  const span = Math.max(maxVal - minVal, maxVal * 0.02, 1);

  const width = compact ? 220 : 480;
  const height = compact ? 44 : 88;
  const padX = 6;
  const padY = 8;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = visiblePoints.map((p, idx) => {
    const x = padX + (idx / Math.max(visiblePoints.length - 1, 1)) * innerW;
    const y = padY + innerH - ((p.value - minVal) / span) * innerH;
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${height} L${coords[0].x.toFixed(1)},${height} Z`;
  const strokeColor = isPositive ? '#0B7A5C' : '#B45309';

  const activeCoord =
    hoverIdx != null && coords[hoverIdx] ? coords[hoverIdx] : coords[coords.length - 1];

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const idx = Math.round(ratio * (coords.length - 1));
    setHoverIdx(idx);
  };

  const ariaSummary = `${title}: from ${formatCurrencyCompact(first.value)} on ${formatShortDate(
    first.date,
  )} to ${formatCurrencyCompact(last.value)} on ${formatShortDate(last.date)} (${
    isPositive ? '+' : ''
  }${deltaPct.toFixed(1)}%)`;

  if (compact) {
    return (
      <div className="mt-2.5 border-t border-[#F0EFEA] pt-2">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-semibold uppercase tracking-wider text-[#5C5C58]">
            {hoverIdx != null ? formatShortDate(activePoint.date) : title}
          </span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              isPositive ? 'text-[#0B7A5C]' : 'text-[#B45309]'
            }`}
          >
            {hoverIdx != null
              ? formatCurrencyCompact(activePoint.value)
              : `${isPositive ? '+' : ''}${formatCurrencyCompact(delta)} (${
                  isPositive ? '+' : ''
                }${deltaPct.toFixed(1)}%)`}
          </span>
        </div>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="mt-1 h-9 w-full overflow-visible cursor-crosshair"
          role="img"
          aria-label={ariaSummary}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIdx(null)}
        >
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
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {hoverIdx != null && (
            <line
              x1={activeCoord.x}
              x2={activeCoord.x}
              y1={padY}
              y2={height}
              stroke={strokeColor}
              strokeOpacity="0.35"
              strokeDasharray="2 2"
            />
          )}
          <circle cx={activeCoord.x} cy={activeCoord.y} r="3" fill={strokeColor} />
        </svg>
        <div className="flex items-center justify-between font-mono text-[10px] text-[#787872]">
          <span>{formatShortDate(first.date)}</span>
          <span>{formatShortDate(last.date)}</span>
        </div>
      </div>
    );
  }

  const availableRanges: { id: RangeOption; label: string }[] = [
    ...(points.length >= 8 ? [{ id: '7d' as const, label: '7D' }] : []),
    ...(points.length >= 15 ? [{ id: '14d' as const, label: '14D' }] : []),
    ...(points.length >= 31 ? [{ id: '30d' as const, label: '30D' }] : []),
    { id: 'all', label: 'All' },
  ];

  return (
    <div className="rounded-sm border border-[#E5E5E0] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5C5C58]">
            {title}
          </div>
          {subtitle && <div className="mt-0.5 text-xs text-[#5C5C58]">{subtitle}</div>}
        </div>
        <div className="flex flex-col items-end gap-1.5">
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
          </div>
          {availableRanges.length > 1 && (
            <div className="inline-flex rounded-sm border border-[#E5E5E0] bg-[#F8F7F4] p-0.5 text-[10px] font-mono">
              {availableRanges.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setRange(opt.id);
                    setHoverIdx(null);
                  }}
                  className={`rounded-xs px-1.5 py-0.5 font-semibold transition-colors cursor-pointer ${
                    range === opt.id
                      ? 'bg-white text-[#111111] shadow-xs'
                      : 'text-[#5C5C58] hover:text-[#111111]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mt-3 h-22 w-full overflow-visible cursor-crosshair touch-none"
        role="img"
        aria-label={ariaSummary}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoverIdx(null)}
      >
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
        {hoverIdx != null && (
          <line
            x1={activeCoord.x}
            x2={activeCoord.x}
            y1={padY}
            y2={height}
            stroke={strokeColor}
            strokeOpacity="0.4"
            strokeDasharray="3 3"
          />
        )}
        <circle
          cx={coords[0].x}
          cy={coords[0].y}
          r="3"
          fill="#FFFFFF"
          stroke={strokeColor}
          strokeWidth="2"
        />
        <circle cx={activeCoord.x} cy={activeCoord.y} r="4" fill={strokeColor} stroke="#FFFFFF" strokeWidth="1.5" />
      </svg>

      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#5C5C58] tabular-nums">
        <span>
          {formatShortDate(first.date)}: <strong>{formatCurrencyCompact(first.value)}</strong>
        </span>
        <span>
          {hoverIdx != null ? `Selected (${formatShortDate(activePoint.date)})` : `Latest (${formatShortDate(last.date)})`}:{' '}
          <strong className="text-[#111111]">{formatCurrencyCompact(activePoint.value)}</strong>
        </span>
      </div>
    </div>
  );
}
