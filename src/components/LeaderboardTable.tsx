import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Scale,
  Users,
} from 'lucide-react';
import {
  formatCurrencyCompact,
  formatEmployees,
  formatMultiplier,
  formatPercent,
  getEntryKept,
  getEntryMultiplier,
  getEntryRank,
  getEntryRankDelta,
  getEntryTeamWeightPct,
  getEntryWealthCreated,
  roleBadgeClasses,
  sanitizeHttpsUrl,
} from '../utils/format';
import type {
  CaptureBasis,
  DisplayEntry,
  PersonEntry,
  SortDirection,
  SortKey,
} from '../types/wealth';

interface LeaderboardTableProps {
  entries: DisplayEntry[];
  captureBasis: CaptureBasis;
  sortKey: SortKey;
  sortDir: SortDirection;
  onToggleSort: (key: SortKey) => void;
  onSelectEntry: (entry: DisplayEntry) => void;
  onCompareEntry: (entry: DisplayEntry) => void;
  onResetFilters?: () => void;
}

function SingleAvatar({
  url,
  name,
  overlapping = false,
}: {
  url: string | null;
  name: string;
  overlapping?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const safeUrl = sanitizeHttpsUrl(url);
  if (!safeUrl || failed) return null;

  return (
    <img
      src={safeUrl}
      alt={name}
      width={40}
      height={40}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`h-10 w-10 shrink-0 rounded-full object-cover bg-[#F8F7F4] ${
        overlapping ? 'border-2 border-white shadow-xs' : 'border border-[#D4D4CE]'
      }`}
    />
  );
}

function TeamAvatarStack({ members }: { members: PersonEntry[] }) {
  const withPics = members.filter((m) => Boolean(sanitizeHttpsUrl(m.portraitUrl))).slice(0, 3);
  if (withPics.length === 0) return null;
  if (withPics.length === 1) {
    return <SingleAvatar url={withPics[0].portraitUrl} name={withPics[0].name} />;
  }
  return (
    <div className="flex shrink-0 -space-x-2.5">
      {withPics.map((m) => (
        <SingleAvatar key={m.uri} url={m.portraitUrl} name={m.name} overlapping />
      ))}
    </div>
  );
}

function RankDeltaBadge({ delta }: { delta: number }) {
  if (delta > 0) {
    return (
      <span
        className="inline-flex items-center rounded-xs bg-[#0B7A5C]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#075942] tabular-nums"
        title={`Ranked ${delta} spots higher on Wealth Created than lead founder's Forbes Net Worth rank`}
      >
        ▲ +{delta}
      </span>
    );
  }
  if (delta < 0) {
    return (
      <span
        className="inline-flex items-center rounded-xs bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#5C5C58] tabular-nums"
        title={`Ranked ${Math.abs(delta)} spots lower than Forbes Net Worth rank`}
      >
        ▼ {delta}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-xs bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] text-[#787872]">
      —
    </span>
  );
}

function SortableHeader({
  label,
  columnKey,
  activeKey,
  sortDir,
  onToggle,
  align = 'right',
}: {
  label: string;
  columnKey: SortKey;
  activeKey: SortKey;
  sortDir: SortDirection;
  onToggle: (key: SortKey) => void;
  align?: 'left' | 'right';
}) {
  const isActive = activeKey === columnKey;
  return (
    <button
      type="button"
      onClick={() => onToggle(columnKey)}
      className={`inline-flex items-center gap-1 uppercase tracking-wider cursor-pointer transition-colors hover:text-[#111111] focus:outline-none focus-visible:underline ${
        align === 'right' ? 'justify-end ml-auto' : 'justify-start'
      } ${isActive ? 'text-[#0B7A5C]' : 'text-[#5C5C58]'}`}
      aria-label={`Sort by ${label}`}
    >
      <span>{label}</span>
      {isActive ? (
        sortDir === 'desc' ? (
          <ArrowDown className="h-3 w-3" />
        ) : (
          <ArrowUp className="h-3 w-3" />
        )
      ) : (
        <ArrowUpDown className="h-3 w-3 opacity-45" />
      )}
    </button>
  );
}

export function LeaderboardTable({
  entries,
  captureBasis,
  sortKey,
  sortDir,
  onToggleSort,
  onSelectEntry,
  onCompareEntry,
  onResetFilters,
}: LeaderboardTableProps) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? entries : entries.slice(0, 25);
  const isNetWorthBasis = captureBasis === 'netWorth';

  if (entries.length === 0) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <div className="mx-auto max-w-md rounded-sm border border-[#E5E5E0] bg-[#F8F7F4] p-8">
          <ArrowUpDown className="mx-auto h-7 w-7 text-[#787872]" />
          <h4 className="mt-3 font-serif text-xl font-bold text-[#111111]">
            No Matching Builders Found
          </h4>
          <p className="mt-1.5 text-sm text-[#5C5C58]">
            Try clearing your search or sector filter, or switching to &ldquo;All Index
            Billionaires&rdquo;.
          </p>
          {onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 inline-flex items-center rounded-sm bg-[#111111] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#0B7A5C] transition-colors cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="border-b border-[#E5E5E0] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-serif text-2xl font-bold tracking-tight text-[#111111]">
              The Counter-Forbes Leaderboard
            </h3>
            <p className="mt-0.5 text-xs text-[#5C5C58]">
              Click any row (or press Enter) to inspect exact equity math, team roster, and
              incremental ripple effects. Click column headers to sort.
            </p>
          </div>
          <div className="text-xs text-[#5C5C58]">
            Rank delta compares <strong className="text-[#111111]">Wealth Created Rank</strong> vs.{' '}
            <strong className="text-[#111111]">Forbes Net Worth Rank</strong>
          </div>
        </div>

        {/* Desktop Editorial Table */}
        <div className="hidden overflow-x-auto rounded-sm border border-[#E5E5E0] lg:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b-2 border-[#111111] bg-[#F8F7F4] text-[11px] font-semibold uppercase tracking-wider text-[#5C5C58]">
                <th className="py-3 pl-3 pr-2 w-28">
                  <SortableHeader
                    label="Rank"
                    columnKey="rankDelta"
                    activeKey={sortKey}
                    sortDir={sortDir}
                    onToggle={onToggleSort}
                    align="left"
                  />
                </th>
                <th className="py-3 px-2.5">Builder / Team</th>
                <th className="py-3 px-2.5">Public Company(ies)</th>
                <th className="py-3 px-2.5 text-right">
                  <SortableHeader
                    label="Wealth Created"
                    columnKey="wealthCreated"
                    activeKey={sortKey}
                    sortDir={sortDir}
                    onToggle={onToggleSort}
                  />
                </th>
                <th className="py-3 px-2.5 text-right">
                  <SortableHeader
                    label={isNetWorthBasis ? 'Net Worth Kept' : 'Direct Stake'}
                    columnKey="netWorth"
                    activeKey={sortKey}
                    sortDir={sortDir}
                    onToggle={onToggleSort}
                  />
                </th>
                <th className="py-3 px-2.5 text-right">
                  <SortableHeader
                    label="Multiplier"
                    columnKey="multiplier"
                    activeKey={sortKey}
                    sortDir={sortDir}
                    onToggle={onToggleSort}
                  />
                </th>
                <th className="py-3 pl-2.5 pr-2 text-right">
                  <SortableHeader
                    label="Direct Jobs"
                    columnKey="employees"
                    activeKey={sortKey}
                    sortDir={sortDir}
                    onToggle={onToggleSort}
                  />
                </th>
                <th className="w-14 pr-2" aria-label="Actions" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E0]">
              {visible.map((entry, idx) => {
                const created = getEntryWealthCreated(entry, captureBasis);
                const kept = getEntryKept(entry, captureBasis);
                const total = Math.max(created + kept, 1);
                const othersPct = (created / total) * 100;
                const keptPct = 100 - othersPct;
                const mult = getEntryMultiplier(entry, captureBasis);
                const overallRank = getEntryRank(entry, captureBasis);
                const rankDelta = getEntryRankDelta(entry, captureBasis);
                const teamWeight = getEntryTeamWeightPct(entry, captureBasis);
                const subKeptLabel =
                  teamWeight != null
                    ? `${formatPercent(teamWeight)} of team`
                    : `${formatPercent(keptPct)} of cap`;

                return (
                  <tr
                    key={entry.id}
                    tabIndex={0}
                    role="button"
                    aria-label={`Inspect ${entry.displayName}, ${formatCurrencyCompact(created)} public wealth created`}
                    onClick={() => onSelectEntry(entry)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectEntry(entry);
                      }
                    }}
                    className="group cursor-pointer transition-colors hover:bg-[#F8F7F4] focus:outline-none focus-visible:bg-[#ECFDF5]/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B7A5C]"
                  >
                    {/* Rank + Forbes Delta */}
                    <td className="py-3.5 pl-3 pr-2 align-middle">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#111111] tabular-nums w-6">
                          {idx + 1}
                        </span>
                        <RankDeltaBadge delta={rankDelta} />
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-[#787872] tabular-nums">
                        Forbes #{entry.forbesRank} · All #{overallRank}
                      </div>
                    </td>

                    {/* Builder / Founding Team */}
                    <td className="py-3.5 px-2.5 align-middle">
                      <div className="flex items-center gap-3">
                        <TeamAvatarStack members={entry.members} />
                        <div className="min-w-0">
                          <div className="font-serif text-[15px] font-bold text-[#111111] group-hover:text-[#0B7A5C] transition-colors truncate">
                            {entry.displayName}
                          </div>
                          {entry.subtitle && (
                            <div className="text-[11px] text-[#5C5C58] truncate max-w-[260px]">
                              {entry.subtitle}
                            </div>
                          )}
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${roleBadgeClasses(
                                entry.primaryRole,
                              )}`}
                            >
                              {entry.isTeam
                                ? `Founding Team · ${entry.teamMembersCount}`
                                : entry.primaryRole}
                            </span>
                            {entry.leadPerson.country && (
                              <span className="text-[11px] text-[#5C5C58] truncate">
                                {entry.leadPerson.country}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Public Company(ies) */}
                    <td className="py-3.5 px-2.5 align-middle">
                      <div className="space-y-1">
                        {entry.attributions.slice(0, 2).map((a) => (
                          <div key={a.ticker} className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-medium text-[#111111]">
                              {a.companyName}
                            </span>
                            <span className="rounded-sm border border-[#E5E5E0] bg-[#F8F7F4] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#111111]">
                              {a.ticker}
                            </span>
                            {a.inBoth ? (
                              <span className="rounded-sm bg-[#111111] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white">
                                S&amp;P + NDX
                              </span>
                            ) : (
                              <span className="rounded-sm bg-neutral-100 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-[#5C5C58]">
                                {a.indices[0]}
                              </span>
                            )}
                          </div>
                        ))}
                        {entry.attributions.length > 2 && (
                          <div className="text-[11px] text-[#5C5C58]">
                            +{entry.attributions.length - 2} more attributed companies
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Wealth Created + Mini Proportional Bar */}
                    <td className="py-3.5 px-2.5 text-right align-middle">
                      <div className="font-mono text-base font-bold text-[#0B7A5C] tabular-nums">
                        {formatCurrencyCompact(created)}
                      </div>
                      <div className="ml-auto mt-1.5 flex h-1.5 w-28 overflow-hidden rounded-full bg-[#EAEAE4]">
                        <div
                          className="h-full bg-[#B45309]"
                          style={{ width: `${Math.max(keptPct, kept > 0 ? 2 : 0)}%` }}
                        />
                        <div className="h-full bg-[#0B7A5C]" style={{ width: `${othersPct}%` }} />
                      </div>
                    </td>

                    {/* Kept */}
                    <td className="py-3.5 px-2.5 text-right align-middle">
                      <div className="font-mono text-sm font-semibold text-[#111111] tabular-nums">
                        {formatCurrencyCompact(kept)}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#5C5C58] tabular-nums">
                        {subKeptLabel}
                      </div>
                    </td>

                    {/* Multiplier */}
                    <td className="py-3.5 px-2.5 text-right align-middle">
                      <span className="inline-flex items-center rounded-sm bg-[#0B7A5C]/10 px-2 py-0.5 font-mono text-xs font-bold text-[#075942] tabular-nums">
                        {formatMultiplier(mult)}
                      </span>
                    </td>

                    {/* Direct Jobs */}
                    <td className="py-3.5 pl-2.5 pr-2 text-right align-middle font-mono text-sm text-[#111111] tabular-nums">
                      {formatEmployees(entry.totalEmployees)}
                    </td>

                    <td className="pr-2.5 align-middle">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCompareEntry(entry);
                          }}
                          title={`Compare ${entry.displayName} side-by-side`}
                          aria-label={`Compare ${entry.displayName}`}
                          className="rounded p-1 text-[#888882] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-[#E5E5E0]/60 hover:text-[#111111] transition-all cursor-pointer"
                        >
                          <Scale className="h-3.5 w-3.5" />
                        </button>
                        <ChevronRight className="h-4 w-4 text-[#888882] group-hover:text-[#111111]" />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile & Tablet Editorial Cards */}
        <div className="space-y-3 lg:hidden">
          {visible.map((entry, idx) => {
            const created = getEntryWealthCreated(entry, captureBasis);
            const kept = getEntryKept(entry, captureBasis);
            const mult = getEntryMultiplier(entry, captureBasis);
            const rankDelta = getEntryRankDelta(entry, captureBasis);

            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onSelectEntry(entry)}
                className="block w-full rounded-sm border border-[#E5E5E0] bg-white p-4 text-left hover:border-[#111111] transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-sm font-bold text-[#5C5C58] tabular-nums">
                      #{idx + 1}
                    </span>
                    <TeamAvatarStack members={entry.members} />
                    <div className="min-w-0">
                      <div className="font-serif text-base font-bold text-[#111111] truncate">
                        {entry.displayName}
                      </div>
                      {entry.subtitle && (
                        <div className="text-[11px] text-[#5C5C58] truncate">
                          {entry.subtitle}
                        </div>
                      )}
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${roleBadgeClasses(
                            entry.primaryRole,
                          )}`}
                        >
                          {entry.isTeam
                            ? `Team · ${entry.teamMembersCount}`
                            : entry.primaryRole}
                        </span>
                        <RankDeltaBadge delta={rankDelta} />
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-base font-bold text-[#0B7A5C] tabular-nums">
                      {formatCurrencyCompact(created)}
                    </div>
                    <div className="font-mono text-[11px] font-semibold text-[#075942]">
                      {formatMultiplier(mult)}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EFEA] pt-2.5 text-xs text-[#5C5C58]">
                  <span className="font-medium text-[#111111]">
                    {entry.attributions.map((a) => `${a.companyName} (${a.ticker})`).join(', ')}
                  </span>
                  <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
                    <span>Kept: {formatCurrencyCompact(kept)}</span>
                    {entry.totalEmployees > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {formatEmployees(entry.totalEmployees)}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Show All / Collapse Control */}
        {entries.length > 25 && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-sm border border-[#111111] bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#111111] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
            >
              {showAll ? (
                <>Show Top 25 Only</>
              ) : (
                <>
                  Show All {entries.length} Entries
                  <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
