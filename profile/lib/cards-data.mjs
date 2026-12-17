import { THEMES, escapeXml, formatNumber, cardFrame } from './theme.mjs';
import { embedJetBrainsMono } from './fonts.mjs';

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Coerce any input into a finite, non-negative-safe number (never NaN / -Infinity). */
function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Round to 2 decimals so generated path data stays compact and stable. */
function r2(value) {
  return Math.round(value * 100) / 100;
}

/** Approximate advance width of one JetBrains Mono glyph at a given font size. */
function charWidth(fontSize) {
  return fontSize * 0.6;
}

/** Collect every text node of a body SVG so the embedded font subset covers 100% of glyphs. */
function collectText(svg) {
  return String(svg).replace(/<[^>]*>/g, ' ');
}

/** Truncate a label cleanly, appending a single ellipsis when it is too long. */
function truncate(text, maxChars) {
  const value = String(text ?? '');
  return value.length > maxChars ? `${value.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…` : value;
}

function resolveMode(themeMode) {
  return THEMES[themeMode] ? themeMode : 'dark';
}

/**
 * Top header bar shared by the data cards: accent square glyph, bold label,
 * muted right subtitle (or a subtle bordered "Sample data" pill).
 */
function headerBar({ t, width, label, subtitle, isSample }) {
  const rightX = width - 26;
  let right;

  if (isSample) {
    const text = 'Sample data';
    const pillWidth = Math.round(text.length * charWidth(10) + 20);
    const pillX = rightX - pillWidth;
    right = `<g>
      <rect x="${pillX}" y="16" width="${pillWidth}" height="20" rx="10" fill="${t.badgeBg}" stroke="${t.badgeBorder}" stroke-width="1"/>
      <text x="${r2(pillX + pillWidth / 2)}" y="29.5" text-anchor="middle" font-size="10" font-weight="600" fill="${t.badgeText}">${escapeXml(text)}</text>
    </g>`;
  } else {
    right = `<text x="${rightX}" y="30" text-anchor="end" font-size="11" fill="${t.textMuted}">${escapeXml(subtitle)}</text>`;
  }

  return `<g>
    <rect x="26" y="19.5" width="11" height="11" rx="3" fill="${t.accent}"/>
    <text x="46" y="30" font-size="14" font-weight="700" fill="${t.text}">${escapeXml(label)}</text>
    ${right}
    <line x1="26" y1="46" x2="${rightX}" y2="46" stroke="${t.border}" stroke-width="1" opacity="0.7"/>
  </g>`;
}

// ---------------------------------------------------------------------------
// 1. Stats card - 5 stacked block towers
// ---------------------------------------------------------------------------

export async function renderStatsCard(data, themeMode) {
  const mode = resolveMode(themeMode);
  const t = THEMES[mode];
  const stats = (data && data.stats) || {};

  const metrics = [
    { label: 'Commits', value: Math.max(0, num(stats.commits)) },
    { label: 'PRs', value: Math.max(0, num(stats.pullRequests)) },
    { label: 'Issues', value: Math.max(0, num(stats.issues)) },
    { label: 'Stars', value: Math.max(0, num(stats.stars)) },
    { label: 'Repos', value: Math.max(0, num(stats.repos)) }
  ];

  const MAX_BLOCKS = 11;
  const BLOCK_W = 28;
  const BLOCK_H = 10;
  const BLOCK_GAP = 3;

  // Log scale keeps small and huge metrics readable; guard against a 0 / 1-only data set.
  const maxLog = Math.max(0, ...metrics.map((m) => Math.log10(Math.max(0, m.value) + 1)));

  const blocksFor = metrics.map((m) => {
    if (maxLog <= 0) return 1;
    const ratio = Math.log10(Math.max(0, m.value) + 1) / maxLog;
    return Math.min(MAX_BLOCKS, Math.max(1, Math.round(1 + ratio * (MAX_BLOCKS - 1))));
  });

  const width = 630;
  const height = 310;
  const baseY = 256;
  const columnWidth = (width - 68) / metrics.length;

  const towers = metrics
    .map((metric, i) => {
      const cx = r2(34 + columnWidth * (i + 0.5));
      const blockX = r2(cx - BLOCK_W / 2);
      const count = blocksFor[i];

      // Faint gauge track so the resting state still communicates the scale.
      const track = Array.from({ length: MAX_BLOCKS }, (_, j) => {
        const y = r2(baseY - (j + 1) * BLOCK_H - j * BLOCK_GAP);
        return `<rect x="${blockX}" y="${y}" width="${BLOCK_W}" height="${BLOCK_H}" rx="3" fill="${t.squares[0]}" opacity="0.55"/>`;
      }).join('');

      const blocks = Array.from({ length: count }, (_, j) => {
        const y = r2(baseY - (j + 1) * BLOCK_H - j * BLOCK_GAP);
        const level =
          metric.value <= 0 ? 0 : Math.min(4, 1 + Math.floor((j / Math.max(1, count - 1)) * 3));
        return `<rect class="sb sb${j}" x="${blockX}" y="${y}" width="${BLOCK_W}" height="${BLOCK_H}" rx="3" fill="${t.squares[level]}"/>`;
      }).join('');

      const topY = r2(baseY - count * BLOCK_H - (count - 1) * BLOCK_GAP);

      return `<g>
        ${track}
        ${blocks}
        <text x="${cx}" y="${r2(topY - 9)}" text-anchor="middle" font-size="15" font-weight="700" fill="${t.text}">${escapeXml(formatNumber(metric.value))}</text>
        <text x="${cx}" y="${baseY + 20}" text-anchor="middle" font-size="11" font-weight="500" fill="${t.textSecondary}">${escapeXml(metric.label)}</text>
      </g>`;
    })
    .join('\n    ');

  const bodySvg = `<g>
    ${headerBar({ t, width, label: 'stats', subtitle: 'github telemetry', isSample: Boolean(data && data.isSample) })}
    <line x1="34" y1="${baseY + 3}" x2="${width - 34}" y2="${baseY + 3}" stroke="${t.border}" stroke-width="1" opacity="0.7"/>
    ${towers}
  </g>`;

  const styleCss = `
    .sb {
      transform-box: fill-box;
      transform-origin: center;
      animation: sbBuild 12s cubic-bezier(0.22, 0.8, 0.26, 1) infinite;
    }
    ${Array.from({ length: MAX_BLOCKS }, (_, i) => `.sb${i} { animation-delay: ${(i * 0.1).toFixed(2)}s; }`).join('\n    ')}
    @keyframes sbBuild {
      0%, 68% { opacity: 1; transform: translateY(0); }
      74%, 79% { opacity: 0; transform: translateY(-9px); }
      88%, 100% { opacity: 1; transform: translateY(0); }
    }`;

  const fontCss = await embedJetBrainsMono(collectText(bodySvg));

  return cardFrame({
    width,
    height,
    themeMode: mode,
    title: 'GitHub stats',
    fontCss,
    styleCss,
    bodySvg
  });
}

// ---------------------------------------------------------------------------
// 2. Languages card - 10x10 percentage grid + legend
// ---------------------------------------------------------------------------

export async function renderLanguagesCard(data, themeMode) {
  const mode = resolveMode(themeMode);
  const t = THEMES[mode];
  const rawLanguages = Array.isArray(data && data.languages) ? data.languages : [];

  const width = 630;
  const height = 310;
  const CELL = 18;
  const CELL_GAP = 4;
  const GRID_X = 34;
  const GRID_Y = 66;
  const GRID_SIZE = 10;
  const GRID_SPAN = GRID_SIZE * CELL + (GRID_SIZE - 1) * CELL_GAP; // 216

  // Normalise the language list into at most 7 legend rows that sum to exactly 100 cells.
  const MAX_ROWS = 7;
  let entries = rawLanguages
    .filter((lang) => lang && typeof lang === 'object')
    .map((lang) => ({
      name: String(lang.name ?? ''),
      percent: Math.max(0, num(lang.percent))
    }))
    .filter((lang) => lang.name.length > 0 && lang.percent > 0);

  if (entries.length > MAX_ROWS) {
    const head = entries.slice(0, MAX_ROWS - 1);
    const tailPercent = entries.slice(MAX_ROWS - 1).reduce((sum, lang) => sum + lang.percent, 0);
    entries = [...head, { name: 'Other', percent: tailPercent }];
  }

  const totalPercent = entries.reduce((sum, lang) => sum + lang.percent, 0);
  const cellCounts = [];
  let usedCells = 0;
  entries.forEach((lang, i) => {
    const isLast = i === entries.length - 1;
    let cells;
    if (totalPercent <= 0) {
      cells = 0;
    } else if (isLast) {
      cells = Math.max(0, 100 - usedCells);
    } else {
      cells = Math.max(0, Math.min(100 - usedCells, Math.round((lang.percent / totalPercent) * 100)));
    }
    cellCounts.push(cells);
    usedCells += cells;
  });

  // Build the 100 sequential cell colours.
  const cellColors = [];
  if (entries.length === 0) {
    for (let i = 0; i < 100; i += 1) cellColors.push(t.squares[0]);
  } else {
    entries.forEach((_, i) => {
      const color = t.langPalette[i % t.langPalette.length];
      for (let c = 0; c < cellCounts[i]; c += 1) cellColors.push(color);
    });
    while (cellColors.length < 100) cellColors.push(t.langPalette[(entries.length - 1) % t.langPalette.length]);
    cellColors.length = 100;
  }

  const cells = [];
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      const index = row * GRID_SIZE + col;
      const x = r2(GRID_X + col * (CELL + CELL_GAP));
      const y = r2(GRID_Y + row * (CELL + CELL_GAP));
      const wave = (row + col) % 10;
      cells.push(
        `<rect class="lg lg${wave}" x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="3.5" fill="${cellColors[index]}"/>`
      );
    }
  }

  // Legend.
  const LEGEND_X = 286;
  const LEGEND_RIGHT = width - 34;
  const ROW_STEP = 31;
  const legendRows =
    entries.length === 0
      ? [{ name: 'No public code yet', color: t.squares[0], percentText: '' }]
      : entries.map((lang, i) => ({
          name: truncate(lang.name, 13),
          color: t.langPalette[i % t.langPalette.length],
          percentText: `${cellCounts[i]}%`
        }));

  const legendHeight = legendRows.length * ROW_STEP;
  const legendTop = r2(GRID_Y + (GRID_SPAN - legendHeight) / 2);

  const legend = legendRows
    .map((row, i) => {
      const top = r2(legendTop + i * ROW_STEP);
      return `<g>
      <rect x="${LEGEND_X}" y="${r2(top + 2)}" width="14" height="14" rx="3.5" fill="${row.color}"/>
      <text x="${LEGEND_X + 24}" y="${r2(top + 14)}" font-size="13" font-weight="600" fill="${t.text}">${escapeXml(row.name)}</text>
      <text x="${LEGEND_RIGHT}" y="${r2(top + 14)}" text-anchor="end" font-size="13" font-weight="700" fill="${t.textSecondary}">${escapeXml(row.percentText)}</text>
    </g>`;
    })
    .join('\n    ');

  const bodySvg = `<g>
    ${headerBar({ t, width, label: 'languages', subtitle: '10x10 · 1% / sq', isSample: Boolean(data && data.isSample) })}
    <g>
      ${cells.join('\n      ')}
    </g>
    <g>
      ${legend}
    </g>
  </g>`;

  const styleCss = `
    .lg { animation: lgWave 12s ease-in-out infinite; }
    ${Array.from({ length: 10 }, (_, i) => `.lg${i} { animation-delay: ${(i * 0.09).toFixed(2)}s; }`).join('\n    ')}
    @keyframes lgWave {
      0%, 68% { opacity: 1; }
      74%, 79% { opacity: 0.16; }
      88%, 100% { opacity: 1; }
    }`;

  const fontCss = await embedJetBrainsMono(collectText(bodySvg));

  return cardFrame({
    width,
    height,
    themeMode: mode,
    title: 'Top languages',
    fontCss,
    styleCss,
    bodySvg
  });
}

// ---------------------------------------------------------------------------
// 3. Streak card - 52 week contribution graph + metrics panel
// ---------------------------------------------------------------------------

function normalizeDay(day) {
  if (!day || typeof day !== 'object') return { date: '', level: 0 };
  const count = Math.max(0, num(day.count ?? day.contributions));
  const rawLevel = day.level;
  let level;
  if (rawLevel === undefined || rawLevel === null || !Number.isFinite(Number(rawLevel))) {
    level = count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 9 ? 3 : 4;
  } else {
    level = Math.max(0, Math.min(4, Math.round(Number(rawLevel))));
  }
  return { date: String(day.date ?? ''), level };
}

/** Accept calendar as [[day...], ...], [{ days: [...] }] or a flat day list. */
function normalizeWeeks(data, streak) {
  const weeks = [];
  const rawWeeks = Array.isArray(data && data.calendar)
    ? data.calendar
    : Array.isArray(streak && streak.weeks)
      ? streak.weeks
      : null;

  if (rawWeeks) {
    for (const week of rawWeeks) {
      const days = Array.isArray(week) ? week : Array.isArray(week && week.days) ? week.days : [];
      weeks.push(days.map(normalizeDay));
    }
    return weeks;
  }

  const flat = Array.isArray(streak && streak.days) ? streak.days : [];
  for (let i = 0; i < flat.length; i += 7) {
    weeks.push(flat.slice(i, i + 7).map(normalizeDay));
  }
  return weeks;
}

function shortDate(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (!match) return text.slice(0, 10);
  const month = MONTHS[Number(match[2]) - 1];
  const day = Number(match[3]);
  return month && Number.isFinite(day) ? `${month} ${day}` : text.slice(0, 10);
}

function dateRange(start, end) {
  const from = shortDate(start);
  const to = shortDate(end);
  if (from && to) return from === to ? from : `${from} – ${to}`;
  return from || to || '';
}

function metricTile({ t, x, y, w, h, label, value, sub }) {
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${t.tileBg}" stroke="${t.tileBorder}" stroke-width="1"/>
    <text x="${x + 16}" y="${y + 19}" font-size="9.5" font-weight="600" letter-spacing="1.1" fill="${t.textMuted}">${escapeXml(label)}</text>
    <text x="${x + 16}" y="${y + 42}" font-size="20" font-weight="700" fill="${t.text}">${escapeXml(value)}</text>
    <text x="${x + 16}" y="${y + 57}" font-size="10" fill="${t.textMuted}">${escapeXml(sub)}</text>
  </g>`;
}

export async function renderStreakCard(data, themeMode) {
  const mode = resolveMode(themeMode);
  const t = THEMES[mode];
  const streak = (data && data.streak) || {};

  const width = 1280;
  const height = 290;
  const CELL = 14;
  const CELL_GAP = 3.5;
  const STEP = CELL + CELL_GAP;
  const GRID_X = 34;
  const GRID_Y = 78;
  const WEEKS = 52;
  const DAYS = 7;

  const weeks = normalizeWeeks(data, streak);

  const longestDates = new Set(
    (Array.isArray(streak.longestDates) ? streak.longestDates : [])
      .map((entry) => (entry && typeof entry === 'object' ? String(entry.date ?? '') : String(entry ?? '')))
      .filter((value) => value.length > 0)
  );

  const emptyPath = [];
  const activeRects = [];
  const highlightGroups = Array.from({ length: 10 }, () => []);
  let streakCursor = 0;

  for (let w = 0; w < Math.min(WEEKS, weeks.length); w += 1) {
    const days = weeks[w] || [];
    for (let d = 0; d < Math.min(DAYS, days.length); d += 1) {
      const day = days[d];
      const x = r2(GRID_X + w * STEP);
      const y = r2(GRID_Y + d * STEP);

      if (day.level <= 0) {
        // All empty cells collapse into ONE path so the DOM stays feather light.
        emptyPath.push(
          `M${r2(x + 3)} ${y}h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z`
        );
      } else {
        activeRects.push(
          `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="3" fill="${t.squares[day.level]}"/>`
        );
      }

      if (day.date && longestDates.has(day.date)) {
        const group = streakCursor % 10;
        streakCursor += 1;
        highlightGroups[group].push(
          `<rect x="${r2(x - 1)}" y="${r2(y - 1)}" width="${CELL + 2}" height="${CELL + 2}" rx="4" fill="none" stroke="${t.accentStrong}" stroke-width="1.8"/>`
        );
      }
    }
  }

  const highlights = highlightGroups
    .map((rects, i) => (rects.length ? `<g class="st st${i}">${rects.join('')}</g>` : ''))
    .filter(Boolean)
    .join('\n      ');

  // Small legend below the graph.
  const legendY = GRID_Y + DAYS * STEP + 26;
  const legendSquares = t.squares
    .map((color, i) => `<rect x="${r2(74 + i * 15)}" y="${legendY}" width="12" height="12" rx="3" fill="${color}"/>`)
    .join('');

  const longestLegendX = 216;
  const hasHighlight = streakCursor > 0;

  // Right metrics panel.
  const PANEL_X = 985;
  const PANEL_W = 261;
  const TILE_H = 64;
  const TILE_GAP = 8;
  const TILE_Y = 62;

  const currentStreak = Math.max(0, Math.round(num(streak.currentStreak)));
  const longestStreak = Math.max(0, Math.round(num(streak.longestStreak)));
  const currentRange = currentStreak > 0 ? dateRange(streak.currentStart, streak.currentEnd) : '';
  const longestRange = longestStreak > 0 ? dateRange(streak.longestStart, streak.longestEnd) : '';

  const tiles = [
    metricTile({
      t,
      x: PANEL_X,
      y: TILE_Y,
      w: PANEL_W,
      h: TILE_H,
      label: 'TOTAL',
      value: formatNumber(streak.totalContributions),
      sub: 'past 52 weeks'
    }),
    metricTile({
      t,
      x: PANEL_X,
      y: TILE_Y + TILE_H + TILE_GAP,
      w: PANEL_W,
      h: TILE_H,
      label: 'CURRENT STREAK',
      value: `${currentStreak} days`,
      sub: currentRange || 'no active streak'
    }),
    metricTile({
      t,
      x: PANEL_X,
      y: TILE_Y + (TILE_H + TILE_GAP) * 2,
      w: PANEL_W,
      h: TILE_H,
      label: 'LONGEST STREAK',
      value: `${longestStreak} days`,
      sub: longestRange || 'no streak recorded'
    })
  ].join('\n    ');

  const bodySvg = `<g>
    ${headerBar({ t, width, label: 'streak', subtitle: '52-week contribution graph', isSample: Boolean(data && data.isSample) })}
    <g>
      ${emptyPath.length ? `<path d="${emptyPath.join('')}" fill="${t.squares[0]}"/>` : ''}
      ${activeRects.join('\n      ')}
      ${highlights}
    </g>
    <g>
      <text x="34" y="${legendY + 10}" font-size="10" fill="${t.textMuted}">Less</text>
      ${legendSquares}
      <text x="${r2(74 + 5 * 15 + 6)}" y="${legendY + 10}" font-size="10" fill="${t.textMuted}">More</text>
      ${
        hasHighlight
          ? `<rect x="${longestLegendX}" y="${legendY}" width="12" height="12" rx="3" fill="${t.squares[4]}" stroke="${t.accentStrong}" stroke-width="1.8"/>
      <text x="${longestLegendX + 20}" y="${legendY + 10}" font-size="10" fill="${t.textMuted}">longest streak</text>`
          : ''
      }
    </g>
    <g>
      ${tiles}
    </g>
  </g>`;

  const styleCss = `
    .st { animation: stPulse 12s ease-in-out infinite; }
    ${Array.from({ length: 10 }, (_, i) => `.st${i} { animation-delay: ${(i * 0.12).toFixed(2)}s; }`).join('\n    ')}
    @keyframes stPulse {
      0%, 66% { opacity: 1; }
      74%, 79% { opacity: 0; }
      89%, 100% { opacity: 1; }
    }`;

  const fontCss = await embedJetBrainsMono(collectText(bodySvg));

  return cardFrame({
    width,
    height,
    themeMode: mode,
    title: 'Contribution streak',
    fontCss,
    styleCss,
    bodySvg
  });
}
