import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');

const EXPECTED_BASES = [
  'header',
  'about',
  'stack',
  'stats',
  'languages',
  'streak',
  'projects-heading',
  'project-1',
  'project-2',
  'project-3',
  'project-4',
  'link-1',
  'link-2',
  'link-3',
  'link-4',
  'footer'
];

const MAX_BYTES = 150 * 1024;

function checkXmlBalance(content, filename) {
  const errors = [];
  if (!content.trimStart().startsWith('<?xml') && !content.trimStart().startsWith('<svg')) {
    errors.push(`${filename}: missing XML/SVG root`);
  }
  if (!content.includes('</svg>')) {
    errors.push(`${filename}: missing closing </svg>`);
  }
  const openSvgs = (content.match(/<svg[\s>]/g) || []).length;
  const closeSvgs = (content.match(/<\/svg>/g) || []).length;
  if (openSvgs !== closeSvgs) {
    errors.push(`${filename}: unbalanced <svg> tags (${openSvgs} open vs ${closeSvgs} close)`);
  }
  if (/\bNaN\b|\bundefined\b|-Infinity|\bInfinity\b/.test(content)) {
    errors.push(`${filename}: contains NaN/undefined/Infinity`);
  }
  if (/<script[\s>]/i.test(content)) {
    errors.push(`${filename}: forbidden <script> tag inside SVG`);
  }
  if (!content.includes('prefers-reduced-motion')) {
    errors.push(`${filename}: missing prefers-reduced-motion static fallback`);
  }
  if (!content.includes('data:font/woff2;base64,')) {
    errors.push(`${filename}: missing embedded base64 JetBrains Mono font`);
  }
  return errors;
}

async function main() {
  const errors = [];
  let maxSize = 0;
  let totalSize = 0;

  for (const base of EXPECTED_BASES) {
    for (const mode of ['dark', 'light']) {
      const filename = `${base}-${mode}.svg`;
      const fullPath = path.join(CARDS_DIR, filename);
      try {
        const buf = await fs.readFile(fullPath);
        totalSize += buf.length;
        if (buf.length > maxSize) maxSize = buf.length;
        if (buf.length > MAX_BYTES) {
          errors.push(`${filename}: exceeds 150 KB cap (${(buf.length / 1024).toFixed(1)} KB)`);
        }
        const text = buf.toString('utf8');
        errors.push(...checkXmlBalance(text, filename));
      } catch {
        errors.push(`${filename}: file missing`);
      }
    }
  }

  const readme = await fs.readFile(README_PATH, 'utf8');
  for (const base of EXPECTED_BASES) {
    if (!readme.includes(`${base}-dark.svg`) || !readme.includes(`${base}-light.svg`)) {
      errors.push(`README.md: missing dark/light reference for ${base}`);
    }
  }
  if (!readme.includes('prefers-color-scheme: dark') || !readme.includes('prefers-color-scheme: light')) {
    errors.push('README.md: missing <picture> prefers-color-scheme media queries');
  }

  if (errors.length > 0) {
    console.error(`Validation FAILED (${errors.length} issue(s)):`);
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }

  console.log(
    `Validation PASSED: ${EXPECTED_BASES.length * 2} SVGs valid | max ${(maxSize / 1024).toFixed(1)} KB | total ${(totalSize / 1024).toFixed(1)} KB | README.md verified.`
  );
}

main().catch((err) => {
  console.error('Validation crashed:', err);
  process.exit(1);
});
