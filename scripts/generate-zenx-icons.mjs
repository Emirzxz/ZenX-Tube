// ZenX Tube — PWA & logo icon generator.
// Generates a cohesive set of brand icons from a single vector master.
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const pub = path.join(root, 'public');

// ---- Brand palette -------------------------------------------------------
const RED_TOP = '#FF3B52';
const RED_MID = '#F20B24';
const RED_BOT = '#D4001A';
const CHARCOAL_TOP = '#1C1C1E';
const CHARCOAL_BOT = '#050505';

// ---- Master icon (512x512) ---------------------------------------------
// A charcoal squircle tile with a bold red play mark whose apex splits
// into an "X" — the ZenX identity (play + X).
const iconSvg = `
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="tile" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${CHARCOAL_TOP}"/>
      <stop offset="100%" stop-color="${CHARCOAL_BOT}"/>
    </linearGradient>
    <linearGradient id="mark" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${RED_TOP}"/>
      <stop offset="55%" stop-color="${RED_MID}"/>
      <stop offset="100%" stop-color="${RED_BOT}"/>
    </linearGradient>
    <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#000000" flood-opacity="0.35"/>
    </filter>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="9" result="b"/>
      <feMerge>
        <feMergeNode in="b"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>

  <!-- Tile -->
  <rect width="512" height="512" rx="120" fill="url(#tile)"/>

  <!-- Subtle inner ring -->
  <rect x="34" y="34" width="444" height="444" rx="96" fill="none" stroke="#FFFFFF" stroke-opacity="0.06" stroke-width="3"/>

  <!-- Red play mark (rounded triangle) -->
  <g filter="url(#softShadow)">
    <polygon points="184,150 344,256 184,362"
             fill="url(#mark)"
             stroke="url(#mark)"
             stroke-width="34"
             stroke-linejoin="round"/>
  </g>

  <!-- White "X" crossing the apex -> ZenX -->
  <g stroke="#FFFFFF" stroke-width="16" stroke-linecap="round" filter="url(#glow)">
    <line x1="250" y1="150" x2="372" y2="352"/>
    <line x1="372" y1="150" x2="250" y2="352"/>
  </g>
</svg>`;

// ---- Maskable variant: full-bleed red tile, safe-zone mark -------------
const maskableSvg = `
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="tileM" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${RED_TOP}"/>
      <stop offset="55%" stop-color="${RED_MID}"/>
      <stop offset="100%" stop-color="${RED_BOT}"/>
    </linearGradient>
    <filter id="mShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#7A0010" flood-opacity="0.5"/>
    </filter>
  </defs>
  <rect width="512" height="512" fill="url(#tileM)"/>
  <g filter="url(#mShadow)">
    <polygon points="184,150 344,256 184,362"
             fill="#FFFFFF"
             stroke="#FFFFFF"
             stroke-width="36"
             stroke-linejoin="round"/>
  </g>
  <g stroke="#F20B24" stroke-width="18" stroke-linecap="round">
    <line x1="250" y1="150" x2="372" y2="352"/>
    <line x1="372" y1="150" x2="250" y2="352"/>
  </g>
</svg>`;

// ---- Wordmark logo (transparent, for navbar/header) --------------------
const logoSvg = `
<svg width="640" height="220" viewBox="0 0 640 220" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="markL" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${RED_TOP}"/>
      <stop offset="55%" stop-color="${RED_MID}"/>
      <stop offset="100%" stop-color="${RED_BOT}"/>
    </linearGradient>
    <linearGradient id="tileL" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${CHARCOAL_TOP}"/>
      <stop offset="100%" stop-color="${CHARCOAL_BOT}"/>
    </linearGradient>
  </defs>

  <!-- Icon tile -->
  <g transform="translate(10,10)">
    <rect width="200" height="200" rx="48" fill="url(#tileL)"/>
    <polygon points="66,52 164,100 66,148"
             fill="url(#markL)"
             stroke="url(#markL)"
             stroke-width="20"
             stroke-linejoin="round"/>
    <g stroke="#FFFFFF" stroke-width="6" stroke-linecap="round">
      <line x1="92" y1="60" x2="150" y2="140"/>
      <line x1="150" y1="60" x2="92" y2="140"/>
    </g>
  </g>

  <!-- Wordmark -->
  <text x="240" y="128" font-family="Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="86" font-weight="800" letter-spacing="-2">
    <tspan fill="#FFFFFF">Zen</tspan><tspan fill="${RED_MID}">X</tspan>
  </text>
  <text x="242" y="180" font-family="Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="38" font-weight="600" letter-spacing="9" fill="#9CA3AF">
    TUBE
  </text>
</svg>`;

// ---- Write SVGs ---------------------------------------------------------
fs.writeFileSync(path.join(pub, 'icon.svg'), iconSvg);
fs.writeFileSync(path.join(pub, 'logo.svg'), logoSvg);

// Build a minimal ICO container from PNG buffers (32-bit, PNG-encoded entries)
function buildIco(pngs) {
  const count = pngs.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(count, 4);
  const dir = Buffer.alloc(16 * count);
  let offset = 6 + 16 * count;
  pngs.forEach((png, i) => {
    const size = png.length;
    const entry = Buffer.alloc(16);
    const wd = png.readUInt32BE(16); // IHDR width
    const ht = png.readUInt32BE(20); // IHDR height
    entry.writeUInt8(wd >= 256 ? 0 : wd, 0);
    entry.writeUInt8(ht >= 256 ? 0 : ht, 1);
    entry.writeUInt8(0, 2); // color count
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bit count
    entry.writeUInt32LE(size, 8); // bytes in res
    entry.writeUInt32LE(offset, 12); // image offset
    offset += size;
    dir.set(entry, i * 16);
  });
  return Buffer.concat([header, dir, ...pngs]);
}

// ---- Generate PNGs ------------------------------------------------------
const targets = [
  { svg: iconSvg, file: 'icon-192.png', size: 192 },
  { svg: iconSvg, file: 'icon-512.png', size: 512 },
  { svg: maskableSvg, file: 'maskable-icon-192.png', size: 192 },
  { svg: maskableSvg, file: 'maskable-icon-512.png', size: 512 },
  { svg: iconSvg, file: 'apple-touch-icon.png', size: 180 },
  { svg: iconSvg, file: 'zenx-logo.png', size: 512 },
  { svg: iconSvg, file: 'pwa-icon.png', size: 512 },
];

for (const t of targets) {
  await sharp(Buffer.from(t.svg))
    .resize(t.size, t.size)
    .png({ compressionLevel: 9 })
    .toFile(path.join(pub, t.file));
  console.log('generated', t.file, `(${t.size}x${t.size})`);
}

// favicon.ico: multi-resolution ICO (16 + 32 + 48) derived from the master icon
const png16 = await sharp(Buffer.from(iconSvg)).resize(16, 16).png().toBuffer();
const png32 = await sharp(Buffer.from(iconSvg)).resize(32, 32).png().toBuffer();
const png48 = await sharp(Buffer.from(iconSvg)).resize(48, 48).png().toBuffer();
const icoBuf = buildIco([png16, png32, png48]);
fs.writeFileSync(path.join(pub, 'favicon.ico'), icoBuf);
console.log('generated favicon.ico (16/32/48)');

console.log('\nZenX Tube icons generated successfully.');
