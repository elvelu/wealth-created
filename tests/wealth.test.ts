import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvCell, sanitizeHttpsUrl } from '../src/utils/format.ts';
import { buildDisplayEntries, getCompanyAttributionMath } from '../src/utils/aggregation.ts';
import type { PersonEntry } from '../src/types/wealth.ts';

function makePerson(overrides: Partial<PersonEntry>): PersonEntry {
  return {
    uri: 'test-founder',
    name: 'Test Founder',
    forbesRank: 10,
    wealthRankFull: 1,
    wealthRankSplit: 1,
    rankDeltaFull: 9,
    rankDeltaSplit: 9,
    forbesNetWorthUsd: 100e9,
    portraitUrl: 'https://example.com/pic.jpg',
    portraitSource: 'forbes',
    country: 'United States',
    city: 'Seattle',
    sourceLabel: 'Tech',
    industries: ['Technology'],
    selfMade: true,
    selfMadeRank: 9,
    philanthropyScore: null,
    bios: [],
    abouts: [],
    primaryRole: 'Founder',
    isFounder: true,
    isBuilder: true,
    attributions: [
      {
        ticker: 'TEST',
        companyName: 'Test Corp',
        indices: ['S&P 500'],
        inBoth: false,
        sector: 'Technology',
        subIndustry: 'Software',
        headquarters: 'Seattle, WA',
        foundedYear: 2000,
        role: 'Founder',
        roleDetail: 'Founder & CEO',
        coFounderDivisor: 1,
        coFoundersNamed: ['Test Founder'],
        marketCapUsd: 1000e9,
        revenueUsd: 100e9,
        employees: 50000,
        sharePriceUsd: 100,
        personalShares: 1e9,
        personalStakeUsd: 80e9,
        ownershipPct: 8,
        wealthCreatedForOthersUsd: 920e9,
        coFounderSplitWealthUsd: 920e9,
        coFounderSplitStakeUsd: 80e9,
        wealthMultiplier: 11.5,
        dataSources: ['Forbes RTB'],
        note: null,
      },
    ],
    totalMarketCapAttributedUsd: 1000e9,
    totalPersonalStakeUsd: 80e9,
    totalWealthCreatedFullUsd: 920e9,
    totalWealthCreatedSplitUsd: 920e9,
    aggregateMultiplierFull: 11.5,
    aggregateMultiplierSplit: 11.5,
    totalEmployees: 50000,
    totalRevenueUsd: 100e9,
    excludedHoldings: [],
    ...overrides,
  };
}

test('escapeCsvCell neutralizes spreadsheet formula injection (CWE-1236)', () => {
  assert.equal(escapeCsvCell('=HYPERLINK("http://evil")'), `"'=HYPERLINK(""http://evil"")"`);
  assert.equal(escapeCsvCell('+SUM(A1:A2)'), `'+SUM(A1:A2)`);
  assert.equal(escapeCsvCell('@cmd'), `'@cmd`);
  assert.equal(escapeCsvCell('-2+3'), `'-2+3`);
  // Plain numeric types should remain numeric
  assert.equal(escapeCsvCell(-42), '-42');
  assert.equal(escapeCsvCell('Amazon, Inc.'), '"Amazon, Inc."');
});

test('sanitizeHttpsUrl blocks unsafe protocols and upgrades http/protocol-relative URLs', () => {
  assert.equal(sanitizeHttpsUrl('//cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
  assert.equal(sanitizeHttpsUrl('http://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
  assert.equal(sanitizeHttpsUrl('https://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
  assert.equal(sanitizeHttpsUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpsUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeHttpsUrl(''), null);
});

test('getCompanyAttributionMath allocates multi-ticker net worth proportionally without double-subtracting', () => {
  const multi = makePerson({
    uri: 'elon-musk',
    name: 'Elon Musk',
    forbesNetWorthUsd: 900e9,
    totalMarketCapAttributedUsd: 3500e9,
    totalPersonalStakeUsd: 900e9,
    attributions: [
      {
        ...makePerson({}).attributions[0],
        ticker: 'SPCX',
        companyName: 'SpaceX',
        marketCapUsd: 2000e9,
        personalStakeUsd: 600e9,
        wealthCreatedForOthersUsd: 1400e9,
      },
      {
        ...makePerson({}).attributions[0],
        ticker: 'TSLA',
        companyName: 'Tesla',
        marketCapUsd: 1500e9,
        personalStakeUsd: 300e9,
        wealthCreatedForOthersUsd: 1200e9,
      },
    ],
  });

  const [entry] = buildDisplayEntries([multi], 'teams');
  const spcx = getCompanyAttributionMath(entry, entry.attributions[0], 'netWorth', 'teams');
  const tsla = getCompanyAttributionMath(entry, entry.attributions[1], 'netWorth', 'teams');

  assert.equal(spcx.keptUsd + tsla.keptUsd, entry.keptNetWorthUsd);
  assert.equal(spcx.createdUsd + tsla.createdUsd, entry.wealthCreatedNetWorthUsd);
  assert.equal(spcx.createdUsd, 1400e9);
  assert.equal(tsla.createdUsd, 1200e9);
});

test('buildDisplayEntries buckets co-founders in teams mode and weights proportionally in individuals mode', () => {
  const lead = makePerson({
    uri: 'lead',
    name: 'Lead Founder',
    forbesNetWorthUsd: 200e9,
    totalPersonalStakeUsd: 180e9,
  });
  const co = makePerson({
    uri: 'co',
    name: 'Co Founder',
    primaryRole: 'Co-Founder',
    forbesNetWorthUsd: 50e9,
    totalPersonalStakeUsd: 20e9,
    attributions: [
      {
        ...makePerson({}).attributions[0],
        role: 'Co-Founder',
        roleDetail: 'Co-Founder',
        personalStakeUsd: 20e9,
      },
    ],
  });

  const teams = buildDisplayEntries([lead, co], 'teams');
  assert.equal(teams.length, 1);
  assert.equal(teams[0].isTeam, true);
  assert.equal(teams[0].wealthCreatedNetWorthUsd, 750e9);

  const indivs = buildDisplayEntries([lead, co], 'individuals');
  assert.equal(indivs.length, 2);
  const indivLead = indivs.find((e) => e.id === 'lead')!;
  const indivCo = indivs.find((e) => e.id === 'co')!;
  assert.equal(indivLead.teamWeightPct, 80);
  assert.equal(indivCo.teamWeightPct, 20);
  assert.equal(indivLead.teamWeightEqPct, 90);
  assert.equal(indivCo.teamWeightEqPct, 10);
  assert.equal(
    indivLead.wealthCreatedNetWorthUsd + indivCo.wealthCreatedNetWorthUsd,
    teams[0].wealthCreatedNetWorthUsd,
  );
});
