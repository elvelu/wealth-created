import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Masthead } from './components/Masthead';
import { HeroThesis } from './components/HeroThesis';
import { MoversStrip } from './components/MoversStrip';
import { TopBuildersVisual } from './components/TopBuildersVisual';
import { FilterBar } from './components/FilterBar';
import { SectorBreakdown } from './components/SectorBreakdown';
import { LeaderboardTable } from './components/LeaderboardTable';
import { HistoricalLegends, type HistoricalLiveCaps } from './components/HistoricalLegends';
import { PortfolioLens } from './components/PortfolioLens';
import { RippleEffectExplainer } from './components/RippleEffectExplainer';
import { MethodologySection } from './components/MethodologySection';
import { PersonDrawer } from './components/PersonDrawer';
import { Footer } from './components/Footer';
import { buildDisplayEntries } from './utils/aggregation';
import {
  getEntryKept,
  getEntryMultiplier,
  getEntryRankDelta,
  getEntryWealthCreated,
} from './utils/format';
import type {
  AmazonLiveSnapshot,
  CaptureBasis,
  DisplayEntry,
  GroupingMode,
  IndexFilter,
  RoleFilter,
  SortDirection,
  SortKey,
  WealthHistoryData,
  WealthIndexData,
} from './types/wealth';

// Code-split secondary comparison modal so the initial landing bundle stays fast
const CompareModal = lazy(() =>
  import('./components/CompareModal').then((m) => ({ default: m.CompareModal })),
);

const DEFAULT_TITLE = 'Wealth Created for Others — The Counter-Forbes Index';

function parseInitialParams() {
  const params = new URLSearchParams(window.location.search);
  const roleParam = params.get('role');
  const indexParam = params.get('index');
  const basisParam = params.get('basis');
  const groupParam = params.get('grouping');
  const sortParam = params.get('sort');
  const dirParam = params.get('dir');
  const hash = window.location.hash;

  const personParam =
    params.get('person') ??
    (hash.startsWith('#person/') ? decodeURIComponent(hash.slice('#person/'.length)) : null);

  return {
    role: (['founders', 'builders', 'all'].includes(roleParam ?? '')
      ? roleParam
      : 'founders') as RoleFilter,
    index: (['all', 'sp500', 'nasdaq100', 'both'].includes(indexParam ?? '')
      ? indexParam
      : 'all') as IndexFilter,
    sector: params.get('sector') || 'all',
    country: params.get('country') || 'all',
    basis: (['netWorth', 'directEquity'].includes(basisParam ?? '')
      ? basisParam
      : 'netWorth') as CaptureBasis,
    grouping: (['teams', 'individuals'].includes(groupParam ?? '')
      ? groupParam
      : 'teams') as GroupingMode,
    sort: (['wealthCreated', 'multiplier', 'employees', 'netWorth', 'rankDelta'].includes(
      sortParam ?? '',
    )
      ? sortParam
      : 'wealthCreated') as SortKey,
    dir: (dirParam === 'asc' ? 'asc' : 'desc') as SortDirection,
    q: params.get('q') ?? '',
    person: personParam,
  };
}

export function App() {
  const initial = useMemo(() => parseInitialParams(), []);

  const [data, setData] = useState<WealthIndexData | null>(null);
  const [history, setHistory] = useState<WealthHistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [searchQuery, setSearchQuery] = useState(initial.q);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>(initial.role);
  const [indexFilter, setIndexFilter] = useState<IndexFilter>(initial.index);
  const [sectorFilter, setSectorFilter] = useState<string>(initial.sector);
  const [countryFilter, setCountryFilter] = useState<string>(initial.country);
  const [captureBasis, setCaptureBasis] = useState<CaptureBasis>(initial.basis);
  const [groupingMode, setGroupingMode] = useState<GroupingMode>(initial.grouping);
  const [sortKey, setSortKey] = useState<SortKey>(initial.sort);
  const [sortDir, setSortDir] = useState<SortDirection>(initial.dir);
  const [selectedId, setSelectedId] = useState<string | null>(initial.person);

  const [compareOpen, setCompareOpen] = useState(false);
  const [compareLeftId, setCompareLeftId] = useState('');
  const [compareRightId, setCompareRightId] = useState('');

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetch('./data/wealth-index.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<WealthIndexData>;
      })
      .then((json) => {
        if (!active) return;
        setData(json);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message);
        setLoading(false);
      });

    fetch('./data/history.json')
      .then((res) => (res.ok ? (res.json() as Promise<WealthHistoryData>) : null))
      .then((hist) => {
        if (active && hist) setHistory(hist);
      })
      .catch(() => {
        // Optional historical series
      });

    return () => {
      active = false;
    };
  }, [reloadNonce]);

  // Sync filter state to URL query params (replaceState so typing/filtering never spams Back history)
  useEffect(() => {
    const url = new URL(window.location.href);
    const setOrDel = (key: string, val: string, def: string) => {
      if (val && val !== def) url.searchParams.set(key, val);
      else url.searchParams.delete(key);
    };
    setOrDel('role', roleFilter, 'founders');
    setOrDel('index', indexFilter, 'all');
    setOrDel('sector', sectorFilter, 'all');
    setOrDel('country', countryFilter, 'all');
    setOrDel('basis', captureBasis, 'netWorth');
    setOrDel('grouping', groupingMode, 'teams');
    setOrDel('sort', sortKey, 'wealthCreated');
    setOrDel('dir', sortDir, 'desc');
    setOrDel('q', searchQuery.trim(), '');
    window.history.replaceState(null, '', url.toString());
  }, [
    roleFilter,
    indexFilter,
    sectorFilter,
    countryFilter,
    captureBasis,
    groupingMode,
    sortKey,
    sortDir,
    searchQuery,
  ]);

  // Handle browser Back/Forward navigation for open profile drawers
  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setSelectedId(params.get('person'));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const amazonSnapshot: AmazonLiveSnapshot | null = useMemo(() => {
    if (!data) return null;
    const bezos = data.people.find((p) => p.uri === 'jeff-bezos');
    const amzn = bezos?.attributions.find((a) => a.ticker === 'AMZN');
    if (!bezos || !amzn) return null;
    return {
      marketCapUsd: amzn.marketCapUsd,
      personalStakeUsd: amzn.personalStakeUsd,
      netWorthUsd: bezos.forbesNetWorthUsd,
      createdNetWorthUsd: Math.max(0, amzn.marketCapUsd - bezos.forbesNetWorthUsd),
      createdDirectUsd: amzn.wealthCreatedForOthersUsd,
      ownershipPct: amzn.ownershipPct,
      employees: amzn.employees ?? 0,
      revenueUsd: amzn.revenueUsd ?? 0,
    };
  }, [data]);

  const historicalLiveCaps: HistoricalLiveCaps = useMemo(() => {
    const caps: HistoricalLiveCaps = {};
    if (!data) return caps;
    for (const p of data.people) {
      for (const a of p.attributions) {
        if (a.ticker === 'AAPL' || a.ticker === 'BRK.B' || a.ticker === 'WMT') {
          caps[a.ticker] = { marketCapUsd: a.marketCapUsd, employees: a.employees };
        }
      }
    }
    return caps;
  }, [data]);

  const allEntries = useMemo(() => {
    if (!data) return [];
    return buildDisplayEntries(data.people, groupingMode);
  }, [data, groupingMode]);

  const selectedEntry = useMemo(() => {
    if (!selectedId) return null;
    return (
      allEntries.find(
        (e) => e.id === selectedId || e.members.some((m) => m.uri === selectedId),
      ) ?? null
    );
  }, [allEntries, selectedId]);

  // Update browser tab title dynamically when inspecting a profile
  useEffect(() => {
    document.title = selectedEntry
      ? `${selectedEntry.displayName} — Wealth Created for Others`
      : DEFAULT_TITLE;
  }, [selectedEntry]);

  const handleSelectEntry = useCallback((entry: DisplayEntry | null) => {
    const url = new URL(window.location.href);
    if (entry) {
      setSelectedId(entry.id);
      url.searchParams.set('person', entry.id);
      url.hash = '';
      window.history.pushState({ person: entry.id }, '', url.toString());
    } else {
      setSelectedId(null);
      url.searchParams.delete('person');
      if (url.hash.startsWith('#person/')) {
        url.hash = '';
      }
      window.history.pushState({ person: null }, '', url.toString());
    }
  }, []);

  const handleSelectPersonUri = useCallback((uri: string) => {
    setGroupingMode('individuals');
    setSelectedId(uri);
    const url = new URL(window.location.href);
    url.searchParams.set('grouping', 'individuals');
    url.searchParams.set('person', uri);
    window.history.pushState({ person: uri }, '', url.toString());
  }, []);

  const handleCompareEntry = useCallback(
    (entry: DisplayEntry) => {
      setCompareLeftId(entry.id);
      const fallbackRight =
        allEntries.find((e) => e.isFounder && e.id !== entry.id)?.id ??
        allEntries.find((e) => e.id !== entry.id)?.id ??
        '';
      setCompareRightId((prev) => (prev && prev !== entry.id ? prev : fallbackRight));
      setCompareOpen(true);
    },
    [allEntries],
  );

  const handleToggleSort = useCallback(
    (key: SortKey) => {
      if (sortKey === key) {
        setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
      } else {
        setSortKey(key);
        setSortDir('desc');
      }
    },
    [sortKey],
  );

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setRoleFilter('founders');
    setIndexFilter('all');
    setSectorFilter('all');
    setCountryFilter('all');
    setSortKey('wealthCreated');
    setSortDir('desc');
  }, []);

  const countsByRole = useMemo(() => {
    return {
      founders: allEntries.filter((e) => e.isFounder).length,
      builders: allEntries.filter((e) => e.isBuilder).length,
      all: allEntries.length,
    };
  }, [allEntries]);

  // Role + Index filtered base list (used to compute available sectors, countries, and SectorBreakdown)
  const roleAndIndexEntries = useMemo(() => {
    return allEntries.filter((entry) => {
      if (roleFilter === 'founders' && !entry.isFounder) return false;
      if (roleFilter === 'builders' && !entry.isBuilder) return false;

      if (
        indexFilter === 'sp500' &&
        !entry.attributions.some((a) => a.indices.includes('S&P 500'))
      ) {
        return false;
      }
      if (
        indexFilter === 'nasdaq100' &&
        !entry.attributions.some((a) => a.indices.includes('Nasdaq-100'))
      ) {
        return false;
      }
      if (indexFilter === 'both' && !entry.attributions.some((a) => a.inBoth)) {
        return false;
      }
      return true;
    });
  }, [allEntries, roleFilter, indexFilter]);

  const availableSectors = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of roleAndIndexEntries) {
      const entrySectors = new Set(entry.attributions.map((a) => a.sector || 'Public Equity'));
      for (const s of entrySectors) {
        counts.set(s, (counts.get(s) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [roleAndIndexEntries]);

  const availableCountries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of roleAndIndexEntries) {
      const entryCountries = new Set(
        entry.members.map((m) => m.country).filter((c): c is string => Boolean(c)),
      );
      for (const c of entryCountries) {
        counts.set(c, (counts.get(c) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [roleAndIndexEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = roleAndIndexEntries.filter((entry) => {
      if (
        sectorFilter !== 'all' &&
        !entry.attributions.some((a) => (a.sector || 'Public Equity') === sectorFilter)
      ) {
        return false;
      }
      if (
        countryFilter !== 'all' &&
        !entry.members.some((m) => m.country === countryFilter)
      ) {
        return false;
      }

      if (q) {
        const hay = [
          entry.displayName,
          entry.subtitle ?? '',
          ...entry.members.flatMap((m) => [m.name, m.country, m.sourceLabel]),
          ...entry.attributions.flatMap((a) => [a.companyName, a.ticker, a.sector, a.subIndustry]),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const mult = sortDir === 'desc' ? 1 : -1;
    list.sort((a, b) => {
      let diff = 0;
      switch (sortKey) {
        case 'wealthCreated':
          diff = getEntryWealthCreated(b, captureBasis) - getEntryWealthCreated(a, captureBasis);
          break;
        case 'multiplier':
          diff = getEntryMultiplier(b, captureBasis) - getEntryMultiplier(a, captureBasis);
          break;
        case 'employees':
          diff = b.totalEmployees - a.totalEmployees;
          break;
        case 'netWorth':
          diff = getEntryKept(b, captureBasis) - getEntryKept(a, captureBasis);
          break;
        case 'rankDelta':
          diff = getEntryRankDelta(b, captureBasis) - getEntryRankDelta(a, captureBasis);
          break;
      }
      return diff * mult;
    });

    return list;
  }, [roleAndIndexEntries, sectorFilter, countryFilter, searchQuery, captureBasis, sortKey, sortDir]);

  const kpis = useMemo(() => {
    const companyMap = new Map<string, { marketCap: number; employees: number }>();
    const seenPeople = new Map<string, { nw: number; stake: number }>();

    for (const entry of filteredEntries) {
      for (const a of entry.attributions) {
        if (!companyMap.has(a.ticker)) {
          companyMap.set(a.ticker, {
            marketCap: a.marketCapUsd,
            employees: a.employees ?? 0,
          });
        }
      }
      for (const m of entry.members) {
        if (!seenPeople.has(m.uri)) {
          seenPeople.set(m.uri, {
            nw: m.forbesNetWorthUsd,
            stake: m.totalPersonalStakeUsd,
          });
        }
      }
    }

    let totalMarketCap = 0;
    let totalEmployees = 0;
    for (const c of companyMap.values()) {
      totalMarketCap += c.marketCap;
      totalEmployees += c.employees;
    }

    let rawKept = 0;
    for (const p of seenPeople.values()) {
      rawKept += captureBasis === 'netWorth' ? p.nw : p.stake;
    }

    const totalKept = Math.min(rawKept, totalMarketCap);
    const totalWealthCreated = Math.max(0, totalMarketCap - totalKept);
    const aggregateMultiplier = totalKept > 0 ? totalWealthCreated / totalKept : 0;

    return {
      totalWealthCreated,
      totalKept,
      aggregateMultiplier,
      totalEmployees,
    };
  }, [filteredEntries, captureBasis]);

  // Share of total S&P 500 market cap represented by living founders tracked in this index
  const sp500SharePct = useMemo(() => {
    const totalSp = data?.summary.sp500TotalMarketCapUsd;
    if (!data || !totalSp || totalSp <= 0) return null;
    const founderSpCaps = new Map<string, number>();
    for (const p of data.people) {
      if (!p.isFounder) continue;
      for (const a of p.attributions) {
        if (a.indices.includes('S&P 500')) {
          founderSpCaps.set(a.ticker, a.marketCapUsd);
        }
      }
    }
    const sum = Array.from(founderSpCaps.values()).reduce((acc, v) => acc + v, 0);
    return sum > 0 ? Math.min(100, (sum / totalSp) * 100) : null;
  }, [data]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    indexFilter !== 'all' ||
    sectorFilter !== 'all' ||
    countryFilter !== 'all' ||
    roleFilter !== 'founders';

  const isFilteredForSparkline =
    Boolean(searchQuery.trim()) ||
    indexFilter !== 'all' ||
    sectorFilter !== 'all' ||
    countryFilter !== 'all';

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-[#111111] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <Masthead
        summary={data?.summary ?? null}
        onFocusSearch={() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
      />

      <main id="main-content">
        {loading && (
          <div className="mx-auto max-w-7xl px-4 py-20 text-center sm:px-6 lg:px-8">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#0B7A5C] border-t-transparent" />
            <p className="mt-3 text-sm text-[#5C5C58]">
              Loading S&amp;P 500, Nasdaq-100 &amp; Forbes wealth dataset...
            </p>
          </div>
        )}

        {error && (
          <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
            <div className="rounded-sm border border-red-200 bg-red-50 p-6 text-sm text-red-900">
              <p className="font-semibold">Unable to load the latest wealth dataset.</p>
              <p className="mt-1 text-xs text-red-800/80">
                Please check your connection and try again ({error}).
              </p>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="mt-4 inline-flex items-center rounded-sm bg-[#111111] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#0B7A5C] transition-colors cursor-pointer"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {!loading && !error && data && (
          <>
            <HeroThesis
              totalWealthCreated={kpis.totalWealthCreated}
              totalKept={kpis.totalKept}
              aggregateMultiplier={kpis.aggregateMultiplier}
              totalEmployees={kpis.totalEmployees}
              visibleCount={filteredEntries.length}
              filteredEntries={filteredEntries}
              isFiltered={isFilteredForSparkline}
              sp500SharePct={sp500SharePct}
              roleFilter={roleFilter}
              captureBasis={captureBasis}
              groupingMode={groupingMode}
              amazonSnapshot={amazonSnapshot}
              history={history}
            />

            <MoversStrip
              entries={allEntries}
              history={history}
              captureBasis={captureBasis}
              onSelectEntry={handleSelectEntry}
            />

            <TopBuildersVisual
              entries={filteredEntries}
              captureBasis={captureBasis}
              onSelectEntry={handleSelectEntry}
            />

            <FilterBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              searchInputRef={searchInputRef}
              roleFilter={roleFilter}
              onRoleFilterChange={setRoleFilter}
              indexFilter={indexFilter}
              onIndexFilterChange={setIndexFilter}
              sectorFilter={sectorFilter}
              sectors={availableSectors}
              onSectorFilterChange={setSectorFilter}
              countryFilter={countryFilter}
              countries={availableCountries}
              onCountryFilterChange={setCountryFilter}
              captureBasis={captureBasis}
              onCaptureBasisChange={setCaptureBasis}
              groupingMode={groupingMode}
              onGroupingModeChange={setGroupingMode}
              sortKey={sortKey}
              onSortKeyChange={(k) => {
                setSortKey(k);
                setSortDir('desc');
              }}
              resultCount={filteredEntries.length}
              countsByRole={countsByRole}
              hasActiveFilters={hasActiveFilters}
              onResetFilters={handleResetFilters}
              onOpenCompare={() => setCompareOpen(true)}
            />

            <SectorBreakdown
              entries={roleAndIndexEntries}
              captureBasis={captureBasis}
              selectedSector={sectorFilter}
              onSelectSector={setSectorFilter}
            />

            <LeaderboardTable
              entries={filteredEntries}
              captureBasis={captureBasis}
              sortKey={sortKey}
              sortDir={sortDir}
              onToggleSort={handleToggleSort}
              onSelectEntry={handleSelectEntry}
              onCompareEntry={handleCompareEntry}
              onResetFilters={handleResetFilters}
            />

            <PortfolioLens
              people={data.people}
              entries={allEntries}
              sp500TotalMarketCapUsd={data.summary.sp500TotalMarketCapUsd}
              onSelectEntry={handleSelectEntry}
            />

            <HistoricalLegends liveCaps={historicalLiveCaps} />
            <RippleEffectExplainer amazonSnapshot={amazonSnapshot} />
            <MethodologySection
              summary={data.summary}
              entries={filteredEntries}
              history={history}
            />
          </>
        )}
      </main>

      <Footer summary={data?.summary ?? null} />

      <Suspense fallback={null}>
        {selectedEntry && (
          <PersonDrawer
            entry={selectedEntry}
            captureBasis={captureBasis}
            groupingMode={groupingMode}
            history={history}
            onClose={() => handleSelectEntry(null)}
            onCompareEntry={handleCompareEntry}
            onSelectPersonUri={handleSelectPersonUri}
          />
        )}
        {compareOpen && (
          <CompareModal
            open={compareOpen}
            entries={allEntries}
            leftId={compareLeftId}
            rightId={compareRightId}
            onChangeLeft={setCompareLeftId}
            onChangeRight={setCompareRightId}
            captureBasis={captureBasis}
            history={history}
            onClose={() => setCompareOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}

export default App;
