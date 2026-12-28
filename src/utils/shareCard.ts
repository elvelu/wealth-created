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
} from './format';
import type { CaptureBasis, DisplayEntry } from '../types/wealth';

/**
 * Render and download a crisp 1200x630 editorial PNG share card for any founder or founding team.
 */
export function downloadEntryShareCard(entry: DisplayEntry, captureBasis: CaptureBasis): void {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const created = getEntryWealthCreated(entry, captureBasis);
  const kept = getEntryKept(entry, captureBasis);
  const total = Math.max(created + kept, 1);
  const keptPct = (kept / total) * 100;
  const othersPct = 100 - keptPct;
  const mult = getEntryMultiplier(entry, captureBasis);
  const rank = getEntryRank(entry, captureBasis);
  const delta = getEntryRankDelta(entry, captureBasis);

  // Background
  ctx.fillStyle = '#F8F7F4';
  ctx.fillRect(0, 0, width, height);

  // Top editorial black masthead bar
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, width, 68);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 18px Inter, -apple-system, sans-serif';
  ctx.fillText('WEALTH CREATED FOR OTHERS', 56, 41);
  ctx.fillStyle = '#A3A3A3';
  ctx.font = '500 15px Inter, -apple-system, sans-serif';
  const basisLabel =
    captureBasis === 'netWorth' ? 'TOTAL NET WORTH BASIS' : 'DIRECT EQUITY BASIS';
  const rightMeta = `THE COUNTER-FORBES INDEX  ·  ${basisLabel}`;
  const rightMetaWidth = ctx.measureText(rightMeta).width;
  ctx.fillText(rightMeta, width - 56 - rightMetaWidth, 41);

  // Main white card
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(48, 96, width - 96, height - 168);
  ctx.strokeStyle = '#E5E5E0';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 96, width - 96, height - 168);

  // Rank & Role pill
  ctx.fillStyle = '#0B7A5C';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  const deltaStr = delta > 0 ? `  (▲ +${delta} vs Forbes #${entry.forbesRank})` : `  (Forbes #${entry.forbesRank})`;
  ctx.fillText(`RANK #${rank}${deltaStr}`, 84, 146);

  // Builder Name
  ctx.fillStyle = '#111111';
  ctx.font = '800 48px "Playfair Display", Georgia, serif';
  let displayTitle = entry.displayName;
  while (ctx.measureText(displayTitle).width > width - 190 && displayTitle.length > 10) {
    displayTitle = `${displayTitle.slice(0, -2)}…`;
  }
  ctx.fillText(displayTitle, 84, 206);

  // Company & Ticker line
  ctx.fillStyle = '#5C5C58';
  ctx.font = '500 21px Inter, -apple-system, sans-serif';
  const compLine = entry.attributions
    .slice(0, 2)
    .map((a) => `${a.companyName} (${a.ticker})`)
    .join('  ·  ');
  ctx.fillText(compLine, 84, 242);

  // KPI Grid (3 columns)
  const kpiY = 278;
  const kpiH = 128;
  const colW = (width - 168 - 32) / 3;

  const drawKpi = (
    x: number,
    label: string,
    val: string,
    sub: string,
    accent: string,
    highlight = false,
  ) => {
    ctx.fillStyle = highlight ? '#ECFDF5' : '#F8F7F4';
    ctx.fillRect(x, kpiY, colW, kpiH);
    ctx.strokeStyle = highlight ? '#0B7A5C' : '#E5E5E0';
    ctx.lineWidth = highlight ? 2 : 1.5;
    ctx.strokeRect(x, kpiY, colW, kpiH);

    ctx.fillStyle = '#5C5C58';
    ctx.font = '700 13px Inter, -apple-system, sans-serif';
    ctx.fillText(label.toUpperCase(), x + 20, kpiY + 30);

    ctx.fillStyle = accent;
    ctx.font = '700 40px "JetBrains Mono", monospace';
    ctx.fillText(val, x + 20, kpiY + 82);

    ctx.fillStyle = '#5C5C58';
    ctx.font = '500 14px Inter, -apple-system, sans-serif';
    ctx.fillText(sub, x + 20, kpiY + 110);
  };

  drawKpi(
    84,
    'Public Wealth Created',
    formatCurrencyCompact(created),
    `${formatPercent(othersPct)} unlocked for outside investors`,
    '#0B7A5C',
    true,
  );
  drawKpi(
    84 + colW + 16,
    captureBasis === 'netWorth' ? 'Net Worth Kept' : 'Direct Stock Kept',
    formatCurrencyCompact(kept),
    `${formatPercent(keptPct)} of attributed market cap`,
    '#B45309',
  );
  drawKpi(
    84 + (colW + 16) * 2,
    'Wealth Multiplier',
    formatMultiplier(mult),
    entry.totalEmployees > 0
      ? `${formatEmployees(entry.totalEmployees)} direct jobs`
      : 'Per $1 kept by builder',
    '#111111',
  );

  // Proportional bar
  const barX = 84;
  const barY = 442;
  const barW = width - 168;
  const barH = 26;
  const keptW = Math.max((keptPct / 100) * barW, kept > 0 ? 12 : 0);

  ctx.fillStyle = '#B45309';
  ctx.fillRect(barX, barY, keptW, barH);
  ctx.fillStyle = '#0B7A5C';
  ctx.fillRect(barX + keptW, barY, Math.max(0, barW - keptW), barH);

  ctx.fillStyle = '#B45309';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(`KEPT ${formatPercent(keptPct)}`, barX, barY + 48);

  const othersText = `CREATED FOR OTHERS ${formatPercent(othersPct)}`;
  ctx.fillStyle = '#0B7A5C';
  ctx.fillText(othersText, barX + barW - ctx.measureText(othersText).width, barY + 48);

  // Footer
  ctx.fillStyle = '#5C5C58';
  ctx.font = '500 15px Inter, -apple-system, sans-serif';
  ctx.fillText(
    '“Not what they kept. What they built for everyone else.”',
    56,
    height - 26,
  );
  const siteUrl = 'wealthcreatedforothers.com';
  ctx.fillStyle = '#111111';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText(siteUrl, width - 56 - ctx.measureText(siteUrl).width, height - 26);

  const link = document.createElement('a');
  const slug = entry.id.replace(/[^a-z0-9-_]/gi, '-').toLowerCase();
  link.download = `wealth-created-${slug}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
