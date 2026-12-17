import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIR = path.resolve(__dirname, '../../node_modules/@fontsource/jetbrains-mono/files');

const WEIGHT_FILES = {
  400: 'jetbrains-mono-latin-400-normal.woff2',
  500: 'jetbrains-mono-latin-500-normal.woff2',
  600: 'jetbrains-mono-latin-600-normal.woff2',
  700: 'jetbrains-mono-latin-700-normal.woff2'
};

const rawBufferCache = new Map();
const subsetCssCache = new Map();

async function loadWeightBuffer(weight) {
  if (!rawBufferCache.has(weight)) {
    const file = WEIGHT_FILES[weight] ?? WEIGHT_FILES[400];
    const buf = await fs.readFile(path.join(FONT_DIR, file));
    rawBufferCache.set(weight, buf);
  }
  return rawBufferCache.get(weight);
}

/**
 * Subset JetBrains Mono to ONLY the unique characters used in a single SVG card
 * and return inline base64 @font-face rules so GitHub's strict <img> sandbox renders crisply.
 */
export async function embedJetBrainsMono(usedText, weights = [400, 600, 700]) {
  const uniqueChars = [...new Set(String(usedText ?? '') + ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.-·:/()')].sort().join('');
  const cacheKey = `${weights.join(',')}:${uniqueChars}`;
  if (subsetCssCache.has(cacheKey)) {
    return subsetCssCache.get(cacheKey);
  }

  const rules = [];
  for (const weight of weights) {
    const buf = await loadWeightBuffer(weight);
    const subsetBuf = await subsetFont(buf, uniqueChars, { targetFormat: 'woff2' });
    const b64 = Buffer.from(subsetBuf).toString('base64');
    rules.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${b64}) format('woff2');}`
    );
  }

  const css = rules.join('\n    ');
  subsetCssCache.set(cacheKey, css);
  return css;
}
