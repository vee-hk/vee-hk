import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { renderHeaderCard, renderAboutCard, renderStackCard } from './lib/cards-top.mjs';
import { renderStatsCard, renderLanguagesCard, renderStreakCard } from './lib/cards-data.mjs';
import {
  renderProjectsHeadingCard,
  renderProjectCard,
  renderLinkCard,
  renderFooterCard
} from './lib/cards-bottom.mjs';
import { getSampleData } from './fetch.mjs';
import { escapeXml } from './lib/theme.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');
const PREVIEW_PATH = path.join(__dirname, 'preview.html');

async function buildAvatarGrid(avatarConfig) {
  const size = avatarConfig?.gridSize || 40;
  const imgPath = path.resolve(ROOT_DIR, avatarConfig?.path || 'profile/avatar.jpg');

  const { data } = await sharp(imgPath)
    .resize(size, size, { fit: 'cover', kernel: sharp.kernel.nearest })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Compute perceptual brightness of each pixel and normalize across the image range
  const lums = new Float32Array(size * size);
  let minL = 255;
  let maxL = 0;
  for (let i = 0; i < size * size; i++) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    lums[i] = lum;
    if (lum < minL) minL = lum;
    if (lum > maxL) maxL = lum;
  }

  const span = Math.max(1, maxL - minL);
  const cells = new Uint8Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const norm = (lums[i] - minL) / span;
    cells[i] = Math.min(6, Math.max(0, Math.floor(norm * 6.999)));
  }

  return { size, cells };
}

async function loadGitHubData(config) {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && parsed.stats && Array.isArray(parsed.calendar) && parsed.calendar.length > 0) {
      return parsed;
    }
  } catch {
    // Fall back to clearly-labeled sample data when no live fetch exists yet
  }
  return getSampleData(config.username);
}

function pictureTag(name, alt, widthAttr) {
  const darkSrc = `./profile/cards/${name}-dark.svg`;
  const lightSrc = `./profile/cards/${name}-light.svg`;
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="${darkSrc}"><source media="(prefers-color-scheme: light)" srcset="${lightSrc}"><img alt="${escapeXml(alt)}" src="${darkSrc}" width="${widthAttr}"></picture>`;
}

function shouldShowTelemetry(config, data) {
  if (!data.isSample) return true;
  return Boolean(config.showTelemetryWhenSample);
}

function buildReadme(config, data) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);
  const showTelemetry = shouldShowTelemetry(config, data);

  const lines = [
    `<p align="center">${pictureTag('header', `${config.displayName} — ${config.subtitle}`, '100%')}</p>`,
    '',
    `<p align="center">${pictureTag('about', 'About — git log --graph', '100%')}</p>`,
    '',
    `<p align="center">${pictureTag('stack', 'Layered Architecture Stack — Gameplay, UI and Workflow', '100%')}</p>`,
    ''
  ];

  if (showTelemetry) {
    lines.push(
      `<p align="center">${pictureTag('stats', 'GitHub Stats Block Towers', '49%')}&nbsp;${pictureTag('languages', 'Top Languages 10x10 Grid', '49%')}</p>`,
      '',
      `<p align="center">${pictureTag('streak', '52-Week Contribution Streak Graph', '100%')}</p>`,
      ''
    );
  }

  if (projects.length > 0) {
    lines.push(`<p align="center">${pictureTag('projects-heading', 'Public Repositories', '100%')}</p>`, '');
    for (let i = 0; i < projects.length; i += 2) {
      const pair = projects.slice(i, i + 2);
      if (pair.length === 2) {
        lines.push(
          `<p align="center"><a href="${escapeXml(pair[0].url)}">${pictureTag(`project-${i + 1}`, `Project: ${pair[0].name}`, '49%')}</a>&nbsp;<a href="${escapeXml(pair[1].url)}">${pictureTag(`project-${i + 2}`, `Project: ${pair[1].name}`, '49%')}</a></p>`,
          ''
        );
      } else {
        lines.push(
          `<p align="center"><a href="${escapeXml(pair[0].url)}">${pictureTag(`project-${i + 1}`, `Project: ${pair[0].name}`, '49%')}</a></p>`,
          ''
        );
      }
    }
  }

  if (links.length > 0) {
    const linkParts = links.map(
      (link, idx) =>
        `<a href="${escapeXml(link.url)}">${pictureTag(`link-${idx + 1}`, `${link.label} — ${link.handle}`, '23.5%')}</a>`
    );
    lines.push(`<p align="center">${linkParts.join('&nbsp;')}</p>`, '');
  }

  lines.push(`<p align="center">${pictureTag('footer', `${config.footer?.command || 'git push origin main'} — ${config.footer?.status || 'Everything up-to-date'}`, '100%')}</p>`, '');

  return lines.join('\n');
}

function buildPreviewHtml(config, data) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);
  const showTelemetry = shouldShowTelemetry(config, data);

  const img = (name, alt, cls = 'full') =>
    `<img class="card ${cls}" data-card="${name}" alt="${escapeXml(alt)}" />`;

  const telemetryHtml = showTelemetry
    ? `
    <div class="row">
      ${img('stats', 'Stats', 'half')}
      ${img('languages', 'Languages', 'half')}
    </div>
    ${img('streak', 'Streak')}`
    : '';

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2);
    projectRows.push(
      `<div class="row two">${pair.map((p, idx) => `<a href="${escapeXml(p.url)}" target="_blank" rel="noreferrer">${img(`project-${i + idx + 1}`, p.name, 'full')}</a>`).join('')}</div>`
    );
  }

  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeXml(config.displayName)} — GitHub Profile Preview</title>
  <style>
    :root { --bg: #0d1117; --surface: #161b22; --border: #30363d; --text: #e6edf3; --muted: #8b949e; }
    html[data-theme="light"] { --bg: #ffffff; --surface: #f6f8fa; --border: #d0d7de; --text: #1f2328; --muted: #656d76; }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--text); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 24px 16px 64px; }
    .toolbar { max-width: 896px; margin: 0 auto 20px; display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; }
    .toolbar h1 { margin: 0; font-size: 14px; font-weight: 600; }
    .toolbar span { color: var(--muted); font-size: 12px; }
    .btn { background: #7c3aed; color: #fff; border: none; border-radius: 8px; padding: 8px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .readme { max-width: 896px; margin: 0 auto; padding: 24px; border: 1px solid var(--border); border-radius: 12px; background: var(--bg); display: flex; flex-direction: column; gap: 12px; }
    .row { display: flex; gap: 1.5%; justify-content: center; align-items: stretch; }
    .card { display: block; height: auto; border-radius: 12px; }
    .card.full { width: 100%; }
    .card.half { width: 49.25%; }
    .row a { display: block; text-decoration: none; }
    .row.two a { width: 49.25%; }
    .row.two a .card { width: 100%; }
    .row.four a { width: 23.8%; }
    .row.four a .card { width: 100%; }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <h1>GitHub Profile README Preview (896px GitHub Width)</h1>
      <span id="mode-label">Mode: Dark (Obsidian Portal)</span>
    </div>
    <button class="btn" id="toggle-btn" type="button">Switch to Light Mode</button>
  </div>
  <main class="readme">
    ${img('header', 'Header')}
    ${img('about', 'About')}
    ${img('stack', 'Stack')}${telemetryHtml}
    ${img('projects-heading', 'Projects Heading')}
    ${projectRows.join('\n    ')}
    <div class="row four">
      ${links.map((l, i) => `<a href="${escapeXml(l.url)}" target="_blank" rel="noreferrer">${img(`link-${i + 1}`, l.label, 'full')}</a>`).join('')}
    </div>
    ${img('footer', 'Footer')}
  </main>
  <script>
    const html = document.documentElement;
    const btn = document.getElementById('toggle-btn');
    const label = document.getElementById('mode-label');
    function applyTheme(mode) {
      html.setAttribute('data-theme', mode);
      document.querySelectorAll('img[data-card]').forEach((el) => {
        el.src = './cards/' + el.dataset.card + '-' + mode + '.svg';
      });
      btn.textContent = mode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
      label.textContent = mode === 'dark' ? 'Mode: Dark (Obsidian Portal)' : 'Mode: Light (Quartz & Amethyst)';
    }
    const qsMode = new URLSearchParams(location.search).get('theme');
    applyTheme(qsMode === 'light' ? 'light' : 'dark');
    btn.addEventListener('click', () => {
      applyTheme(html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
  </script>
</body>
</html>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const data = await loadGitHubData(config);
  const avatarGrid = await buildAvatarGrid(config.avatar);

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const jobs = [];
  for (const mode of ['dark', 'light']) {
    jobs.push(
      { name: `header-${mode}.svg`, render: () => renderHeaderCard(config, mode, avatarGrid) },
      { name: `about-${mode}.svg`, render: () => renderAboutCard(config, mode) },
      { name: `stack-${mode}.svg`, render: () => renderStackCard(config, mode) },
      { name: `stats-${mode}.svg`, render: () => renderStatsCard(data, mode) },
      { name: `languages-${mode}.svg`, render: () => renderLanguagesCard(data, mode) },
      { name: `streak-${mode}.svg`, render: () => renderStreakCard(data, mode) },
      { name: `projects-heading-${mode}.svg`, render: () => renderProjectsHeadingCard(config, mode) },
      { name: `footer-${mode}.svg`, render: () => renderFooterCard(config, mode) }
    );

    const projects = (config.projects || []).slice(0, 4);
    for (let i = 0; i < projects.length; i++) {
      jobs.push({
        name: `project-${i + 1}-${mode}.svg`,
        render: () => renderProjectCard(projects[i], i, mode)
      });
    }

    const links = (config.links || []).slice(0, 4);
    for (let i = 0; i < links.length; i++) {
      jobs.push({
        name: `link-${i + 1}-${mode}.svg`,
        render: () => renderLinkCard(links[i], i, mode)
      });
    }
  }

  // Remove stale project cards beyond current project count
  const existingFiles = await fs.readdir(CARDS_DIR);
  const activeNames = new Set(jobs.map((j) => j.name));
  for (const fname of existingFiles) {
    if (fname.endsWith('.svg') && !activeNames.has(fname)) {
      await fs.unlink(path.join(CARDS_DIR, fname));
    }
  }

  for (const job of jobs) {
    const svg = await job.render();
    await fs.writeFile(path.join(CARDS_DIR, job.name), svg, 'utf8');
  }

  await fs.writeFile(README_PATH, buildReadme(config, data), 'utf8');
  await fs.writeFile(PREVIEW_PATH, buildPreviewHtml(config, data), 'utf8');

  console.log(
    `Rendered ${jobs.length} SVG cards (${data.isSample ? 'sample data' : 'live GitHub data'}), README.md, and profile/preview.html.`
  );
}

main().catch((err) => {
  console.error('Render failed:', err);
  process.exit(1);
});
