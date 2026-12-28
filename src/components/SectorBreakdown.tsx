import { useMemo } from 'react';
import { formatCurrencyCompact, formatPercent } from '../utils/format';
import type { CaptureBasis, DisplayEntry } from '../types/wealth';

interface SectorBreakdownProps {
  entries: DisplayEntry[];
  captureBasis: CaptureBasis;
  selectedSector: string;
  onSelectSector: (sector: string) => void;
}

const SECTOR_COLORS = [
  '#0B7A5C',
  '#111111',
  '#0F766E',
  '#B45309',
  '#475569',
  '#64748B',
  '#94A3B8',
];

export function SectorBreakdown({
  entries,
  captureBasis,
  selectedSector,
  onSelectSector,
}: SectorBreakdownProps) {
  const { buckets, total } = useMemo(() => {
    const companySector = new Map<string, { sector: string; mcap: number; kept: number }>();

    for (const entry of entries) {
      const entryKept =
        captureBasis === 'netWorth' ? entry.keptNetWorthUsd : entry.keptDirectEquityUsd;
      const totalEntryCap = entry.attributions.reduce((s, a) => s + a.marketCapUsd, 0);

      for (const a of entry.attributions) {
        const share = totalEntryCap > 0 ? a.marketCapUsd / totalEntryCap : 1;
        const prev = companySector.get(a.ticker);
        if (!prev) {
          companySector.set(a.ticker, {
            sector: a.sector || 'Public Equity',
            mcap: a.marketCapUsd,
            kept: entryKept * share,
          });
        } else {
          prev.kept = Math.min(prev.mcap, prev.kept + entryKept * share);
        }
      }
    }

    const bySector = new Map<string, { createdUsd: number; companies: number }>();
    for (const c of companySector.values()) {
      const created = Math.max(0, c.mcap - Math.min(c.kept, c.mcap));
      const existing = bySector.get(c.sector) ?? { createdUsd: 0, companies: 0 };
      existing.createdUsd += created;
      existing.companies += 1;
      bySector.set(c.sector, existing);
    }

    const sorted = Array.from(bySector.entries())
      .map(([sector, stats]) => ({ sector, ...stats }))
      .filter((s) => s.createdUsd > 0)
      .sort((a, b) => b.createdUsd - a.createdUsd);

    const sum = sorted.reduce((acc, s) => acc + s.createdUsd, 0);
    return { buckets: sorted, total: sum };
  }, [entries, captureBasis]);

  if (buckets.length < 2 || total <= 0) return null;

  const topSix = buckets.slice(0, 6);
  const restUsd = buckets.slice(6).reduce((acc, b) => acc + b.createdUsd, 0);
  const segments =
    restUsd > 0
      ? [...topSix, { sector: 'Other Sectors', createdUsd: restUsd, companies: buckets.length - 6 }]
      : topSix;

  return (
    <section className="border-b border-[#E5E5E0] bg-[#F8F7F4]/60">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C5C58]">
              Where Public Wealth Concentrates · Click a Sector to Filter
            </div>
          </div>
          {selectedSector !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectSector('all')}
              className="text-xs font-semibold text-[#0B7A5C] hover:underline cursor-pointer"
            >
              Show All Sectors
            </button>
          )}
        </div>

        {/* Stacked Distribution Bar */}
        <div
          className="mt-3 flex h-3.5 w-full overflow-hidden rounded-xs bg-[#EAEAE4]"
          role="img"
          aria-label="Sector breakdown of public wealth created"
        >
          {segments.map((seg, i) => {
            const pct = (seg.createdUsd / total) * 100;
            const isClickable = seg.sector !== 'Other Sectors';
            const active = selectedSector === seg.sector;
            return (
              <button
                key={seg.sector}
                type="button"
                disabled={!isClickable}
                onClick={() =>
                  isClickable && onSelectSector(active ? 'all' : seg.sector)
                }
                style={{
                  width: `${Math.max(pct, 1.5)}%`,
                  backgroundColor: SECTOR_COLORS[i % SECTOR_COLORS.length],
                }}
                title={`${seg.sector}: ${formatCurrencyCompact(seg.createdUsd)} (${formatPercent(pct)})`}
                aria-label={`${seg.sector}: ${formatCurrencyCompact(seg.createdUsd)}`}
                className={`h-full transition-opacity ${
                  isClickable ? 'cursor-pointer hover:opacity-85' : 'cursor-default'
                } ${selectedSector !== 'all' && !active ? 'opacity-35' : 'opacity-100'}`}
              />
            );
          })}
        </div>

        {/* Interactive Legend Chips */}
        <div className="mt-3 flex flex-wrap gap-2">
          {topSix.map((seg, i) => {
            const pct = (seg.createdUsd / total) * 100;
            const active = selectedSector === seg.sector;
            return (
              <button
                key={seg.sector}
                type="button"
                onClick={() => onSelectSector(active ? 'all' : seg.sector)}
                className={`inline-flex items-center gap-2 rounded-sm border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                  active
                    ? 'border-[#0B7A5C] bg-[#0B7A5C]/10 text-[#075942] font-semibold'
                    : 'border-[#E5E5E0] bg-white text-[#111111] hover:border-[#111111]'
                }`}
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: SECTOR_COLORS[i % SECTOR_COLORS.length] }}
                />
                <span>{seg.sector}</span>
                <span className="font-mono text-[11px] font-semibold text-[#5C5C58] tabular-nums">
                  {formatCurrencyCompact(seg.createdUsd)} · {formatPercent(pct)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
