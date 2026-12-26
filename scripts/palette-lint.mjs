import fs from 'node:fs';
import path from 'node:path';

/**
 * Automated Palette & Contrast Linter for Aizn Zero: Crossphase (Tahap 1 / REQ-UI-002 / REQ-UI-006).
 * Verifies:
 *  (a) Zero default Tailwind palette hex codes in palette.json (and src/ when --scan-src is passed)
 *  (b) True CIEDE2000 (Delta-E 2000) pairwise distance >= 15 across all 10 playable characters
 *  (c) WCAG 2.1 contrast ratio >= 4.5:1 for all text surface pairs (>= 3.0:1 for large/icon pairs)
 */

// Official Tailwind default color palette hexes (v3/v4) banned by R4 & V2
const TAILWIND_DEFAULT_HEXES = new Set(
  [
    // slate
    '#f8fafc','#f1f5f9','#e2e8f0','#cbd5e1','#94a3b8','#64748b','#475569','#334155','#1e293b','#0f172a','#020617',
    // gray
    '#f9fafb','#f3f4f6','#e5e7eb','#d1d5db','#9ca3af','#6b7280','#4b5563','#374151','#1f2937','#111827','#030712',
    // zinc
    '#fafafa','#f4f4f5','#e4e4e7','#d4d4d8','#a1a1aa','#71717a','#52525b','#3f3f46','#27272a','#18181b','#09090b',
    // red
    '#fef2f2','#fee2e2','#fecaca','#fca5a5','#f87171','#ef4444','#dc2626','#b91c1c','#991b1b','#7f1d1d','#450a0a',
    // orange
    '#fff7ed','#ffedd5','#fed7aa','#fdba74','#fb923c','#f97316','#ea580c','#c2410c','#9a3412','#7c2d12','#431407',
    // amber
    '#fffbeb','#fef3c7','#fde68a','#fcd34d','#fbbf24','#f59e0b','#d97706','#b45309','#92400e','#78350f','#451a03',
    // yellow
    '#fefce8','#fef9c3','#fef08a','#fde047','#facc15','#eab308','#ca8a04','#a16207','#854d0e','#713f12','#422006',
    // emerald
    '#ecfdf5','#d1fae5','#a7f3d0','#6ee7b7','#34d399','#10b981','#059669','#047857','#065f46','#064e3b','#022c22',
    // teal
    '#f0fdfa','#ccfbf1','#99f6e4','#5eead4','#2dd4bf','#14b8a6','#0d9488','#0f766e','#115e59','#134e4a','#042f2e',
    // cyan
    '#ecfeff','#cffafe','#a5f3fc','#67e8f9','#22d3ee','#06b6d4','#0891b2','#0e7490','#155e75','#164e63','#083344',
    // sky
    '#f0f9ff','#e0f2fe','#bae6fd','#7dd3fc','#38bdf8','#0ea5e9','#0284c7','#0369a1','#075985','#0c4a6e','#082f49',
    // blue
    '#eff6ff','#dbeafe','#bfdbfe','#93c5fd','#60a5fa','#3b82f6','#2563eb','#1d4ed8','#1e40af','#1e3a8a','#172554',
    // indigo
    '#eef2ff','#e0e7ff','#c7d2fe','#a5b4fc','#818cf8','#6366f1','#4f46e5','#4338ca','#3730a3','#312e81','#1e1b4b',
    // violet / purple / fuchsia / pink / rose
    '#f5f3ff','#ede9fe','#ddd6fe','#c4b5fd','#a78bfa','#8b5cf6','#7c3aed','#6d28d9','#5b21b6','#4c1d95','#2e1065',
    '#faf5ff','#f3e8ff','#e9d5ff','#d8b4fe','#c084fc','#a855f7','#9333ea','#7e22ce','#6b21a8','#581c87','#3b0764',
    '#fff1f2','#ffe4e6','#fecdd3','#fda4af','#fb7185','#f43f5e','#e11d48','#be123c','#9f1239','#881337','#4c0519',
  ].map((h) => h.toLowerCase()),
);

function parseHex(hex) {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function srgbToLinear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex) {
  const [r, g, b] = parseHex(hex).map(srgbToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hex1, hex2) {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function hexToLab(hex) {
  const [r, g, b] = parseHex(hex).map(srgbToLinear);
  // sRGB -> XYZ (D65)
  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
  const y = (r * 0.2126729 + g * 0.7151522 + b * 0.072175) / 1.0;
  const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * Exact CIEDE2000 color difference (Sharma, Wu, Dalal 2005).
 */
function ciede2000(hex1, hex2) {
  const [L1, a1, b1] = hexToLab(hex1);
  const [L2, a2, b2] = hexToLab(hex2);

  const deg2rad = (d) => (d * Math.PI) / 180;
  const rad2deg = (r) => (r * 180) / Math.PI;

  const C1 = Math.sqrt(a1 * a1 + b1 * b1);
  const C2 = Math.sqrt(a2 * a2 + b2 * b2);
  const Cbar = (C1 + C2) / 2;
  const Cbar7 = Math.pow(Cbar, 7);
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + Math.pow(25, 7))));

  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.sqrt(a1p * a1p + b1 * b1);
  const C2p = Math.sqrt(a2p * a2p + b2 * b2);

  const hp = (ap, bp) => {
    if (ap === 0 && bp === 0) return 0;
    const h = rad2deg(Math.atan2(bp, ap));
    return h >= 0 ? h : h + 360;
  };
  const h1p = hp(a1p, b1);
  const h2p = hp(a2p, b2);

  const dLp = L2 - L1;
  const dCp = C2p - C1p;

  let dhp = 0;
  if (C1p * C2p !== 0) {
    if (Math.abs(h2p - h1p) <= 180) dhp = h2p - h1p;
    else if (h2p - h1p > 180) dhp = h2p - h1p - 360;
    else dhp = h2p - h1p + 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(deg2rad(dhp / 2));

  const Lbarp = (L1 + L2) / 2;
  const Cbarp = (C1p + C2p) / 2;
  let hbarp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hbarp = (h1p + h2p) / 2;
    else if (h1p + h2p < 360) hbarp = (h1p + h2p + 360) / 2;
    else hbarp = (h1p + h2p - 360) / 2;
  }

  const T =
    1 -
    0.17 * Math.cos(deg2rad(hbarp - 30)) +
    0.24 * Math.cos(deg2rad(2 * hbarp)) +
    0.32 * Math.cos(deg2rad(3 * hbarp + 6)) -
    0.2 * Math.cos(deg2rad(4 * hbarp - 63));

  const dTheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
  const Cbarp7 = Math.pow(Cbarp, 7);
  const RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + Math.pow(25, 7)));
  const L50sq = Math.pow(Lbarp - 50, 2);
  const SL = 1 + (0.015 * L50sq) / Math.sqrt(20 + L50sq);
  const SC = 1 + 0.045 * Cbarp;
  const SH = 1 + 0.015 * Cbarp * T;
  const RT = -Math.sin(deg2rad(2 * dTheta)) * RC;

  return Math.sqrt(
    Math.pow(dLp / SL, 2) +
      Math.pow(dCp / SC, 2) +
      Math.pow(dHp / SH, 2) +
      RT * (dCp / SC) * (dHp / SH),
  );
}

function collectHexEntries(obj, prefix = '', out = []) {
  if (typeof obj === 'string') {
    if (/^#[0-9a-fA-F]{6}$/.test(obj.trim())) {
      out.push({ path: prefix, hex: obj.trim().toLowerCase() });
    }
  } else if (Array.isArray(obj)) {
    obj.forEach((v, i) => collectHexEntries(v, `${prefix}[${i}]`, out));
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      collectHexEntries(v, prefix ? `${prefix}.${k}` : k, out);
    }
  }
  return out;
}

function walkFiles(dir, exts, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, exts, results);
    else if (exts.some((e) => entry.name.endsWith(e))) results.push(full);
  }
  return results;
}

const args = process.argv.slice(2);
const scanSrc = args.includes('--scan-src');
const palettePath = path.resolve(
  process.cwd(),
  'docs/08-overhaul/10-visual-compendium/palette.json',
);

if (!fs.existsSync(palettePath)) {
  console.error(`FAIL: palette.json not found at ${palettePath}`);
  process.exit(1);
}

const palette = JSON.parse(fs.readFileSync(palettePath, 'utf8'));
let failures = 0;

console.log('=== 1. TAILWIND DEFAULT HEX AUDIT (palette.json) ===');
const hexEntries = collectHexEntries(palette);
const twViolations = hexEntries.filter((e) => TAILWIND_DEFAULT_HEXES.has(e.hex));
console.log(`Checked ${hexEntries.length} hex tokens in palette.json -> Tailwind collisions: ${twViolations.length}`);
if (twViolations.length > 0) {
  failures += twViolations.length;
  for (const v of twViolations) {
    console.log(`  FAIL [TW-HEX] ${v.path} = ${v.hex}`);
  }
}

console.log('\n=== 2. CHARACTER PAIRWISE CIEDE2000 DISTANCE (min >= 15.0) ===');
const charIds = Object.keys(palette.characters);
const pairResults = [];
for (let i = 0; i < charIds.length; i += 1) {
  for (let j = i + 1; j < charIds.length; j += 1) {
    const a = charIds[i];
    const b = charIds[j];
    const de = ciede2000(palette.characters[a].base, palette.characters[b].base);
    pairResults.push({ a, b, hexA: palette.characters[a].base, hexB: palette.characters[b].base, de });
  }
}
pairResults.sort((x, y) => x.de - y.de);
const deFails = pairResults.filter((p) => p.de < 15.0);
console.log(
  `Evaluated ${pairResults.length} pairs across ${charIds.length} characters -> Min Delta-E 2000: ${pairResults[0].de.toFixed(2)} (${pairResults[0].a} vs ${pairResults[0].b})`,
);
console.log('Closest 5 pairs:');
for (const p of pairResults.slice(0, 5)) {
  const status = p.de >= 15 ? 'PASS' : 'FAIL';
  console.log(`  ${status} ${p.a} (${p.hexA}) <-> ${p.b} (${p.hexB}) : dE00 = ${p.de.toFixed(2)}`);
}
if (deFails.length > 0) {
  failures += deFails.length;
}

console.log('\n=== 3. WCAG 2.1 UI CONTRAST AUDIT (>= 4.5:1 text / >= 3.0:1 large/ui) ===');
for (const pair of palette.uiContrastPairs) {
  const ratio = contrastRatio(pair.fg, pair.bg);
  const minRequired = pair.minRatio ?? 4.5;
  const pass = ratio >= minRequired;
  if (!pass) failures += 1;
  console.log(
    `  ${pass ? 'PASS' : 'FAIL'} ${pair.name}: ${pair.fg} on ${pair.bg} => ${ratio.toFixed(2)}:1 (req >= ${minRequired}:1)`,
  );
}

if (scanSrc) {
  console.log('\n=== 4. SRC/ TAILWIND DEFAULT COLOR SCAN ===');
  const srcFiles = walkFiles(path.resolve(process.cwd(), 'src'), ['.ts', '.tsx', '.css']);
  const twClassRe = /\b(?:bg|text|border|from|via|to)-(?:sky|rose|amber|slate|cyan|emerald|orange|indigo|violet|purple|pink|blue|red|green|yellow)-\d+\b/g;
  const hexRe = /#[0-9a-fA-F]{6}\b/g;
  let srcViolations = 0;
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(process.cwd(), file);
    const clsMatches = content.match(twClassRe) || [];
    const hexMatches = (content.match(hexRe) || []).filter((h) =>
      TAILWIND_DEFAULT_HEXES.has(h.toLowerCase()),
    );
    if (clsMatches.length > 0 || hexMatches.length > 0) {
      srcViolations += clsMatches.length + hexMatches.length;
      console.log(`  FAIL ${rel}: ${clsMatches.length} TW utility classes, ${hexMatches.length} TW hex literals`);
    }
  }
  console.log(`Total src/ Tailwind violations: ${srcViolations}`);
  failures += srcViolations;
}

console.log(`\nSUMMARY: ${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} FAILURE(S)`}`);
process.exit(failures === 0 ? 0 : 1);
