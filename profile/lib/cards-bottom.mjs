import { THEMES, escapeXml, getIconSvg, wrapText, cardFrame } from './theme.mjs';
import { embedJetBrainsMono } from './fonts.mjs';

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Round to 2 decimals so generated coordinates stay compact and stable. */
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

// ---------------------------------------------------------------------------
// 1. Projects heading card
// ---------------------------------------------------------------------------

export async function renderProjectsHeadingCard(config, themeMode) {
  const mode = resolveMode(themeMode);
  const t = THEMES[mode];
  const projects = Array.isArray(config && config.projects) ? config.projects : [];

  const width = 1280;
  const height = 74;
  const rightX = width - 34;

  const countText = `${projects.length} ${projects.length === 1 ? 'repo' : 'repos'}`;
  const pillWidth = Math.round(countText.length * charWidth(11) + 24);
  const pillX = rightX - pillWidth;

  const SQUARE = 11;
  const SQUARE_GAP = 4;
  const STRIP_COUNT = 16;
  const stripWidth = STRIP_COUNT * SQUARE + (STRIP_COUNT - 1) * SQUARE_GAP;
  const stripX = pillX - 16 - stripWidth;
  const stripY = 31;

  const strip = Array.from({ length: STRIP_COUNT }, (_, i) => {
    const x = r2(stripX + i * (SQUARE + SQUARE_GAP));
    const color = t.squares[1 + (i % 4)];
    return `<rect class="hs hs${i}" x="${x}" y="${stripY}" width="${SQUARE}" height="${SQUARE}" rx="3" fill="${color}"/>`;
  }).join('\n      ');

  const bodySvg = `<g>
    <rect x="26" y="29" width="18" height="18" rx="5" fill="${t.accent}" opacity="0.22"/>
    <rect x="30" y="33" width="10" height="10" rx="2.5" fill="${t.accentStrong}"/>
    <text x="56" y="44" font-size="20" font-weight="700" fill="${t.text}">projects</text>
    <text x="166" y="44" font-size="13" fill="${t.textMuted}">// public repositories</text>
    <g>
      ${strip}
    </g>
    <g>
      <rect x="${pillX}" y="26" width="${pillWidth}" height="22" rx="11" fill="${t.badgeBg}" stroke="${t.badgeBorder}" stroke-width="1"/>
      <text x="${r2(pillX + pillWidth / 2)}" y="41" text-anchor="middle" font-size="11" font-weight="600" fill="${t.badgeText}">${escapeXml(countText)}</text>
    </g>
  </g>`;

  const styleCss = `
    .hs { animation: hsRipple 11s ease-in-out infinite; }
    ${Array.from({ length: STRIP_COUNT }, (_, i) => `.hs${i} { animation-delay: ${(i * 0.12).toFixed(2)}s; }`).join('\n    ')}
    @keyframes hsRipple {
      0%, 68% { opacity: 1; }
      76% { opacity: 0.32; }
      88%, 100% { opacity: 1; }
    }`;

  const fontCss = await embedJetBrainsMono(collectText(bodySvg));

  return cardFrame({
    width,
    height,
    themeMode: mode,
    title: 'Featured projects',
    fontCss,
    styleCss,
    bodySvg
  });
}

// ---------------------------------------------------------------------------
// 2. Project card
// ---------------------------------------------------------------------------

export async function renderProjectCard(project, index, themeMode) {
  const mode = resolveMode(themeMode);
  const t = THEMES[mode];
  const item = project && typeof project === 'object' ? project : {};

  const width = 630;
  const height = 204;
  const LEFT = 26;
  const RIGHT = width - 34;

  const name = truncate(item.name ?? 'project', 30);
  const descriptionLines = wrapText(item.description ?? '', 66, 2);
  const language = truncate(item.language ?? '', 18);
  const languageColor = item.languageColor || t.accent;

  const description = descriptionLines
    .map((line, i) => `<text x="${LEFT}" y="${72 + i * 24}" font-size="13" fill="${t.textSecondary}">${escapeXml(line)}</text>`)
    .join('\n    ');

  // Bottom row: language on the left, up to 3 auto-sized tags on the right.
  const TAG_FONT = 11;
  const TAG_PAD = 10;
  const TAG_H = 24;
  const TAG_GAP = 8;
  const TAG_Y = 158;
  const TAG_TEXT_Y = TAG_Y + 16;

  const languageEnd = LEFT + 18 + language.length * charWidth(12);
  const available = RIGHT - (languageEnd + 16);

  const allTags = (Array.isArray(item.tags) ? item.tags : [])
    .filter((tag) => typeof tag === 'string' && tag.trim().length > 0)
    .slice(0, 3);

  const tagWidths = allTags.map((tag) => Math.round(truncate(tag.trim(), 16).length * charWidth(TAG_FONT) + TAG_PAD * 2));

  let visibleTagCount = allTags.length;
  while (visibleTagCount > 0) {
    const total = tagWidths.slice(0, visibleTagCount).reduce((sum, w) => sum + w, 0) + TAG_GAP * (visibleTagCount - 1);
    if (total <= available) break;
    visibleTagCount -= 1;
  }

  let tagCursor = RIGHT;
  const tags = [];
  for (let i = visibleTagCount - 1; i >= 0; i -= 1) {
    const tagWidth = tagWidths[i];
    tagCursor -= tagWidth;
    tags.push(`<g>
      <rect x="${r2(tagCursor)}" y="${TAG_Y}" width="${tagWidth}" height="${TAG_H}" rx="5" fill="${t.tileBg}" stroke="${t.tileBorder}" stroke-width="1"/>
      <text x="${r2(tagCursor + tagWidth / 2)}" y="${TAG_TEXT_Y}" text-anchor="middle" font-size="${TAG_FONT}" font-weight="600" fill="${t.badgeText}">${escapeXml(truncate(allTags[i].trim(), 16))}</text>
    </g>`);
    tagCursor -= TAG_GAP;
  }

  const stagger = (Math.max(0, Math.floor(Number(index) || 0)) % 4) * 0.3;

  const bodySvg = `<g class="pi pi${Math.max(0, Math.floor(Number(index) || 0)) % 4}">
    <rect x="${LEFT}" y="23" width="13" height="13" rx="3.5" fill="${t.accent}" stroke="${t.accentStrong}" stroke-width="1"/>
    <text x="${LEFT + 24}" y="35" font-size="16" font-weight="700" fill="${t.text}">${escapeXml(name)}</text>
    <g transform="translate(${RIGHT - 10}, 21)" fill="none" stroke="${t.textMuted}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M1 9 L9 1"/>
      <path d="M3 1 H9 V7"/>
    </g>
    ${description}
    <line x1="${LEFT}" y1="140" x2="${RIGHT}" y2="140" stroke="${t.border}" stroke-width="1" opacity="0.7"/>
    <circle cx="${LEFT + 6}" cy="170" r="5" fill="${escapeXml(String(languageColor))}"/>
    <text x="${LEFT + 18}" y="174" font-size="12" font-weight="500" fill="${t.textSecondary}">${escapeXml(language)}</text>
    ${tags.join('\n    ')}
  </g>`;

  const styleCss = `
    .pi {
      transform-box: fill-box;
      transform-origin: center;
      animation: piEnter 12s cubic-bezier(0.22, 0.8, 0.26, 1) infinite;
      animation-delay: ${stagger.toFixed(2)}s;
    }
    @keyframes piEnter {
      0%, 68% { opacity: 1; transform: translateY(0); }
      75%, 80% { opacity: 0; transform: translateY(8px); }
      88%, 100% { opacity: 1; transform: translateY(0); }
    }`;

  const fontCss = await embedJetBrainsMono(collectText(bodySvg));

  return cardFrame({
    width,
    height,
    themeMode: mode,
    title: String(item.name ?? 'Project'),
    fontCss,
    styleCss,
    bodySvg
  });
}

// ---------------------------------------------------------------------------
// 3. Link card
// ---------------------------------------------------------------------------

export async function renderLinkCard(link, index, themeMode) {
  const mode = resolveMode(themeMode);
  const t = THEMES[mode];
  const item = link && typeof link === 'object' ? link : {};

  const width = 304;
  const height = 96;

  const TILE_X = 20;
  const TILE_Y = 25;
  const TILE = 46;

  const label = truncate(item.label ?? '', 18);
  const handle = truncate(item.handle ?? '', 26);

  const MOTIF = 9;
  const MOTIF_GAP = 3;
  const motifX = width - 16 - (MOTIF * 2 + MOTIF_GAP);
  const motifY = 14;

  const motif = [0, 1, 2, 3].map((i) => {
    const x = r2(motifX + (i % 2) * (MOTIF + MOTIF_GAP));
    const y = r2(motifY + Math.floor(i / 2) * (MOTIF + MOTIF_GAP));
    return `<rect class="lk lk${i}" x="${x}" y="${y}" width="${MOTIF}" height="${MOTIF}" rx="2.5" fill="${t.squares[2 + (i % 3)]}"/>`;
  });

  const stagger = (Math.max(0, Math.floor(Number(index) || 0)) % 4) * 0.25;

  const bodySvg = `<g>
    <rect x="${TILE_X}" y="${TILE_Y}" width="${TILE}" height="${TILE}" rx="12" fill="${t.tileBg}" stroke="${t.tileBorder}" stroke-width="1"/>
    <g transform="translate(${TILE_X + 11}, ${TILE_Y + 11})">
      ${getIconSvg(item.slug, mode, 24)}
    </g>
    <text x="80" y="45" font-size="15" font-weight="700" fill="${t.text}">${escapeXml(label)}</text>
    <text x="80" y="65" font-size="11" fill="${t.textMuted}">${escapeXml(handle)}</text>
    <g>
      ${motif.join('\n      ')}
    </g>
  </g>`;

  const styleCss = `
    .lk { animation: lkBlink 10s ease-in-out infinite; }
    .lk0 { animation-delay: ${stagger.toFixed(2)}s; }
    .lk1 { animation-delay: ${(stagger + 0.25).toFixed(2)}s; }
    .lk2 { animation-delay: ${(stagger + 0.5).toFixed(2)}s; }
    .lk3 { animation-delay: ${(stagger + 0.75).toFixed(2)}s; }
    @keyframes lkBlink {
      0%, 66% { opacity: 1; }
      76% { opacity: 0.25; }
      88%, 100% { opacity: 1; }
    }`;

  const fontCss = await embedJetBrainsMono(collectText(bodySvg));

  return cardFrame({
    width,
    height,
    themeMode: mode,
    title: String(item.label ?? 'Link'),
    fontCss,
    styleCss,
    bodySvg
  });
}

// ---------------------------------------------------------------------------
// 4. Footer card
// ---------------------------------------------------------------------------

export async function renderFooterCard(config, themeMode) {
  const mode = resolveMode(themeMode);
  const t = THEMES[mode];
  const footer = (config && config.footer) || {};

  const command = String(footer.command ?? 'git push origin main');
  const status = String(footer.status ?? 'Everything up-to-date');
  const tag = String(footer.tag ?? '');

  const width = 1280;
  const height = 126;
  const LEFT = 34;
  const RIGHT = width - 34;

  const BAR_COUNT = 40;
  const BAR_W = 22;
  const BAR_H = 14;
  const BAR_GAP = 6;
  const BAR_SPAN = BAR_COUNT * BAR_W + (BAR_COUNT - 1) * BAR_GAP;
  const BAR_X = r2((width - BAR_SPAN) / 2);
  const BAR_Y = 56;

  const baseSquares = [];
  const litSquares = [];
  for (let i = 0; i < BAR_COUNT; i += 1) {
    const x = r2(BAR_X + i * (BAR_W + BAR_GAP));
    const group = Math.floor(i / 4);
    baseSquares.push(
      `<rect x="${x}" y="${BAR_Y}" width="${BAR_W}" height="${BAR_H}" rx="3" fill="${t.squares[0]}"/>`
    );
    const barShade = t.squares[2 + Math.min(2, Math.floor((i / BAR_COUNT) * 3))];
    litSquares.push(
      `<rect class="fp fp${group}" x="${x}" y="${BAR_Y}" width="${BAR_W}" height="${BAR_H}" rx="3" fill="${barShade}"/>`
    );
  }

  const bodySvg = `<g>
    <text x="${LEFT}" y="36" font-size="15" font-weight="700" fill="${t.accent}">$</text>
    <text x="${LEFT + 20}" y="36" font-size="15" font-weight="600" fill="${t.text}">${escapeXml(command)}</text>
    <text x="${RIGHT}" y="36" text-anchor="end" font-size="12" fill="${t.textMuted}">${escapeXml(tag)}</text>
    <g>
      ${baseSquares.join('\n      ')}
      ${litSquares.join('\n      ')}
    </g>
    <g class="fs">
      <path d="M1 6 L5 10 L12 2" transform="translate(${LEFT}, 94)" fill="none" stroke="${t.accentStrong}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="${LEFT + 20}" y="104" font-size="13" font-weight="600" fill="${t.textSecondary}">${escapeXml(status)}</text>
    </g>
  </g>`;

  const styleCss = `
    .fp { animation: fpLight 12s ease-in-out infinite; }
    ${Array.from({ length: 10 }, (_, i) => `.fp${i} { animation-delay: ${(i * 0.12).toFixed(2)}s; }`).join('\n    ')}
    @keyframes fpLight {
      0%, 64% { opacity: 1; }
      71%, 76% { opacity: 0; }
      87%, 100% { opacity: 1; }
    }
    .fs { animation: fsReveal 12s ease-in-out infinite; }
    @keyframes fsReveal {
      0%, 64% { opacity: 1; }
      71%, 84% { opacity: 0; }
      90%, 100% { opacity: 1; }
    }`;

  const fontCss = await embedJetBrainsMono(collectText(bodySvg));

  return cardFrame({
    width,
    height,
    themeMode: mode,
    title: 'Footer',
    fontCss,
    styleCss,
    bodySvg
  });
}
