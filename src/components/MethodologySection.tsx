import { Download, FileSpreadsheet, FileJson, History } from 'lucide-react';
import type { DisplayEntry, IndexSummary, WealthHistoryData } from '../types/wealth';
import { formatCurrencyCompact, formatEmployees, formatSnapshotDate } from '../utils/format';

interface MethodologySectionProps {
  summary: IndexSummary | null;
  entries: DisplayEntry[];
  history: WealthHistoryData | null;
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const s = val == null ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function MethodologySection({
  summary,
  entries,
  history,
}: MethodologySectionProps) {
  const spOnly = summary ? summary.sp500Count - summary.overlapCount : 415;
  const ndxOnly = summary ? summary.nasdaq100Count - summary.overlapCount : 15;
  const overlap = summary ? summary.overlapCount : 85;

  const handleExportCsv = () => {
    const headers = [
      'Entry',
      'Type',
      'Role',
      'Tickers',
      'Companies',
      'Indices',
      'Market Cap (USD)',
      'Forbes Net Worth Kept (USD)',
      'Wealth Created Net Worth Basis (USD)',
      'Multiplier Net Worth Basis',
      'Direct Equity Kept (USD)',
      'Wealth Created Direct Equity Basis (USD)',
      'Multiplier Direct Equity Basis',
      'Direct Employees',
      'Annual Revenue (USD)',
      'Lead Forbes Rank',
    ];
    const rows = entries.map((e) => [
      e.displayName,
      e.isTeam ? `Team (${e.teamMembersCount})` : 'Individual',
      e.primaryRole,
      e.attributions.map((a) => a.ticker).join(' | '),
      e.attributions.map((a) => a.companyName).join(' | '),
      Array.from(new Set(e.attributions.flatMap((a) => a.indices))).join(' | '),
      e.marketCapUsd,
      e.keptNetWorthUsd,
      e.wealthCreatedNetWorthUsd,
      e.multiplierNetWorth.toFixed(2),
      e.keptDirectEquityUsd,
      e.wealthCreatedDirectEquityUsd,
      e.multiplierDirectEquity.toFixed(2),
      e.totalEmployees,
      e.totalRevenueUsd,
      e.forbesRank,
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wealth-created-for-others-${summary?.generatedAt?.slice(0, 10) ?? 'snapshot'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section id="methodology" className="bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0B7A5C]">
            Open Methodology, Reproducibility &amp; Raw Data
          </div>
          <h3 className="mt-1.5 font-serif text-3xl font-bold tracking-tight text-[#111111]">
            How to Independently Recreate This Index
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[#5C5C58]">
            Every calculation on this site is deterministic, transparent, and built exclusively
            from public market and billionaire-disclosure data. Download the complete raw datasets
            below or follow the exact 6-step blueprint to reproduce every number.
          </p>
        </div>

        {/* Open Data Export Bar */}
        <div
          id="open-data"
          className="mt-6 rounded-sm border border-[#0B7A5C]/30 bg-[#F8F7F4] p-5"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0B7A5C]">
                <Download className="h-4 w-4" />
                Open Data Downloads (Audit &amp; Reuse)
              </div>
              <p className="mt-1 text-xs text-[#5C5C58]">
                Export the active filtered leaderboard as CSV, or download the full JSON snapshot
                and daily historical time series ({history?.days.length ?? 1} days recorded since{' '}
                {history?.startDate ?? 'launch'}).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-sm border border-[#111111] bg-[#111111] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B7A5C] hover:border-[#0B7A5C] transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export Active CSV ({entries.length})
              </button>

              <a
                href="./data/wealth-index.json"
                download="wealth-index.json"
                className="inline-flex items-center gap-1.5 rounded-sm border border-[#D4D4CE] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] hover:border-[#111111] transition-colors"
              >
                <FileJson className="h-3.5 w-3.5 text-[#0B7A5C]" />
                Snapshot JSON
              </a>

              <a
                href="./data/history.json"
                download="history.json"
                className="inline-flex items-center gap-1.5 rounded-sm border border-[#D4D4CE] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] hover:border-[#111111] transition-colors"
              >
                <History className="h-3.5 w-3.5 text-[#0B7A5C]" />
                Time Series JSON
              </a>
            </div>
          </div>
        </div>

        {/* 6-Part Replication Blueprint */}
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          {/* Left 7 cols */}
          <div className="space-y-5 lg:col-span-7">
            {/* 1. Public Equity Universe */}
            <div className="rounded-sm border border-[#E5E5E0] bg-[#F8F7F4] p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#111111]">
                1. Public Equity Universe (S&amp;P 500 ∪ Nasdaq-100)
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5C5C58]">
                Pull the live constituent tables of the S&amp;P 500 and Nasdaq-100 and take their
                union. Merge dual-class share tickers into a single canonical parent entity (
                <code className="font-mono">GOOG → GOOGL</code>,{' '}
                <code className="font-mono">BRK.A → BRK.B</code>,{' '}
                <code className="font-mono">FOX → FOXA</code>,{' '}
                <code className="font-mono">NWS → NWSA</code>) so company market capitalization is
                never double-counted across share classes.
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-sm border border-[#E5E5E0] bg-white p-3">
                  <div className="font-mono text-xl font-bold text-[#111111] tabular-nums">
                    {spOnly}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-[#5C5C58]">S&amp;P 500 Only</div>
                </div>
                <div className="rounded-sm border border-[#0B7A5C]/40 bg-[#0B7A5C]/10 p-3">
                  <div className="font-mono text-xl font-bold text-[#075942] tabular-nums">
                    {overlap}
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-[#075942]">
                    In Both Indices
                  </div>
                </div>
                <div className="rounded-sm border border-[#E5E5E0] bg-white p-3">
                  <div className="font-mono text-xl font-bold text-[#111111] tabular-nums">
                    {ndxOnly}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-[#5C5C58]">
                    Nasdaq-100 Only
                  </div>
                </div>
              </div>

              {summary && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5C58] border-t border-[#E5E5E0] pt-3">
                  <span>
                    Unique universe:{' '}
                    <strong className="font-mono text-[#111111]">
                      {summary.uniqueCompaniesCount}
                    </strong>
                  </span>
                  <span>
                    Matched:{' '}
                    <strong className="font-mono text-[#111111]">
                      {summary.matchedCompaniesCount} companies ({summary.matchedPeopleCount} people)
                    </strong>
                  </span>
                  <span>
                    Matched Cap:{' '}
                    <strong className="font-mono text-[#0B7A5C]">
                      {formatCurrencyCompact(summary.totalUniqueMarketCapUsd)}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            {/* 2. Exact Mathematical Formulas */}
            <div className="rounded-sm border border-[#E5E5E0] bg-white p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#111111]">
                2. Exact Mathematical Formulas
              </div>
              <div className="mt-3 space-y-3 text-xs text-[#3F3F3C]">
                <div className="rounded-sm bg-[#F8F7F4] p-3 border border-[#E5E5E0]">
                  <div className="font-semibold text-[#075942]">
                    A. Total Net Worth Capture Basis (Default · Diversification-Proof)
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-[#111111]">
                    Kept = min(Σ Forbes_Net_Worth, MCap) · Created = max(0, MCap − Kept) ·
                    Multiplier = Created / Σ Forbes_Net_Worth
                  </div>
                  <p className="mt-1 text-[11px] text-[#5C5C58]">
                    Subtracting total net worth prevents past stock sales moved into family offices
                    (e.g., Bill Gates via Cascade Investment) from inflating multipliers.
                  </p>
                </div>

                <div className="rounded-sm bg-[#F8F7F4] p-3 border border-[#E5E5E0]">
                  <div className="font-semibold text-[#111111]">
                    B. Direct Equity Basis (Cap-Table Split)
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-[#111111]">
                    Kept = min(Σ Direct_Shares × Price, MCap) · Created = max(0, MCap − Kept) ·
                    Multiplier = Created / Σ Direct_Stock
                  </div>
                </div>

                <div className="rounded-sm bg-[#F8F7F4] p-3 border border-[#E5E5E0]">
                  <div className="font-semibold text-[#111111]">
                    C. Founding Team Bucketing vs. Stake-Weighted Individuals
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-[#111111]">
                    Team Bucket: pooled by sorted founded tickers · Lead = Founder → CEO → max(NW)
                    <br />
                    Individual Split: w_i = NW_i / Σ NW_team · Created_i = Created_team × w_i
                  </div>
                  <p className="mt-1 text-[11px] text-[#5C5C58]">
                    Weighting individuals proportionally guarantees every co-founder shares the
                    exact team multiplier (e.g., 5.2× across Meta co-founders) without double-counting.
                  </p>
                </div>
              </div>
            </div>

            {/* 3. Data Sources & Daily Automation */}
            <div className="rounded-sm border border-[#E5E5E0] p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#111111]">
                3. Primary Data Sources &amp; Daily Pipeline
              </div>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#5C5C58]">
                <li>
                  • <strong className="text-[#111111]">Billionaire Holdings:</strong> Paginated
                  Forbes Real-Time Billionaires API (
                  <code className="font-mono">/forbesapi/person/rtb/0/position/true.json</code>,{' '}
                  {summary?.forbesBillionairesScanned.toLocaleString() ?? '3,300+'} profiles).
                </li>
                <li>
                  • <strong className="text-[#111111]">Constituents &amp; Fundamentals:</strong>{' '}
                  StockAnalysis index tables, company Market Cap / TTM Revenue / Employees, and
                  Wikipedia S&amp;P 500 metadata.
                </li>
                <li>
                  • <strong className="text-[#111111]">Portraits:</strong> Forbes square portraits
                  with Wikimedia Commons REST summary fallback for founders without Forbes images;
                  when neither exists, the UI renders name only.
                </li>
                <li>
                  • <strong className="text-[#111111]">Daily Refresh:</strong> An automated daily
                  job re-fetches all sources after U.S. market close, validates row integrity,
                  appends to <code className="font-mono">history.json</code>, and redeploys.
                </li>
              </ul>
            </div>
          </div>

          {/* Right 5 cols */}
          <div className="space-y-5 lg:col-span-5">
            {/* 4. Attribution & Exclusion Audit Rules */}
            <div className="rounded-sm border border-[#E5E5E0] bg-white p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#111111]">
                4. Attribution &amp; Exclusion Rules
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#5C5C58]">
                Owning shares does not automatically mean building a company. Every{' '}
                <code className="font-mono">(Person, Ticker)</code> match is audited by:
              </p>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#3F3F3C]">
                <li>
                  • <strong>Primary-Founder Table &amp; Sentence Co-Occurrence:</strong> Automated
                  matches require the company name/ticker and a founding verb in the same bio
                  sentence (preventing WhatsApp or Netscape founders from matching Meta or Apple).
                </li>
                <li>
                  • <strong>Passive Portfolios Excluded:</strong> Diversified holdings (e.g.,
                  Cascade Investment stakes in <code className="font-mono">DE</code>/
                  <code className="font-mono">RSG</code>) and VC/fund stakes are excluded from the
                  company numerator and logged transparently inside each drawer.
                </li>
                <li>
                  • <strong>M&amp;A Rollovers Excluded:</strong> Equity received via acquisitions
                  (e.g., VMware→<code className="font-mono">AVGO</code>, Tableau/Slack→
                  <code className="font-mono">CRM</code>, GitHub/LinkedIn→
                  <code className="font-mono">MSFT</code>) is excluded from acquiring-company
                  attribution.
                </li>
              </ul>
            </div>

            {/* 5. Special Edge Cases */}
            <div className="rounded-sm border border-[#E5E5E0] bg-[#F8F7F4] p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#111111]">
                5. Special Structural Edge Cases
              </div>
              <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[#5C5C58]">
                <li>
                  • <strong className="text-[#111111]">Up-C Partnerships (IBKR):</strong> Where
                  public listings report only Class A float while the founder holds private
                  operating units (Interactive Brokers), consolidated equity sums public float +
                  founder units so outside Class A shareholders are accurately counted.
                </li>
                <li>
                  • <strong className="text-[#111111]">Multi-Fortune Founders:</strong> When a
                  founder holds major net worth outside their direct public ticker (e.g., Michael
                  Dell, Jeff Bezos), the drawer flags Total Net Worth Basis as a conservative lower
                  bound alongside Direct Equity Basis.
                </li>
              </ul>
            </div>

            {/* 6. Scope Boundaries & Historical Note */}
            <div className="rounded-sm border border-[#E5E5E0] bg-[#F8F7F4] p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#B45309]">
                6. Known Scope Boundaries
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#3F3F3C]">
                Strictly covers U.S. <strong>S&amp;P 500 ∪ Nasdaq-100</strong> equities matched to
                the living <strong>Forbes Real-Time Billionaires</strong> list. Private ventures (
                <strong>Stripe</strong>, <strong>OpenAI</strong>, <strong>ByteDance</strong>,{' '}
                <strong>Anthropic</strong>), non-U.S. listings (LVMH, Inditex, Reliance), and
                deceased builders (<strong>Steve Jobs</strong>, <strong>Warren Buffett</strong>,{' '}
                <strong>Sam Walton</strong>) are excluded from live leaderboard math and highlighted
                in the Historical Hall of Fame.
              </p>
            </div>

            {summary && (
              <div className="rounded-sm border border-[#E5E5E0] px-4 py-3 text-xs text-[#5C5C58]">
                Matched firms employ{' '}
                <strong className="font-mono text-[#111111]">
                  {formatEmployees(summary.totalUniqueEmployees)}
                </strong>{' '}
                people directly · Refreshed{' '}
                <strong className="font-mono text-[#111111]">
                  {formatSnapshotDate(summary.generatedAt)}
                </strong>
                .
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
