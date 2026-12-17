import crypto from 'node:crypto';
import * as si from 'simple-icons';

export const THEMES = {
  dark: {
    mode: 'dark',
    bg: '#0D0A14',
    bgInner: '#130E1F',
    border: '#2D1F45',
    tileBg: '#161024',
    tileBorder: '#31224D',
    text: '#F5F1FC',
    textSecondary: '#B3A4CC',
    textMuted: '#8675A3',
    accent: '#B666FF',
    accentStrong: '#D39BFF',
    accentDim: '#7C2AE8',
    badgeBg: '#23153B',
    badgeBorder: '#4C2885',
    badgeText: '#D9B8FF',
    obsidianFrame: '#161024',
    obsidianInner: '#271A40',
    squares: ['#1A1329', '#3D156E', '#6720B8', '#9333EA', '#C77DFF'],
    avatarRamp: [
      '#170D29',
      '#2B0B59',
      '#46108C',
      '#641AB8',
      '#842CE0',
      '#A84EF7',
      '#D69EFF'
    ],
    langPalette: ['#A855F7', '#38BDF8', '#34D399', '#F59E0B', '#F472B6', '#818CF8', '#94A3B8']
  },
  light: {
    mode: 'light',
    bg: '#FAF7FD',
    bgInner: '#F4EEFA',
    border: '#DFD2EE',
    tileBg: '#F4EEFA',
    tileBorder: '#D9C9EC',
    text: '#19102A',
    textSecondary: '#584773',
    textMuted: '#736190',
    accent: '#6D28D9',
    accentStrong: '#4C1D95',
    accentDim: '#8B5CF6',
    badgeBg: '#EDE5F8',
    badgeBorder: '#CBB5EA',
    badgeText: '#5B21B6',
    obsidianFrame: '#231538',
    obsidianInner: '#352054',
    squares: ['#EDE5F7', '#D3B6FA', '#A66AF0', '#7928CA', '#4C108F'],
    avatarRamp: [
      '#220A42',
      '#390E73',
      '#5316A1',
      '#6F22CC',
      '#8E38EE',
      '#AF62FF',
      '#D8ABFF'
    ],
    langPalette: ['#6D28D9', '#0284C7', '#059669', '#D97706', '#DB2777', '#4F46E5', '#64748B']
  }
};

const SIMPLE_ICON_MAP = {
  lua: si.siLua,
  godotengine: si.siGodotengine,
  rust: si.siRust,
  fivem: si.siFivem,
  blender: si.siBlender,
  threedotjs: si.siThreedotjs,
  python: si.siPython,
  typescript: si.siTypescript,
  javascript: si.siJavascript,
  react: si.siReact,
  html5: si.siHtml5,
  css: si.siCss,
  tailwindcss: si.siTailwindcss,
  nodedotjs: si.siNodedotjs,
  mysql: si.siMysql,
  git: si.siGit,
  github: si.siGithub,
  discord: si.siDiscord,
  youtube: si.siYoutube,
  instagram: si.siInstagram,
  gmail: si.siGmail
};

// Clean geometric fallback paths (24x24 viewBox) for icons removed from or absent in simple-icons
const CUSTOM_ICON_PATHS = {
  csharp: {
    hex: '9B4F96',
    svg: (color) => `
      <path d="M11.6 3.2L4.4 7.35a1.5 1.5 0 0 0-.75 1.3v6.7a1.5 1.5 0 0 0 .75 1.3l7.2 4.15a1.5 1.5 0 0 0 1.5 0l7.2-4.15a1.5 1.5 0 0 0 .75-1.3v-6.7a1.5 1.5 0 0 0-.75-1.3L13.1 3.2a1.5 1.5 0 0 0-1.5 0z" fill="none" stroke="${color}" stroke-width="1.8"/>
      <path d="M13.2 14.9a3.5 3.5 0 1 1 0-5.8" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
      <path d="M15.4 9.6v4.8M17.8 9.6v4.8M14.3 11.1h4.6M14.3 13.1h4.6" stroke="${color}" stroke-width="1.35" stroke-linecap="round"/>
    `
  },
  gamepad: {
    hex: 'A855F7',
    svg: (color) => `
      <rect x="2.5" y="6.5" width="19" height="11" rx="4.5" fill="none" stroke="${color}" stroke-width="1.9"/>
      <path d="M7.5 9.8v4.4M5.3 12h4.4" stroke="${color}" stroke-width="1.9" stroke-linecap="round"/>
      <circle cx="15.3" cy="10.8" r="1.15" fill="${color}"/>
      <circle cx="17.7" cy="13.2" r="1.15" fill="${color}"/>
    `
  },
  globe: {
    hex: 'A855F7',
    svg: (color) => `
      <circle cx="12" cy="12" r="9" fill="none" stroke="${color}" stroke-width="1.8"/>
      <ellipse cx="12" cy="12" rx="4.2" ry="9" fill="none" stroke="${color}" stroke-width="1.5"/>
      <path d="M3.5 9h17M3.5 15h17" stroke="${color}" stroke-width="1.5"/>
    `
  },
  mail: {
    hex: 'A855F7',
    svg: (color) => `
      <rect x="3" y="5.5" width="18" height="13" rx="2.2" fill="none" stroke="${color}" stroke-width="1.8"/>
      <path d="M4.2 7l7.8 5.6L19.8 7" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },
  code: {
    hex: 'A855F7',
    svg: (color) => `
      <path d="M8.5 7.5L4 12l4.5 4.5M15.5 7.5L20 12l-4.5 4.5M13.5 6l-3 12" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    `
  }
};

function relativeLuminance(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

const DARK_ICON_OVERRIDES = {
  rust: '#E6A77A',
  threedotjs: '#EDE7F9',
  github: '#F2ECFC',
  lua: '#7C9CFF',
  css: '#B784FF',
  csharp: '#C084FC',
  mysql: '#60A5FA',
  python: '#60A5FA',
  typescript: '#56A8F5',
  nodedotjs: '#6CC24A'
};

const LIGHT_ICON_OVERRIDES = {
  javascript: '#B58900',
  react: '#0284C7',
  tailwindcss: '#0891B2',
  csharp: '#7E22CE'
};

export function resolveIconColor(slug, rawHex, themeMode) {
  if (themeMode === 'dark' && DARK_ICON_OVERRIDES[slug]) {
    return DARK_ICON_OVERRIDES[slug];
  }
  if (themeMode === 'light' && LIGHT_ICON_OVERRIDES[slug]) {
    return LIGHT_ICON_OVERRIDES[slug];
  }
  const hex = `#${rawHex.replace('#', '')}`;
  const lum = relativeLuminance(hex);
  if (themeMode === 'dark' && lum < 0.14) return '#EDE7F9';
  if (themeMode === 'light' && lum > 0.72) return '#4C1D95';
  return hex;
}

export function getIconSvg(slug, themeMode, size = 24) {
  const theme = THEMES[themeMode];
  if (slug === 'htmlcss') {
    const htmlColor = resolveIconColor('html5', si.siHtml5.hex, themeMode);
    const cssColor = resolveIconColor('css', si.siCss.hex, themeMode);
    const half = (size * 0.62).toFixed(2);
    const offset = (size * 0.38).toFixed(2);
    return `<g>
      <svg x="0" y="1" width="${half}" height="${half}" viewBox="0 0 24 24"><path d="${si.siHtml5.path}" fill="${htmlColor}"/></svg>
      <svg x="${offset}" y="${offset}" width="${half}" height="${half}" viewBox="0 0 24 24"><path d="${si.siCss.path}" fill="${cssColor}"/></svg>
    </g>`;
  }

  if (CUSTOM_ICON_PATHS[slug]) {
    const custom = CUSTOM_ICON_PATHS[slug];
    const color = resolveIconColor(slug, custom.hex, themeMode);
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24">${custom.svg(color)}</svg>`;
  }

  const icon = SIMPLE_ICON_MAP[slug];
  if (icon) {
    const color = resolveIconColor(slug, icon.hex, themeMode);
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${icon.path}" fill="${color}"/></svg>`;
  }

  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24">${CUSTOM_ICON_PATHS.code.svg(theme.accent)}</svg>`;
}

export function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function shortHash(input) {
  return crypto.createHash('sha256').update(String(input)).digest('hex').slice(0, 7);
}

export function formatNumber(n) {
  const num = Number(n) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 10_000) return `${(num / 1_000).toFixed(1)}k`;
  return num.toLocaleString('en-US');
}

export function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let current = '';
  let truncated = false;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else if (lines.length < maxLines - 1) {
      if (current) lines.push(current);
      current = word;
    } else {
      truncated = true;
      break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (truncated && lines.length > 0) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = `${last.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
  }
  return lines;
}

export function cardFrame({ width, height, themeMode, title, fontCss, styleCss = '', bodySvg }) {
  const t = THEMES[themeMode];
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <title>${escapeXml(title)}</title>
  <style>
    ${fontCss}
    svg { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .mono { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    ${styleCss}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
  </style>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="18" fill="${t.bg}" stroke="${t.border}" stroke-width="2"/>
  ${bodySvg}
</svg>
`;
}
