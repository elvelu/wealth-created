import { useEffect, useMemo, useRef } from 'react';
import { Scale, X, ArrowRightLeft } from 'lucide-react';
import {
  formatCurrencyCompact,
  formatEmployees,
  formatMultiplier,
  formatPercent,
  getEntryKept,
  getEntryMultiplier,
  getEntryRank,
  getEntryRankDelta,
  getEntryWealthCreated,
} from '../utils/format';
import type { CaptureBasis, DisplayEntry, WealthHistoryData } from '../types/wealth';

interface CompareModalProps {
  open: boolean;
  entries: DisplayEntry[];
  leftId: string;
  rightId: string;
  onChangeLeft: (id: string) => void;
  onChangeRight: (id: string) => void;
  captureBasis: CaptureBasis;
  history: WealthHistoryData | null;
  onClose: () => void;
}

const PRESETS: { label: string; leftMatch: string; rightMatch: string }[] = [
  { label: 'Bezos vs. Gates', leftMatch: 'jeff-bezos', rightMatch: 'bill-gates' },
  { label: 'Huang vs. Musk', leftMatch: 'jensen-huang', rightMatch: 'elon-musk' },
  { label: 'Alphabet vs. Amazon', leftMatch: 'GOOGL', rightMatch: 'AMZN' },
  { label: 'Anthropic vs. Meta', leftMatch: 'ANT', rightMatch: 'META' },
];

function DualSparkline({
  leftEntry,
  rightEntry,
  history,
  captureBasis,
}: {
  leftEntry: DisplayEntry;
  rightEntry: DisplayEntry;
  history: WealthHistoryData | null;
  captureBasis: CaptureBasis;
}) {
  const series = useMemo(() => {
    if (!history?.days.length || !leftEntry.isFounder || !rightEntry.isFounder) return null;
    const isNw = captureBasis === 'netWorth';
    const leftTickers = leftEntry.attributions.map((a) => a.ticker);
    const rightTickers = rightEntry.attributions.map((a) => a.ticker);

    const calc = (day: WealthHistoryData['days'][number], tickers: string[]) => {
      let mcap = 0;
      let kept = 0;
      let found = false;
      for (const t of tickers) {
        const c = day.companies[t];
        if (c) {
          found = true;
          mcap += c.mcapB * 1e9;
          kept += (isNw ? c.nwB : c.eqB) * 1e9;
        }
      }
      return found && mcap > 0 ? Math.max(0, mcap - Math.min(kept, mcap)) : null;
    };

    const pts: { date: string; left: number; right: number }[] = [];
    for (const day of history.days) {
      const lv = calc(day, leftTickers);
      const rv = calc(day, rightTickers);
      if (lv != null && rv != null) {
        pts.push({ date: day.date, left: lv, right: rv });
      }
    }
    return pts.length >= 2 ? pts : null;
  }, [leftEntry, rightEntry, history, captureBasis]);

  if (!series) return null;

  const width = 560;
  const height = 110;
  const padX = 8;
  const padY = 10;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const allVals = series.flatMap((p) => [p.left, p.right]);
  const minVal = Math.min(...allVals);
  const maxVal = Math.max(...allVals);
  const span = Math.max(maxVal - minVal, maxVal * 0.05, 1);

  const toPath = (getter: (p: NonNullable<typeof series>[number]) => number) =>
    series
      .map((p, idx) => {
        const x = padX + (idx / Math.max(series.length - 1, 1)) * innerW;
        const y = padY + innerH - ((getter(p) - minVal) / span) * innerH;
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="rounded-sm border border-[#E5E5E0] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold uppercase tracking-wider text-[#5C5C58]">
          Shared Daily Trend ({series[0].date} → {series[series.length - 1].date})
        </span>
        <div className="flex items-center gap-3 font-medium">
          <span className="inline-flex items-center gap-1.5 text-[#0B7A5C]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#0B7A5C]" />
            {leftEntry.displayName}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#B45309]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#B45309]" />
            {rightEntry.displayName}
          </span>
        </div>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mt-2.5 h-24 w-full overflow-visible"
        role="img"
        aria-label={`Historical comparison between ${leftEntry.displayName} and ${rightEntry.displayName}`}
      >
        <path
          d={toPath((p) => p.left)}
          fill="none"
          stroke="#0B7A5C"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={toPath((p) => p.right)}
          fill="none"
          stroke="#B45309"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="6 3"
        />
      </svg>
    </div>
  );
}

export function CompareModal({
  open,
  entries,
  leftId,
  rightId,
  onChangeLeft,
  onChangeRight,
  captureBasis,
  history,
  onClose,
}: CompareModalProps) {
  const modalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modalRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const sortedOptions = useMemo(
    () =>
      [...entries].sort(
        (a, b) => getEntryWealthCreated(b, captureBasis) - getEntryWealthCreated(a, captureBasis),
      ),
    [entries, captureBasis],
  );

  if (!open || sortedOptions.length < 2) return null;

  const left = sortedOptions.find((e) => e.id === leftId) ?? sortedOptions[0];
  const right =
    sortedOptions.find((e) => e.id === rightId && e.id !== left.id) ??
    sortedOptions.find((e) => e.id !== left.id) ??
    sortedOptions[1];

  const applyPreset = (leftMatch: string, rightMatch: string) => {
    const find = (q: string) =>
      sortedOptions.find(
        (e) =>
          e.id === q ||
          e.members.some((m) => m.uri === q) ||
          e.attributions.some((a) => a.ticker === q),
      );
    const l = find(leftMatch);
    const r = find(rightMatch);
    if (l) onChangeLeft(l.id);
    if (r) onChangeRight(r.id);
  };

  const rows: {
    label: string;
    leftVal: number;
    rightVal: number;
    leftFmt: string;
    rightFmt: string;
    higherWins?: boolean;
  }[] = [
    {
      label: 'Public Wealth Created',
      leftVal: getEntryWealthCreated(left, captureBasis),
      rightVal: getEntryWealthCreated(right, captureBasis),
      leftFmt: formatCurrencyCompact(getEntryWealthCreated(left, captureBasis)),
      rightFmt: formatCurrencyCompact(getEntryWealthCreated(right, captureBasis)),
      higherWins: true,
    },
    {
      label: captureBasis === 'netWorth' ? 'Net Worth Kept' : 'Direct Equity Kept',
      leftVal: getEntryKept(left, captureBasis),
      rightVal: getEntryKept(right, captureBasis),
      leftFmt: formatCurrencyCompact(getEntryKept(left, captureBasis)),
      rightFmt: formatCurrencyCompact(getEntryKept(right, captureBasis)),
    },
    {
      label: 'Wealth Multiplier (per $1 kept)',
      leftVal: getEntryMultiplier(left, captureBasis),
      rightVal: getEntryMultiplier(right, captureBasis),
      leftFmt: formatMultiplier(getEntryMultiplier(left, captureBasis)),
      rightFmt: formatMultiplier(getEntryMultiplier(right, captureBasis)),
      higherWins: true,
    },
    {
      label: 'Share Unlocked for Others',
      leftVal:
        left.marketCapUsd > 0
          ? (getEntryWealthCreated(left, captureBasis) /
              (getEntryWealthCreated(left, captureBasis) + getEntryKept(left, captureBasis))) *
            100
          : 0,
      rightVal:
        right.marketCapUsd > 0
          ? (getEntryWealthCreated(right, captureBasis) /
              (getEntryWealthCreated(right, captureBasis) + getEntryKept(right, captureBasis))) *
            100
          : 0,
      leftFmt: formatPercent(
        (getEntryWealthCreated(left, captureBasis) /
          Math.max(
            getEntryWealthCreated(left, captureBasis) + getEntryKept(left, captureBasis),
            1,
          )) *
          100,
      ),
      rightFmt: formatPercent(
        (getEntryWealthCreated(right, captureBasis) /
          Math.max(
            getEntryWealthCreated(right, captureBasis) + getEntryKept(right, captureBasis),
            1,
          )) *
          100,
      ),
      higherWins: true,
    },
    {
      label: 'Direct Employees',
      leftVal: left.totalEmployees,
      rightVal: right.totalEmployees,
      leftFmt: formatEmployees(left.totalEmployees),
      rightFmt: formatEmployees(right.totalEmployees),
      higherWins: true,
    },
    {
      label: 'Annual Revenue (TTM)',
      leftVal: left.totalRevenueUsd,
      rightVal: right.totalRevenueUsd,
      leftFmt: formatCurrencyCompact(left.totalRevenueUsd),
      rightFmt: formatCurrencyCompact(right.totalRevenueUsd),
      higherWins: true,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Compare Builders Side-by-Side"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-sm border border-[#111111] bg-[#F8F7F4] shadow-2xl focus:outline-none"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E5E5E0] bg-white px-5 py-4">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#0B7A5C]" />
            <h2 className="font-serif text-lg font-bold text-[#111111]">
              Side-by-Side Builder Comparison
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-sm border border-[#E5E5E0] p-1.5 text-[#5C5C58] hover:border-[#111111] hover:text-[#111111] cursor-pointer"
            aria-label="Close comparison modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C5C58] mr-1">
              Matchups:
            </span>
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p.leftMatch, p.rightMatch)}
                className="rounded-full border border-[#D4D4CE] bg-white px-2.5 py-1 text-xs font-medium text-[#111111] hover:border-[#0B7A5C] hover:text-[#0B7A5C] transition-colors cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Selectors */}
          <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
            <div className="rounded-sm border border-[#0B7A5C]/40 bg-white p-3">
              <label
                htmlFor="compare-left"
                className="block text-[10px] font-semibold uppercase tracking-wider text-[#0B7A5C]"
              >
                Builder A
              </label>
              <select
                id="compare-left"
                value={left.id}
                onChange={(e) => onChangeLeft(e.target.value)}
                className="mt-1 w-full rounded-sm border border-[#D4D4CE] bg-[#F8F7F4] px-2.5 py-1.5 text-sm font-semibold text-[#111111] focus:border-[#0B7A5C] focus:outline-none"
              >
                {sortedOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    #{getEntryRank(opt, captureBasis)} {opt.displayName} (
                    {opt.attributions.map((a) => a.ticker).join('/')})
                  </option>
                ))}
              </select>
              <div className="mt-1.5 font-mono text-[11px] text-[#5C5C58]">
                Rank #{getEntryRank(left, captureBasis)} · Forbes #{left.forbesRank} (
                {getEntryRankDelta(left, captureBasis) >= 0 ? '▲+' : '▼'}
                {getEntryRankDelta(left, captureBasis)})
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onChangeLeft(right.id);
                onChangeRight(left.id);
              }}
              className="mx-auto inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#D4D4CE] bg-white text-[#5C5C58] hover:border-[#111111] hover:text-[#111111] cursor-pointer"
              aria-label="Swap builders"
              title="Swap builders"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
            </button>

            <div className="rounded-sm border border-[#B45309]/40 bg-white p-3">
              <label
                htmlFor="compare-right"
                className="block text-[10px] font-semibold uppercase tracking-wider text-[#B45309]"
              >
                Builder B
              </label>
              <select
                id="compare-right"
                value={right.id}
                onChange={(e) => onChangeRight(e.target.value)}
                className="mt-1 w-full rounded-sm border border-[#D4D4CE] bg-[#F8F7F4] px-2.5 py-1.5 text-sm font-semibold text-[#111111] focus:border-[#B45309] focus:outline-none"
              >
                {sortedOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    #{getEntryRank(opt, captureBasis)} {opt.displayName} (
                    {opt.attributions.map((a) => a.ticker).join('/')})
                  </option>
                ))}
              </select>
              <div className="mt-1.5 font-mono text-[11px] text-[#5C5C58]">
                Rank #{getEntryRank(right, captureBasis)} · Forbes #{right.forbesRank} (
                {getEntryRankDelta(right, captureBasis) >= 0 ? '▲+' : '▼'}
                {getEntryRankDelta(right, captureBasis)})
              </div>
            </div>
          </div>

          {/* Metric Comparison Rows */}
          <div className="divide-y divide-[#E5E5E0] rounded-sm border border-[#E5E5E0] bg-white">
            {rows.map((row) => {
              const maxVal = Math.max(row.leftVal, row.rightVal, 1);
              const leftPct = (row.leftVal / maxVal) * 100;
              const rightPct = (row.rightVal / maxVal) * 100;
              const leftLeads = row.higherWins && row.leftVal > row.rightVal;
              const rightLeads = row.higherWins && row.rightVal > row.leftVal;

              return (
                <div key={row.label} className="p-3.5">
                  <div className="grid grid-cols-3 items-baseline gap-2 font-mono text-sm tabular-nums">
                    <div
                      className={`font-bold ${leftLeads ? 'text-[#0B7A5C]' : 'text-[#111111]'}`}
                    >
                      {row.leftFmt}
                    </div>
                    <div className="text-center font-sans text-[11px] font-semibold uppercase tracking-wider text-[#5C5C58]">
                      {row.label}
                    </div>
                    <div
                      className={`text-right font-bold ${
                        rightLeads ? 'text-[#B45309]' : 'text-[#111111]'
                      }`}
                    >
                      {row.rightFmt}
                    </div>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div className="flex justify-end h-2 rounded-xs bg-[#EAEAE4] overflow-hidden">
                      <div
                        className="h-full bg-[#0B7A5C]"
                        style={{ width: `${Math.max(leftPct, row.leftVal > 0 ? 3 : 0)}%` }}
                      />
                    </div>
                    <div className="flex justify-start h-2 rounded-xs bg-[#EAEAE4] overflow-hidden">
                      <div
                        className="h-full bg-[#B45309]"
                        style={{ width: `${Math.max(rightPct, row.rightVal > 0 ? 3 : 0)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Dual Historical Sparkline */}
          <DualSparkline
            leftEntry={left}
            rightEntry={right}
            history={history}
            captureBasis={captureBasis}
          />
        </div>
      </div>
    </div>
  );
}
