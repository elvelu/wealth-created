import { useMemo, useState } from 'react';
import { PieChart, ArrowUpRight } from 'lucide-react';
import { formatCurrencyCompact, formatPercent } from '../utils/format';
import type { DisplayEntry, PersonEntry } from '../types/wealth';

interface PortfolioLensProps {
  people: PersonEntry[];
  entries: DisplayEntry[];
  sp500TotalMarketCapUsd?: number;
  onSelectEntry: (entry: DisplayEntry) => void;
}

const PRESET_AMOUNTS = [10_000, 50_000, 100_000, 250_000];

function formatDollarsExact(amount: number): string {
  if (!Number.isFinite(amount)) return '$0';
  if (amount >= 1000) {
    return `$${Math.round(amount).toLocaleString('en-US')}`;
  }
  return `$${amount.toFixed(0)}`;
}

export function PortfolioLens({
  people,
  entries,
  sp500TotalMarketCapUsd,
  onSelectEntry,
}: PortfolioLensProps) {
  const [investment, setInvestment] = useState<number>(10_000);

  const breakdown = useMemo(() => {
    if (!sp500TotalMarketCapUsd || sp500TotalMarketCapUsd <= 0) return null;

    const byTicker = new Map<
      string,
      {
        ticker: string;
        companyName: string;
        marketCapUsd: number;
        founderLabel: string;
        entry: DisplayEntry | null;
      }
    >();

    // Map ticker -> founder DisplayEntry for quick click-through
    const tickerToEntry = new Map<string, DisplayEntry>();
    for (const e of entries) {
      if (!e.isFounder) continue;
      for (const a of e.attributions) {
        if (!tickerToEntry.has(a.ticker)) {
          tickerToEntry.set(a.ticker, e);
        }
      }
    }

    for (const p of people) {
      if (!p.isFounder) continue;
      for (const a of p.attributions) {
        if (!a.indices.includes('S&P 500')) continue;
        if (!byTicker.has(a.ticker)) {
          const matchedEntry = tickerToEntry.get(a.ticker) ?? null;
          byTicker.set(a.ticker, {
            ticker: a.ticker,
            companyName: a.companyName,
            marketCapUsd: a.marketCapUsd,
            founderLabel: matchedEntry?.displayName ?? p.name,
            entry: matchedEntry,
          });
        }
      }
    }

    const holdings = Array.from(byTicker.values()).sort(
      (a, b) => b.marketCapUsd - a.marketCapUsd,
    );
    const totalFounderSpCap = holdings.reduce((acc, h) => acc + h.marketCapUsd, 0);
    const sharePct = Math.min(100, (totalFounderSpCap / sp500TotalMarketCapUsd) * 100);

    return {
      totalFounderSpCap,
      sharePct,
      companyCount: holdings.length,
      topHoldings: holdings.slice(0, 6).map((h) => ({
        ...h,
        weightPct: (h.marketCapUsd / sp500TotalMarketCapUsd) * 100,
      })),
    };
  }, [people, entries, sp500TotalMarketCapUsd]);

  if (!breakdown) return null;

  const safeInvestment = Math.max(100, Math.min(100_000_000, investment || 0));
  const founderDollars = (safeInvestment * breakdown.sharePct) / 100;
  const legacyDollars = safeInvestment - founderDollars;

  return (
    <section id="portfolio-lens" className="border-b border-[#E5E5E0] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-sm border border-[#0B7A5C]/30 bg-[#F8F7F4] p-5 sm:p-7">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
            {/* Left explainer + interactive input */}
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0B7A5C]">
                <PieChart className="h-3.5 w-3.5" />
                401(k) &amp; Index Investor Lens
              </div>
              <h3 className="mt-1.5 font-serif text-2xl font-bold tracking-tight text-[#111111]">
                What Your S&amp;P 500 Fund Actually Owns
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5C5C58]">
                Every passive S&amp;P 500 index fund automatically allocates across{' '}
                <strong className="text-[#111111]">{breakdown.companyCount} companies</strong>{' '}
                built by living founders tracked here ({formatCurrencyCompact(breakdown.totalFounderSpCap)}{' '}
                combined market cap). Adjust your portfolio size to see how much of your retirement
                nest egg rides on these builders:
              </p>

              {/* Preset buttons + custom input */}
              <div className="mt-4">
                <label
                  htmlFor="sp500-amount"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C5C58]"
                >
                  Your S&amp;P 500 Investment (USD)
                </label>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <div className="relative w-36">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-sm font-semibold text-[#5C5C58]">
                      $
                    </span>
                    <input
                      id="sp500-amount"
                      type="number"
                      min={100}
                      max={100000000}
                      step={1000}
                      value={investment}
                      onChange={(e) => setInvestment(Number(e.target.value))}
                      className="w-full rounded-sm border border-[#D4D4CE] bg-white py-1.5 pl-6 pr-2 font-mono text-sm font-bold text-[#111111] focus:border-[#0B7A5C] focus:outline-none tabular-nums"
                    />
                  </div>
                  {PRESET_AMOUNTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setInvestment(amt)}
                      className={`rounded-sm border px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                        investment === amt
                          ? 'border-[#111111] bg-[#111111] text-white'
                          : 'border-[#D4D4CE] bg-white text-[#5C5C58] hover:border-[#111111] hover:text-[#111111]'
                      }`}
                    >
                      ${amt >= 1000 ? `${amt / 1000}K` : amt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right visual split + top holdings */}
            <div className="lg:col-span-7">
              <div className="rounded-sm border border-[#E5E5E0] bg-white p-4 sm:p-5">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#0B7A5C]">
                      Living Founder-Built Share
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#0B7A5C] tabular-nums">
                      {formatDollarsExact(founderDollars)}
                    </div>
                    <div className="text-[11px] text-[#5C5C58]">
                      {formatPercent(breakdown.sharePct)} across {breakdown.companyCount} S&amp;P
                      500 firms
                    </div>
                  </div>
                  <div className="border-l border-[#E5E5E0] pl-4">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5C58]">
                      Rest of S&amp;P 500
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#111111] tabular-nums">
                      {formatDollarsExact(legacyDollars)}
                    </div>
                    <div className="text-[11px] text-[#5C5C58]">
                      {formatPercent(100 - breakdown.sharePct)} legacy &amp; non-founder firms
                    </div>
                  </div>
                </div>

                {/* Split bar */}
                <div className="mt-3.5 flex h-3 w-full overflow-hidden rounded-xs bg-[#EAEAE4]">
                  <div
                    className="h-full bg-[#0B7A5C] transition-all duration-300"
                    style={{ width: `${breakdown.sharePct}%` }}
                  />
                </div>

                {/* Top 6 S&P 500 Founder Holdings inside your fund */}
                <div className="mt-4 border-t border-[#F0EFEA] pt-3.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5C58]">
                    Your Top Founder-Built Holdings (Click to Inspect)
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    {breakdown.topHoldings.map((h) => {
                      const dollars = (safeInvestment * h.weightPct) / 100;
                      return (
                        <button
                          key={h.ticker}
                          type="button"
                          disabled={!h.entry}
                          onClick={() => h.entry && onSelectEntry(h.entry)}
                          className="group flex items-center justify-between gap-2 rounded-sm border border-[#E5E5E0] bg-[#F8F7F4]/70 px-2.5 py-2 text-left hover:border-[#0B7A5C] hover:bg-white transition-colors cursor-pointer disabled:cursor-default"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-bold text-[#111111] group-hover:text-[#0B7A5C]">
                                {h.ticker}
                              </span>
                              <span className="font-mono text-[10px] text-[#5C5C58]">
                                {h.weightPct.toFixed(1)}%
                              </span>
                            </div>
                            <div className="truncate text-[10px] text-[#5C5C58]">
                              {h.founderLabel}
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0 font-mono text-xs font-bold text-[#0B7A5C] tabular-nums">
                            {formatDollarsExact(dollars)}
                            <ArrowUpRight className="h-3 w-3 opacity-50 group-hover:opacity-100" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
