import { useMemo, useState } from 'react';
import { Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { formatCurrencyCompact } from '../utils/format';
import type { CaptureBasis, DisplayEntry, WealthHistoryData } from '../types/wealth';

interface MoversStripProps {
  entries: DisplayEntry[];
  history: WealthHistoryData | null;
  captureBasis: CaptureBasis;
  onSelectEntry: (entry: DisplayEntry) => void;
}

type WindowKey = '7d' | '14d' | '30d';

interface MoverItem {
  entry: DisplayEntry;
  deltaUsd: number;
  deltaPct: number;
  latestUsd: number;
  tickerLabel: string;
}

export function MoversStrip({
  entries,
  history,
  captureBasis,
  onSelectEntry,
}: MoversStripProps) {
  const [windowKey, setWindowKey] = useState<WindowKey>('7d');

  const { gainers, decliners, newEntrants, totalDeltaUsd, startDate, endDate } = useMemo(() => {
    const days = history?.days ?? [];
    if (days.length < 2) {
      return {
        gainers: [] as MoverItem[],
        decliners: [] as MoverItem[],
        newEntrants: [] as { entry: DisplayEntry; ticker: string }[],
        totalDeltaUsd: 0,
        startDate: '',
        endDate: '',
      };
    }

    const lookback = windowKey === '7d' ? 7 : windowKey === '14d' ? 14 : 30;
    const latestDay = days[days.length - 1];
    const compareIdx = Math.max(0, days.length - 1 - lookback);
    const baseDay = days[compareIdx];

    const isNw = captureBasis === 'netWorth';
    const totalDelta =
      ((isNw ? latestDay.totalFoundersCreatedNwB : latestDay.totalFoundersCreatedEqB) -
        (isNw ? baseDay.totalFoundersCreatedNwB : baseDay.totalFoundersCreatedEqB)) *
      1e9;

    const founderEntries = entries.filter((e) => e.isFounder);
    const seenKeys = new Set<string>();
    const movers: MoverItem[] = [];
    const entrants: { entry: DisplayEntry; ticker: string }[] = [];

    for (const entry of founderEntries) {
      const tickers = entry.attributions.map((a) => a.ticker).sort();
      const key = tickers.join(',');
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);

      // Detect newly added mega-cap entrants (>= $100B cap) that were absent at baseDay
      const isNewMajor =
        tickers.some((t) => !baseDay.companies[t] && Boolean(latestDay.companies[t])) &&
        entry.marketCapUsd >= 100e9;
      if (isNewMajor) {
        entrants.push({ entry, ticker: tickers.join(', ') });
      }

      let baseMcap = 0;
      let baseKept = 0;
      let latestMcap = 0;
      let latestKept = 0;
      let valid = true;

      for (const t of tickers) {
        const b = baseDay.companies[t];
        const l = latestDay.companies[t];
        if (!b || !l || b.mcapB <= 0 || l.mcapB <= 0) {
          valid = false;
          break;
        }
        baseMcap += b.mcapB * 1e9;
        baseKept += (isNw ? b.nwB : b.eqB) * 1e9;
        latestMcap += l.mcapB * 1e9;
        latestKept += (isNw ? l.nwB : l.eqB) * 1e9;
      }

      if (!valid || baseMcap <= 0) continue;

      const baseCreated = Math.max(0, baseMcap - Math.min(baseKept, baseMcap));
      const latestCreated = Math.max(0, latestMcap - Math.min(latestKept, latestMcap));
      if (baseCreated < 1e9) continue;

      const deltaUsd = latestCreated - baseCreated;
      const deltaPct = (deltaUsd / baseCreated) * 100;
      if (Math.abs(deltaUsd) < 500e6) continue;

      movers.push({
        entry,
        deltaUsd,
        deltaPct,
        latestUsd: latestCreated,
        tickerLabel: tickers.join(', '),
      });
    }

    const gainersList = movers
      .filter((m) => m.deltaUsd > 0)
      .sort((a, b) => b.deltaUsd - a.deltaUsd)
      .slice(0, 4);

    const declinersList = movers
      .filter((m) => m.deltaUsd < 0)
      .sort((a, b) => a.deltaUsd - b.deltaUsd)
      .slice(0, 4);

    return {
      gainers: gainersList,
      decliners: declinersList,
      newEntrants: entrants.sort((a, b) => b.entry.marketCapUsd - a.entry.marketCapUsd).slice(0, 3),
      totalDeltaUsd: totalDelta,
      startDate: baseDay.date,
      endDate: latestDay.date,
    };
  }, [entries, history, captureBasis, windowKey]);

  if (gainers.length === 0 && decliners.length === 0) return null;

  return (
    <section id="movers" className="border-b border-[#E5E5E0] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0B7A5C]">
              <span>
                Live Market Pulse · {startDate} → {endDate}
              </span>
              <span
                className={`rounded-xs px-1.5 py-0.5 font-mono text-[10px] tracking-normal ${
                  totalDeltaUsd >= 0
                    ? 'bg-[#0B7A5C]/10 text-[#075942]'
                    : 'bg-amber-50 text-[#B45309]'
                }`}
              >
                Index {totalDeltaUsd >= 0 ? '+' : ''}
                {formatCurrencyCompact(totalDeltaUsd)}
              </span>
            </div>
            <h3 className="mt-1 font-serif text-xl font-bold tracking-tight text-[#111111] sm:text-2xl">
              Biggest Public Wealth Movers
            </h3>
          </div>

          <div className="inline-flex rounded-sm border border-[#E5E5E0] bg-[#F8F7F4] p-0.5 text-xs font-mono">
            {(
              [
                { id: '7d', label: '7D' },
                { id: '14d', label: '14D' },
                { id: '30d', label: '30D' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setWindowKey(opt.id)}
                className={`rounded-xs px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                  windowKey === opt.id
                    ? 'bg-[#111111] text-white'
                    : 'text-[#5C5C58] hover:text-[#111111]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Notable New Mega-Cap Entrants Badge Strip */}
        {newEntrants.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 rounded-sm border border-[#0B7A5C]/25 bg-[#ECFDF5]/60 px-3.5 py-2 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-[10px] text-[#075942]">
              <Sparkles className="h-3 w-3" />
              New to Index ({windowKey.toUpperCase()}):
            </span>
            {newEntrants.map((item) => (
              <button
                key={item.entry.id}
                type="button"
                onClick={() => onSelectEntry(item.entry)}
                className="inline-flex items-center gap-1.5 rounded-sm border border-[#0B7A5C]/30 bg-white px-2 py-0.5 text-xs font-medium text-[#111111] hover:border-[#0B7A5C] hover:text-[#0B7A5C] transition-colors cursor-pointer"
              >
                <span className="font-serif font-bold">{item.entry.displayName}</span>
                <span className="font-mono text-[10px] text-[#5C5C58]">{item.ticker}</span>
                <span className="font-mono text-[11px] font-semibold text-[#0B7A5C]">
                  {formatCurrencyCompact(item.entry.marketCapUsd)}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {/* Top Gainers */}
          {gainers.length > 0 && (
            <div className="rounded-sm border border-[#0B7A5C]/25 bg-[#F8F7F4]/60 p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#075942]">
                <TrendingUp className="h-3.5 w-3.5 text-[#0B7A5C]" />
                Most Public Wealth Unlocked ({windowKey.toUpperCase()})
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {gainers.map((m) => (
                  <button
                    key={m.entry.id}
                    type="button"
                    onClick={() => onSelectEntry(m.entry)}
                    className="group flex flex-col justify-between rounded-sm border border-[#E5E5E0] bg-white p-3 text-left hover:border-[#0B7A5C] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif text-sm font-bold text-[#111111] group-hover:text-[#0B7A5C] truncate">
                        {m.entry.displayName}
                      </span>
                      <span className="rounded-xs border border-[#E5E5E0] bg-[#F8F7F4] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#111111] shrink-0">
                        {m.tickerLabel}
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between font-mono tabular-nums">
                      <span className="text-sm font-bold text-[#0B7A5C]">
                        +{formatCurrencyCompact(m.deltaUsd)}
                      </span>
                      <span className="text-[11px] font-semibold text-[#075942]">
                        ▲ +{m.deltaPct.toFixed(1)}%
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Top Decliners */}
          {decliners.length > 0 && (
            <div className="rounded-sm border border-[#E5E5E0] bg-[#F8F7F4]/60 p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#B45309]">
                <TrendingDown className="h-3.5 w-3.5 text-[#B45309]" />
                Largest Public Market Pullbacks ({windowKey.toUpperCase()})
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {decliners.map((m) => (
                  <button
                    key={m.entry.id}
                    type="button"
                    onClick={() => onSelectEntry(m.entry)}
                    className="group flex flex-col justify-between rounded-sm border border-[#E5E5E0] bg-white p-3 text-left hover:border-[#B45309] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif text-sm font-bold text-[#111111] group-hover:text-[#B45309] truncate">
                        {m.entry.displayName}
                      </span>
                      <span className="rounded-xs border border-[#E5E5E0] bg-[#F8F7F4] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#111111] shrink-0">
                        {m.tickerLabel}
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between font-mono tabular-nums">
                      <span className="text-sm font-bold text-[#B45309]">
                        {formatCurrencyCompact(m.deltaUsd)}
                      </span>
                      <span className="text-[11px] font-semibold text-[#B45309]">
                        ▼ {m.deltaPct.toFixed(1)}%
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
