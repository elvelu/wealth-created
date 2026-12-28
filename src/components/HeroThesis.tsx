import { useMemo } from 'react';
import { Quote, TrendingUp, Users, Layers, ShieldCheck, ExternalLink } from 'lucide-react';
import { TrendSparkline } from './TrendSparkline';
import {
  formatCurrencyCompact,
  formatEmployees,
  formatMultiplier,
  formatPercent,
} from '../utils/format';
import type {
  AmazonLiveSnapshot,
  CaptureBasis,
  DisplayEntry,
  GroupingMode,
  RoleFilter,
  WealthHistoryData,
} from '../types/wealth';

interface HeroThesisProps {
  totalWealthCreated: number;
  totalKept: number;
  aggregateMultiplier: number;
  totalEmployees: number;
  visibleCount: number;
  filteredEntries: DisplayEntry[];
  isFiltered: boolean;
  sp500SharePct: number | null;
  roleFilter: RoleFilter;
  captureBasis: CaptureBasis;
  groupingMode: GroupingMode;
  amazonSnapshot: AmazonLiveSnapshot | null;
  history: WealthHistoryData | null;
}

export function HeroThesis({
  totalWealthCreated,
  totalKept,
  aggregateMultiplier,
  totalEmployees,
  visibleCount,
  filteredEntries,
  isFiltered,
  sp500SharePct,
  roleFilter,
  captureBasis,
  groupingMode,
  amazonSnapshot,
  history,
}: HeroThesisProps) {
  const scopeLabel =
    roleFilter === 'founders'
      ? groupingMode === 'teams'
        ? 'founding teams & solo founders'
        : 'founders & co-founders'
      : roleFilter === 'builders'
        ? 'builders & founding teams'
        : 'index entries';

  const isNetWorthBasis = captureBasis === 'netWorth';

  // Keep the embedded sparkline aligned with the active filter scope (history.json tracks founders)
  const aggregatePoints = useMemo(() => {
    if (!history?.days.length || roleFilter !== 'founders') return [];

    if (!isFiltered) {
      return history.days.map((d) => ({
        date: d.date,
        value: (isNetWorthBasis ? d.totalFoundersCreatedNwB : d.totalFoundersCreatedEqB) * 1e9,
      }));
    }

    const activeTickers = new Set<string>();
    for (const entry of filteredEntries) {
      for (const a of entry.attributions) {
        activeTickers.add(a.ticker);
      }
    }
    if (activeTickers.size === 0) return [];

    const pts: { date: string; value: number }[] = [];
    for (const day of history.days) {
      let dayMcap = 0;
      let dayKept = 0;
      let found = false;
      for (const t of activeTickers) {
        const comp = day.companies[t];
        if (comp) {
          found = true;
          dayMcap += comp.mcapB * 1e9;
          dayKept += (isNetWorthBasis ? comp.nwB : comp.eqB) * 1e9;
        }
      }
      if (found && dayMcap > 0) {
        pts.push({
          date: day.date,
          value: Math.max(0, dayMcap - Math.min(dayKept, dayMcap)),
        });
      }
    }
    return pts;
  }, [history, roleFilter, isFiltered, isNetWorthBasis, filteredEntries]);

  return (
    <section className="border-b border-[#E5E5E0] bg-[#F8F7F4]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Editorial Thesis */}
          <div className="lg:col-span-7">
            <a
              href="https://www.davidsenra.com/episode/tobi-lutke-2"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-sm border border-[#0B7A5C]/25 bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#0B7A5C] hover:border-[#0B7A5C] transition-colors"
            >
              Inspired by Jeff Bezos &amp; David Senra&apos;s Founders Podcast
              <ExternalLink className="h-3 w-3" />
            </a>
            <h2 className="mt-3 font-serif text-3xl font-bold leading-[1.12] tracking-tight text-[#111111] sm:text-4xl lg:text-[2.6rem]">
              Not what they kept.
              <br />
              <span className="text-[#0B7A5C]">What they built for everyone else.</span>
            </h2>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#3F3F3C]">
              Standard rich lists rank founders solely by the fraction of equity sitting in their own
              accounts. As Jeff Bezos argued — and as{' '}
              <a
                href="https://www.davidsenra.com/episode/tobi-lutke-2"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#111111] underline decoration-[#0B7A5C]/40 underline-offset-2 hover:text-[#0B7A5C]"
              >
                David Senra &amp; Tobi Lütke discussed on <em>Founders</em>
              </a>
              — a public company worth trillions represents far more wealth unlocked for pension
              funds, 401(k)s, employees, and public shareholders than the founding team kept.
            </p>

            {/* Formula Strip */}
            <div className="mt-5 rounded-sm border border-[#E5E5E0] bg-white p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C5C58]">
                  {isNetWorthBasis
                    ? 'Net Wealth Capture Formula (Diversification-Proof)'
                    : 'Direct Public Equity Formula'}
                </span>
                <span className="font-mono text-[10px] font-semibold uppercase text-[#0B7A5C]">
                  {groupingMode === 'teams' ? 'Co-Founders Bucketed by Company' : 'Individual Stake-Weighted'}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs sm:text-sm">
                <span className="rounded bg-[#F8F7F4] px-2.5 py-1 font-semibold text-[#111111] border border-[#E5E5E0]">
                  Company Market Cap
                </span>
                <span className="font-bold text-[#5C5C58]">−</span>
                <span className="rounded bg-amber-50 px-2.5 py-1 font-semibold text-[#B45309] border border-amber-200">
                  {isNetWorthBasis ? 'Total Net Worth Kept' : 'Remaining Direct Stock'}
                </span>
                <span className="font-bold text-[#5C5C58]">=</span>
                <span className="rounded bg-[#0B7A5C]/10 px-2.5 py-1 font-bold text-[#075942] border border-[#0B7A5C]/30">
                  Wealth Created for Others
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[#5C5C58]">
                {isNetWorthBasis
                  ? 'Subtracting total net worth captures shares sold & diversified over time (e.g. Bill Gates via Cascade Investment) so diversification never inflates multipliers.'
                  : 'Subtracting remaining direct public stock shows the current public cap-table split between inside founders and outside shareholders.'}
              </p>
            </div>
          </div>

          {/* Right Quote Callout Card */}
          <div className="lg:col-span-5">
            <div className="rounded-sm border border-[#E5E5E0] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex items-start gap-3">
                <Quote className="mt-0.5 h-5 w-5 shrink-0 text-[#0B7A5C]" />
                <div>
                  <p className="font-serif text-[15px] italic leading-relaxed text-[#111111]">
                    &ldquo;Somebody needs to make a list where they rank people by how much wealth
                    they&apos;ve created for other people, instead of the Forbes list that ranks you
                    by your own wealth.&rdquo;
                  </p>
                  <p className="mt-2.5 text-xs text-[#5C5C58]">
                    — <strong className="text-[#111111]">Jeff Bezos</strong>, NYT DealBook Summit
                    (Dec 2024) ·{' '}
                    <a
                      href="https://www.aboutamazon.com/news/company-news/2020-letter-to-shareholders"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0B7A5C] hover:underline"
                    >
                      2020 Final Shareholder Letter
                    </a>
                  </p>
                </div>
              </div>

              {amazonSnapshot && (
                <div className="mt-3.5 rounded-sm border border-[#E5E5E0] bg-[#F8F7F4] px-3 py-2.5 text-xs text-[#3F3F3C]">
                  <span className="font-semibold text-[#111111]">Live Amazon Check:</span> At{' '}
                  <strong className="font-mono text-[#111111]">
                    {formatCurrencyCompact(amazonSnapshot.marketCapUsd)}
                  </strong>{' '}
                  market cap, outside shareholders own{' '}
                  <strong className="font-mono text-[#0B7A5C]">
                    {formatCurrencyCompact(amazonSnapshot.createdDirectUsd)}
                  </strong>{' '}
                  ({formatPercent(100 - amazonSnapshot.ownershipPct)}) vs. Bezos&apos;s{' '}
                  <span className="font-mono">{formatCurrencyCompact(amazonSnapshot.personalStakeUsd)}</span>{' '}
                  direct stake (or{' '}
                  <strong className="font-mono text-[#0B7A5C]">
                    {formatCurrencyCompact(amazonSnapshot.createdNetWorthUsd)}
                  </strong>{' '}
                  net of his full {formatCurrencyCompact(amazonSnapshot.netWorthUsd)} Forbes net worth).
                </div>
              )}

              <div className="mt-3.5 border-t border-[#E5E5E0] pt-3 text-xs text-[#5C5C58] flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0B7A5C]" />
                <span>
                  Measured on <strong className="text-[#111111]">S&amp;P 500</strong> and{' '}
                  <strong className="text-[#111111]">Nasdaq-100</strong> equities matched against
                  live Forbes Real-Time Billionaires
                  {sp500SharePct != null && sp500SharePct > 0 ? (
                    <>
                      {' '}— living founders tracked here account for{' '}
                      <strong className="font-mono text-[#0B7A5C]">
                        {formatPercent(sp500SharePct)}
                      </strong>{' '}
                      of total S&amp;P 500 market cap.
                    </>
                  ) : (
                    ', grouping co-founders into unified teams so no company is double-counted.'
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Aggregate Dynamic KPI Cards */}
        <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-sm border border-[#0B7A5C]/30 bg-white p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#0B7A5C]">
              <span>Public Wealth Created</span>
              <TrendingUp className="h-3.5 w-3.5" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-[#0B7A5C] tabular-nums sm:text-[1.75rem]">
              {formatCurrencyCompact(totalWealthCreated)}
            </div>
            <div className="mt-1 text-xs text-[#5C5C58]">
              Across {visibleCount} {scopeLabel}
            </div>
            {aggregatePoints.length >= 2 && (
              <TrendSparkline
                points={aggregatePoints}
                title={
                  isFiltered
                    ? `Filtered View (${aggregatePoints.length}d)`
                    : `All Founders (${aggregatePoints.length}d)`
                }
                compact
              />
            )}
          </div>

          <div className="rounded-sm border border-[#E5E5E0] bg-white p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#B45309]">
                <span>{isNetWorthBasis ? 'Total Net Worth Kept' : 'Direct Equity Kept'}</span>
                <Layers className="h-3.5 w-3.5" />
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-[#111111] tabular-nums sm:text-[1.75rem]">
                {formatCurrencyCompact(totalKept)}
              </div>
            </div>
            <div className="mt-2 text-xs text-[#5C5C58]">
              {isNetWorthBasis
                ? 'Combined Forbes net worth of matched builders'
                : 'Remaining direct stock in attributed firms'}
            </div>
          </div>

          <div className="rounded-sm border border-[#E5E5E0] bg-white p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#5C5C58]">
                <span>Aggregate Multiplier</span>
                <span className="font-mono text-[10px] text-[#0B7A5C]">OTHERS / $1 KEPT</span>
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-[#111111] tabular-nums sm:text-[1.75rem]">
                {formatMultiplier(aggregateMultiplier)}
              </div>
            </div>
            <div className="mt-2 text-xs text-[#5C5C58]">
              Created for outside shareholders per $1 kept
            </div>
          </div>

          <div className="rounded-sm border border-[#E5E5E0] bg-white p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#5C5C58]">
                <span>Direct Jobs Created</span>
                <Users className="h-3.5 w-3.5" />
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-[#111111] tabular-nums sm:text-[1.75rem]">
                {formatEmployees(totalEmployees)}
              </div>
            </div>
            <div className="mt-2 text-xs text-[#5C5C58]">
              Full-time employees at attributed companies
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
