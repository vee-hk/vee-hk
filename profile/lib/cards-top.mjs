import { THEMES, escapeXml, shortHash, getIconSvg, cardFrame } from './theme.mjs';
import { embedJetBrainsMono } from './fonts.mjs';

// Crisp 5x7 pixel bitmap font for uppercase letters, digits & punctuation
const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  ' ': ['000', '000', '000', '000', '000', '000', '000']
};

function seededNoise(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function buildRoundedSquarePath(x, y, s, r) {
  const flat = +(s - 2 * r).toFixed(1);
  const rr = +r.toFixed(1);
  return `M${+(x + r).toFixed(1)} ${+y.toFixed(1)}h${flat}q${rr} 0 ${rr} ${rr}v${flat}q0 ${rr}-${rr} ${rr}h-${flat}q-${rr} 0-${rr}-${rr}v-${flat}q0-${rr} ${rr}-${rr}z`;
}

function buildPixelSquarePath(x, y, s) {
  const ss = +s.toFixed(1);
  return `M${+x.toFixed(1)} ${+y.toFixed(1)}h${ss}v${ss}h-${ss}z`;
}

/**
 * Card 1: Header (1280 x 420)
 * Left: 40x40 rounded-square mosaic of the Minecraft Nether Portal avatar in 7 amethyst shades
 * inside a subtle obsidian portal frame.
 * Right: 5x7 pixel-font display name emerging from a contribution-square matrix + role & HK location.
 */
export async function renderHeaderCard(config, themeMode, avatarGrid) {
  const t = THEMES[themeMode];
  const width = 1280;
  const height = 420;
  const displayName = String(config.displayName || 'VEE').toUpperCase().slice(0, 8);
  const subtitle = config.subtitle || 'Hong Kong Gamer & Game Developer';
  const role = config.role || 'Building FiveM scripts, Godot games, 3D worlds & interactive UIs';
  const location = config.location || 'Hong Kong · GMT+8';
  const handle = config.username && config.username !== 'YOUR-GITHUB-USERNAME'
    ? `@${config.username}`
    : '@vee · hk';

  const usedText = `${displayName}${subtitle}${role}${location}${handle}NETHER PORTAL ONLINE`;
  const fontCss = await embedJetBrainsMono(usedText, [400, 600, 700]);

  // --- Left 40x40 Avatar Mosaic (grouped by wave + shade into compact <path>s for 60fps & tiny SVG size) ---
  const gridSize = avatarGrid.size; // 40
  const frameX = 44;
  const frameY = 44;
  const cellPitch = 8.3;
  const cellSize = 6.7;
  const cellR = 1.4;
  const gridSpan = gridSize * cellPitch - (cellPitch - cellSize); // ~330.4px
  const framePad = 10;

  // Group portal cells into 10 diagonal wave buckets x 7 color shades
  const waveBuckets = Array.from({ length: 10 }, () => Array.from({ length: 7 }, () => []));
  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      const shadeIdx = avatarGrid.cells[row * gridSize + col];
      const wave = Math.min(9, Math.floor(((row + col) / (gridSize * 2 - 2)) * 10));
      const x = frameX + col * cellPitch;
      const y = frameY + row * cellPitch;
      waveBuckets[wave][shadeIdx].push(buildPixelSquarePath(x, y, cellSize));
    }
  }

  let avatarSvg = `
  <g id="avatar-portal">
    <rect x="${(frameX - framePad - 4).toFixed(1)}" y="${(frameY - framePad - 4).toFixed(1)}" width="${(gridSpan + (framePad + 4) * 2).toFixed(1)}" height="${(gridSpan + (framePad + 4) * 2).toFixed(1)}" rx="14" fill="${t.obsidianFrame}" stroke="${t.border}" stroke-width="2"/>
    <rect x="${(frameX - framePad).toFixed(1)}" y="${(frameY - framePad).toFixed(1)}" width="${(gridSpan + framePad * 2).toFixed(1)}" height="${(gridSpan + framePad * 2).toFixed(1)}" rx="10" fill="${t.obsidianInner}" stroke="${t.accentDim}" stroke-opacity="0.45" stroke-width="1.5"/>
  `;
  for (let w = 0; w < 10; w++) {
    avatarSvg += `<g class="pw${w}">`;
    for (let s = 0; s < 7; s++) {
      if (waveBuckets[w][s].length > 0) {
        avatarSvg += `<path d="${waveBuckets[w][s].join('')}" fill="${t.avatarRamp[s]}"/>`;
      }
    }
    avatarSvg += `</g>`;
  }
  avatarSvg += `</g>`;

  // --- Right 5x7 Pixel-Font Name on Contribution Matrix ---
  const glyphs = [...displayName].map((ch) => PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[' ']);
  const letterWidths = glyphs.map((g) => g[0].length);
  const nameCols = letterWidths.reduce((sum, w) => sum + w, 0) + Math.max(0, glyphs.length - 1);

  const matrixCols = Math.max(46, nameCols + 6);
  const matrixRows = 11; // 2 padding top, 7 font height, 2 padding bottom
  const matrixX = 434;
  const matrixY = 58;
  const availW = 796;
  const mPitch = Math.min(17.2, availW / matrixCols);
  const mSize = mPitch * 0.78;
  const mRadius = Math.max(2, mSize * 0.22);
  const startCol = Math.max(2, Math.floor((matrixCols - nameCols) / 2));
  const startRow = 2;

  const activeMap = new Set();
  let cursorCol = startCol;
  for (let gi = 0; gi < glyphs.length; gi++) {
    const g = glyphs[gi];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < g[r].length; c++) {
        if (g[r][c] === '1') {
          activeMap.add(`${startRow + r},${cursorCol + c}`);
        }
      }
    }
    cursorCol += g[0].length + 1;
  }

  // Background contribution squares (quiet ambient noise, grouped by level)
  const bgLevels = [[], [], []];
  const letterWaves = Array.from({ length: 12 }, () => []);
  const sweepWaves = Array.from({ length: 12 }, () => []);

  for (let r = 0; r < matrixRows; r++) {
    for (let c = 0; c < matrixCols; c++) {
      const x = matrixX + c * mPitch;
      const y = matrixY + r * mPitch;
      const p = buildRoundedSquarePath(x, y, mSize, mRadius);
      if (activeMap.has(`${r},${c}`)) {
        const norm = Math.max(0, Math.min(0.999, (c - startCol) / Math.max(1, nameCols)));
        const bucket = Math.floor(norm * 12);
        letterWaves[bucket].push(p);
        sweepWaves[bucket].push(p);
        bgLevels[0].push(p);
      } else {
        const rnd = seededNoise(c + 17, r + 31);
        const lvl = rnd > 0.87 ? 2 : rnd > 0.68 ? 1 : 0;
        bgLevels[lvl].push(p);
      }
    }
  }

  let nameMatrixSvg = `<g id="name-matrix">`;
  nameMatrixSvg += `<path d="${bgLevels[0].join('')}" fill="${t.squares[0]}"/>`;
  if (bgLevels[1].length) nameMatrixSvg += `<path d="${bgLevels[1].join('')}" fill="${t.squares[1]}" opacity="0.55"/>`;
  if (bgLevels[2].length) nameMatrixSvg += `<path d="${bgLevels[2].join('')}" fill="${t.squares[2]}" opacity="0.42"/>`;
  for (let b = 0; b < 12; b++) {
    if (letterWaves[b].length) {
      nameMatrixSvg += `<path class="nl${b}" d="${letterWaves[b].join('')}" fill="${t.squares[3]}"/>`;
      nameMatrixSvg += `<path class="ns${b}" d="${sweepWaves[b].join('')}" fill="${t.squares[4]}"/>`;
    }
  }
  nameMatrixSvg += `</g>`;

  // CSS Keyframes (12s loop: resting finished at 0%, soft sweep, clear, ripple rebuild, rest)
  let styleCss = `
    @keyframes portalWave {
      0%, 66% { opacity: 1; }
      72%, 76% { opacity: 0.14; }
      86%, 100% { opacity: 1; }
    }
    @keyframes letterLight {
      0%, 64% { opacity: 1; }
      71%, 77% { opacity: 0; }
      87%, 100% { opacity: 1; }
    }
    @keyframes letterSweep {
      0%, 14% { opacity: 0.45; }
      22% { opacity: 1; }
      32%, 64% { opacity: 0.45; }
      71%, 78% { opacity: 0; }
      88% { opacity: 1; }
      95%, 100% { opacity: 0.45; }
    }
    @keyframes textReveal {
      0%, 66% { opacity: 1; }
      72%, 76% { opacity: 0.35; }
      86%, 100% { opacity: 1; }
    }
    .copy-block { animation: textReveal 12s ease-in-out infinite; }
  `;

  for (let w = 0; w < 10; w++) {
    const delay = (w * 0.11).toFixed(2);
    styleCss += `.pw${w} { animation: portalWave 12s ease-in-out ${delay}s infinite; }\n`;
  }
  for (let b = 0; b < 12; b++) {
    const lDelay = (b * 0.09).toFixed(2);
    const sDelay = (b * 0.08).toFixed(2);
    styleCss += `.nl${b} { animation: letterLight 12s ease-out ${lDelay}s infinite; }\n`;
    styleCss += `.ns${b} { animation: letterSweep 12s ease-in-out ${sDelay}s infinite; }\n`;
  }

  const textY = matrixY + matrixRows * mPitch + 34;
  const locPillW = Math.round(location.length * 7.8 + 46);
  const handlePillX = locPillW + 12;
  const handlePillW = Math.round(handle.length * 7.8 + 32);

  const bodySvg = `
    ${avatarSvg}
    ${nameMatrixSvg}
    <g class="copy-block">
      <text x="${matrixX}" y="${textY.toFixed(1)}" fill="${t.text}" font-size="23" font-weight="700" letter-spacing="-0.3">${escapeXml(subtitle)}</text>
      <text x="${matrixX}" y="${(textY + 32).toFixed(1)}" fill="${t.textSecondary}" font-size="14.5" font-weight="400">${escapeXml(role)}</text>

      <g transform="translate(${matrixX}, ${(textY + 52).toFixed(1)})">
        <rect x="0" y="0" width="${locPillW}" height="32" rx="8" fill="${t.badgeBg}" stroke="${t.badgeBorder}" stroke-width="1"/>
        <rect x="12" y="10" width="12" height="12" rx="2.5" fill="${t.squares[4]}"/>
        <text x="32" y="21" fill="${t.badgeText}" font-size="12.5" font-weight="600">${escapeXml(location)}</text>

        <rect x="${handlePillX}" y="0" width="${handlePillW}" height="32" rx="8" fill="${t.tileBg}" stroke="${t.tileBorder}" stroke-width="1"/>
        <text x="${handlePillX + 16}" y="21" fill="${t.textSecondary}" font-size="12.5" font-weight="600">${escapeXml(handle)}</text>
      </g>
    </g>
  `;

  return cardFrame({
    width,
    height,
    themeMode,
    title: `${displayName} — ${subtitle}`,
    fontCss,
    styleCss,
    bodySvg
  });
}

/**
 * Card 2: About (1280 x 296)
 * Git log --graph commit timeline with animated vertical branch line and square commit nodes.
 */
export async function renderAboutCard(config, themeMode) {
  const t = THEMES[themeMode];
  const width = 1280;
  const height = 296;
  const entries = (config.about || []).slice(0, 4);

  const enriched = entries.map((item, idx) => ({
    hash: shortHash(`${idx}:${item.message}`),
    message: item.message,
    date: item.date || 'recent',
    isHead: idx === 0
  }));

  const usedText = `about git log --graph --oneline (HEAD -> main) ${enriched.map((e) => `${e.hash}${e.message}${e.date}`).join('')}`;
  const fontCss = await embedJetBrainsMono(usedText, [400, 600, 700]);

  const startY = 104;
  const rowGap = 48;
  const branchX = 56;
  const lineLen = Math.max(40, (enriched.length - 1) * rowGap);

  let rowsSvg = '';
  for (let i = 0; i < enriched.length; i++) {
    const item = enriched[i];
    const y = startY + i * rowGap;
    const nodeFill = i === 0 ? t.squares[4] : t.squares[Math.max(1, 3 - Math.floor(i / 2))];
    const msgX = item.isHead ? 334 : 182;

    rowsSvg += `
    <g class="commit c${i}">
      <rect x="${branchX - 7}" y="${y - 7}" width="14" height="14" rx="3" fill="${nodeFill}" stroke="${t.bg}" stroke-width="2.5"/>
      <text x="86" y="${y + 5}" fill="${t.accent}" font-size="14" font-weight="700">${escapeXml(item.hash)}</text>
      ${
        item.isHead
          ? `<rect x="172" y="${y - 13}" width="146" height="24" rx="6" fill="${t.badgeBg}" stroke="${t.badgeBorder}" stroke-width="1"/>
             <text x="183" y="${y + 3}" fill="${t.badgeText}" font-size="12" font-weight="700">(HEAD -&gt; main)</text>`
          : ''
      }
      <text x="${msgX}" y="${y + 5}" fill="${t.text}" font-size="14.5" font-weight="${item.isHead ? '600' : '400'}">${escapeXml(item.message)}</text>
      <text x="${width - 42}" y="${y + 5}" text-anchor="end" fill="${t.textMuted}" font-size="13" font-weight="500">${escapeXml(item.date)}</text>
    </g>`;
  }

  let styleCss = `
    @keyframes drawBranch {
      0%, 66% { stroke-dashoffset: 0; opacity: 1; }
      73%, 77% { stroke-dashoffset: ${lineLen}; opacity: 0.2; }
      89%, 100% { stroke-dashoffset: 0; opacity: 1; }
    }
    @keyframes commitPop {
      0%, 66% { opacity: 1; transform: translateX(0); }
      72%, 77% { opacity: 0; transform: translateX(-8px); }
      88%, 100% { opacity: 1; transform: translateX(0); }
    }
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawBranch 12s ease-in-out infinite;
    }
  `;
  for (let i = 0; i < enriched.length; i++) {
    const delay = (i * 0.22).toFixed(2);
    styleCss += `.c${i} { animation: commitPop 12s ease-out ${delay}s infinite; }\n`;
  }

  const bodySvg = `
    <g id="card-header">
      <rect x="38" y="28" width="12" height="12" rx="2.5" fill="${t.squares[4]}"/>
      <text x="60" y="39" fill="${t.text}" font-size="15" font-weight="700">about</text>
      <text x="128" y="39" fill="${t.textMuted}" font-size="13.5" font-weight="400">git log --graph --oneline</text>
      <text x="${width - 42}" y="39" text-anchor="end" fill="${t.textMuted}" font-size="12.5" font-weight="600">${enriched.length} commits</text>
      <line x1="38" y1="58" x2="${width - 38}" y2="58" stroke="${t.border}" stroke-width="1"/>
    </g>
    <line class="branch-line" x1="${branchX}" y1="${startY}" x2="${branchX}" y2="${startY + lineLen}" stroke="${t.accentDim}" stroke-width="2.5" stroke-linecap="round"/>
    ${rowsSvg}
  `;

  return cardFrame({
    width,
    height,
    themeMode,
    title: 'About — git log --graph',
    fontCss,
    styleCss,
    bodySvg
  });
}

/**
 * Card 3: Layered Architecture Stack (1280 x 362)
 * Organizes tools logically by architectural layer (Gameplay & 3D -> UI & Frontend -> Data & Workflow),
 * pairing each icon with its concrete engineering role rather than dumping a flat icon cloud.
 */
export async function renderStackCard(config, themeMode) {
  const t = THEMES[themeMode];
  const width = 1280;
  const layers = Array.isArray(config.stackLayers) && config.stackLayers.length > 0
    ? config.stackLayers.slice(0, 3)
    : [
        {
          id: '01',
          title: 'STACK',
          caption: 'Tools & languages',
          items: (config.stack || []).slice(0, 3).map((x) => ({ ...x, role: '' }))
        }
      ];

  const rowH = 78;
  const rowGap = 14;
  const startY = 76;
  const height = startY + layers.length * rowH + Math.max(0, layers.length - 1) * rowGap + 24;
  const totalItems = layers.reduce((sum, l) => sum + (l.items?.length || 0), 0);

  const allTextParts = [
    `stack architecture gameplay interface workflow ${layers.length} layers ${totalItems} tools`
  ];
  for (const layer of layers) {
    allTextParts.push(`${layer.id} ${layer.title} ${layer.caption}`);
    for (const item of layer.items || []) {
      allTextParts.push(`${item.name} ${item.role || ''}`);
    }
  }
  const fontCss = await embedJetBrainsMono(allTextParts.join(' '), [400, 600, 700]);

  const padX = 38;
  const labelW = 266;
  const cardsStartX = padX + labelW + 20;
  const cardsSpan = width - padX - cardsStartX;
  const cardGap = 14;

  let rowsSvg = '';
  let styleCss = `
    @keyframes tileFlip {
      0%, 68% { opacity: 1; transform: translateY(0); }
      74%, 79% { opacity: 0; transform: translateY(6px); }
      89%, 100% { opacity: 1; transform: translateY(0); }
    }
  `;

  let tileIdx = 0;
  for (let r = 0; r < layers.length; r++) {
    const layer = layers[r];
    const items = (layer.items || []).slice(0, 4);
    const y = startY + r * (rowH + rowGap);
    const accentColor = t.squares[4 - Math.min(2, r)];
    const tileW = (cardsSpan - cardGap * Math.max(0, items.length - 1)) / Math.max(1, items.length);

    rowsSvg += `
    <g id="layer-${r}">
      <rect x="${padX}" y="${y}" width="${labelW}" height="${rowH}" rx="12" fill="${t.bgInner}" stroke="${t.border}" stroke-width="1"/>
      <rect x="${padX}" y="${y + 14}" width="4" height="${rowH - 28}" rx="2" fill="${accentColor}"/>
      <text x="${padX + 18}" y="${y + 33}" fill="${t.accent}" font-size="11" font-weight="700" letter-spacing="0.8">${escapeXml(layer.id)} · ${escapeXml(layer.title)}</text>
      <text x="${padX + 18}" y="${y + 54}" fill="${t.textSecondary}" font-size="12" font-weight="400">${escapeXml(layer.caption)}</text>
    </g>`;

    for (let c = 0; c < items.length; c++) {
      const item = items[c];
      const x = cardsStartX + c * (tileW + cardGap);
      const delay = (r * 0.24 + c * 0.1).toFixed(2);
      const pipShade = t.squares[2 + ((r + c) % 3)];
      const iconBox = 44;
      const iconBoxX = x + 16;
      const iconBoxY = y + (rowH - iconBox) / 2;

      styleCss += `.tk${tileIdx} { animation: tileFlip 13s ease-out ${delay}s infinite; }\n`;

      rowsSvg += `
      <g class="tk${tileIdx}">
        <rect x="${x.toFixed(1)}" y="${y}" width="${tileW.toFixed(1)}" height="${rowH}" rx="12" fill="${t.tileBg}" stroke="${t.tileBorder}" stroke-width="1.2"/>
        <rect x="${(x + tileW - 16).toFixed(1)}" y="${y + 10}" width="6" height="6" rx="1.5" fill="${pipShade}" opacity="0.85"/>
        <rect x="${iconBoxX.toFixed(1)}" y="${iconBoxY.toFixed(1)}" width="${iconBox}" height="${iconBox}" rx="10" fill="${t.bg}" stroke="${t.border}" stroke-width="1"/>
        <g transform="translate(${(iconBoxX + 9).toFixed(1)}, ${(iconBoxY + 9).toFixed(1)})">
          ${getIconSvg(item.slug, themeMode, 26)}
        </g>
        <text x="${(iconBoxX + iconBox + 14).toFixed(1)}" y="${y + 34}" fill="${t.text}" font-size="14.5" font-weight="700">${escapeXml(item.name)}</text>
        <text x="${(iconBoxX + iconBox + 14).toFixed(1)}" y="${y + 54}" fill="${t.textMuted}" font-size="11.5" font-weight="400">${escapeXml(item.role || '')}</text>
      </g>`;

      tileIdx += 1;
    }
  }

  const badgeText = `${layers.length} layers · ${totalItems} tools`;
  const badgeW = Math.round(badgeText.length * 7.6 + 24);

  const bodySvg = `
    <g id="card-header">
      <rect x="38" y="28" width="12" height="12" rx="2.5" fill="${t.squares[4]}"/>
      <text x="60" y="39" fill="${t.text}" font-size="15" font-weight="700">stack</text>
      <text x="128" y="39" fill="${t.textMuted}" font-size="13.5" font-weight="400">architecture // gameplay -&gt; interface -&gt; workflow</text>
      <rect x="${width - 38 - badgeW}" y="22" width="${badgeW}" height="24" rx="6" fill="${t.badgeBg}" stroke="${t.badgeBorder}" stroke-width="1"/>
      <text x="${width - 38 - badgeW / 2}" y="38" text-anchor="middle" fill="${t.badgeText}" font-size="12" font-weight="700">${escapeXml(badgeText)}</text>
      <line x1="38" y1="58" x2="${width - 38}" y2="58" stroke="${t.border}" stroke-width="1"/>
    </g>
    ${rowsSvg}
  `;

  return cardFrame({
    width,
    height,
    themeMode,
    title: `Architecture Stack (${layers.length} layers, ${totalItems} tools)`,
    fontCss,
    styleCss,
    bodySvg
  });
}
