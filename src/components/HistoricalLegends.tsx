import { Landmark } from 'lucide-react';
import { formatCurrencyCompact, formatEmployees } from '../utils/format';

export interface HistoricalLiveCaps {
  AAPL?: { marketCapUsd: number; employees: number | null };
  'BRK.B'?: { marketCapUsd: number; employees: number | null };
  WMT?: { marketCapUsd: number; employees: number | null };
}

interface HistoricalLegendsProps {
  liveCaps?: HistoricalLiveCaps;
}

export function HistoricalLegends({ liveCaps }: HistoricalLegendsProps) {
  const aaplStat = liveCaps?.AAPL?.marketCapUsd
    ? `${formatCurrencyCompact(liveCaps.AAPL.marketCapUsd)} live market cap`
    : '$5T+ public market cap';
  const brkStat = liveCaps?.['BRK.B']?.marketCapUsd
    ? `${formatCurrencyCompact(liveCaps['BRK.B'].marketCapUsd)} live market cap`
    : '$1.2T+ public market cap';
  const wmtCap = liveCaps?.WMT?.marketCapUsd
    ? formatCurrencyCompact(liveCaps.WMT.marketCapUsd)
    : '$900B+';
  const wmtEmp = liveCaps?.WMT?.employees
    ? formatEmployees(liveCaps.WMT.employees)
    : '2.1M+';
  const wmtStat = `${wmtEmp} jobs · ${wmtCap} cap`;

  const legends = [
    {
      name: 'Steve Jobs',
      company: 'Apple Inc.',
      ticker: 'AAPL',
      stat: aaplStat,
      note: 'Passed away in 2011; owned ~0.5% of Apple at death while unlocking trillions for outside investors & app ecosystems. (Laurene Powell Jobs appears under Family / Heir.)',
    },
    {
      name: 'Warren Buffett',
      company: 'Berkshire Hathaway',
      ticker: 'BRK.B',
      stat: brkStat,
      note: 'Passed away in Dec 2026; took over a struggling textile mill in 1965 and compounded over $1T for outside shareholders while donating virtually his entire stake.',
    },
    {
      name: 'Sam Walton',
      company: 'Walmart Inc.',
      ticker: 'WMT',
      stat: wmtStat,
      note: 'Passed away in 1992; built America’s largest private employer while lowering everyday household costs nationwide. (Walton heirs appear under Family / Heir.)',
    },
    {
      name: 'Gordon Moore & Robert Noyce',
      company: 'Intel & Silicon Valley',
      ticker: 'INTC',
      stat: 'Foundation of modern computing',
      note: 'Co-founded Fairchild & Intel, seeding the semiconductor economy underlying nearly every multi-trillion-dollar company on today’s leaderboard.',
    },
  ];

  return (
    <section className="border-b border-[#E5E5E0] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#B45309]">
              <Landmark className="h-3.5 w-3.5" />
              Historical Hall of Fame · Beyond the Live Forbes List
            </div>
            <h3 className="mt-1 font-serif text-2xl font-bold tracking-tight text-[#111111]">
              Founders Whose Creations Outlived Them
            </h3>
          </div>
          <span className="rounded-sm border border-[#E5E5E0] bg-[#F8F7F4] px-2.5 py-1 text-[11px] font-medium text-[#5C5C58]">
            Historical Context · Not Counted in Live Totals
          </span>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {legends.map((item) => (
            <div
              key={item.name}
              className="flex flex-col justify-between rounded-sm border border-[#E5E5E0] bg-[#F8F7F4]/70 p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#5C5C58]">{item.company}</span>
                  <span className="rounded-sm border border-[#D4D4CE] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#111111]">
                    {item.ticker}
                  </span>
                </div>
                <h4 className="mt-2 font-serif text-xl font-bold text-[#111111]">{item.name}</h4>
                <p className="mt-2 text-xs leading-relaxed text-[#5C5C58]">{item.note}</p>
              </div>
              <div className="mt-4 border-t border-[#E5E5E0] pt-2.5 font-mono text-xs font-semibold text-[#0B7A5C]">
                {item.stat}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
