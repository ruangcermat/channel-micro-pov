#!/usr/bin/env node
/**
 * core/render_comparison_sheet.mjs
 * Generates img2threejs side-by-side comparison_sheet_characters.png:
 *   Row 1: Mas Dimas   — Reference Photo | Three.js Front | Three.js 3/4 View
 *   Row 2: KecoakClay  — Reference Photo | Three.js Front | Three.js 3/4 View
 *   Row 3: SandalIjo   — Reference Photo | Three.js Top-Front | Three.js 3/4 View
 */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(STUDIO_DIR, '..', '..');

const args = process.argv.slice(2);
const getOpt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};

const OUT_PATH = path.resolve(REPO_ROOT, getOpt('--out', '04_episodes/ep001_kecoak_dapur/comparison_sheet_characters.png'));
const REF_MAS_DIMAS = getOpt('--ref-mas-dimas', '/home/antigravity/image_20261129052812.jpg');
const REF_KECOAK = getOpt('--ref-kecoak', '/home/antigravity/image_20261129052758.jpg');
const REF_SANDAL = getOpt('--ref-sandal', '/home/antigravity/Polymer_clay_rubber_flip-flop_257e70c4.jpg');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

function startServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      if (cleanUrl === '/favicon.ico') { res.writeHead(204); res.end(); return; }
      const fullPath = path.resolve(rootDir, '.' + cleanUrl);
      if (!fullPath.startsWith(rootDir) || !fs.existsSync(fullPath)) {
        res.writeHead(404); res.end('Not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fullPath)] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` }));
  });
}

function fileToDataUrl(p) {
  if (!fs.existsSync(p)) return null;
  const ext = path.extname(p).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';
  return `data:${ext};base64,${fs.readFileSync(p).toString('base64')}`;
}

const { server, baseUrl } = await startServer(REPO_ROOT);
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: [
    '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl',
    '--ignore-gpu-blocklist', '--force-color-profile=srgb',
  ],
});

try {
  const CELL = 440;
  const page = await browser.newPage({ viewport: { width: CELL, height: CELL } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(`${baseUrl}/03_pipeline/threejs_studio/core/character_turntable.html?w=${CELL}&h=${CELL}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.READY === true);
  if (errors.length) throw new Error(errors.join('\n'));

  const assets = [
    { id: 'mas_dimas', name: 'MAS DIMAS (Sculpted Head/Jaw, 22 Hair Locks, Lofted Shirt, 5-Finger Hands)', ref: fileToDataUrl(REF_MAS_DIMAS) },
    { id: 'kecoak',    name: 'KECOAK CLAY (Big Expressive Eyes, Curved Antennae, Dorsal Elytra, 6 Legs, Cerci)', ref: fileToDataUrl(REF_KECOAK) },
    { id: 'sandal',    name: 'SANDAL IJO (Grooved Green Top + Off-White Bottom Sole + Continuous Y-Strap)', ref: fileToDataUrl(REF_SANDAL) },
  ];

  const rows = [];
  for (const a of assets) {
    await page.evaluate(({ id }) => window.renderAssetView(id, 'front'), a);
    const frontB64 = (await page.screenshot({ type: 'png' })).toString('base64');

    await page.evaluate(({ id }) => window.renderAssetView(id, 'three_quarter'), a);
    const tqB64 = (await page.screenshot({ type: 'png' })).toString('base64');

    rows.push({
      name: a.name,
      refUrl: a.ref,
      frontUrl: 'data:image/png;base64,' + frontB64,
      tqUrl: 'data:image/png;base64,' + tqB64,
    });
  }
  await page.close();

  const compPage = await browser.newPage({ viewport: { width: 1450, height: 1550 } });
  const pad = 18;
  const titleH = 62;
  const rowHdrH = 38;
  const colHdrH = 28;
  const sheetW = pad * 4 + CELL * 3;
  const sheetH = titleH + rows.length * (rowHdrH + colHdrH + CELL + pad) + pad;

  const sheetB64 = await compPage.evaluate(async ({ rows, CELL, pad, titleH, rowHdrH, colHdrH, sheetW, sheetH }) => {
    const cv = document.createElement('canvas');
    cv.width = sheetW;
    cv.height = sheetH;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#12151C';
    ctx.fillRect(0, 0, sheetW, sheetH);

    // Header banner
    ctx.fillStyle = '#1B202C';
    ctx.fillRect(0, 0, sheetW, titleH);
    ctx.fillStyle = '#F7C924';
    ctx.fillRect(0, titleH - 3, sheetW, 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 22px "DejaVu Sans", Arial, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('JADI APA v5.0 — img2threejs CHARACTER & PROP COMPARISON SHEET', pad, titleH / 2);
    ctx.fillStyle = '#9BA7BC';
    ctx.font = '13px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('Reference Photo vs Three.js r186 Front & 3/4 View', sheetW - pad, titleH / 2);
    ctx.textAlign = 'left';

    const loadImg = (src) => new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = src;
    });

    const drawContain = (img, x, y, w, h) => {
      ctx.fillStyle = '#E3E3E0';
      ctx.fillRect(x, y, w, h);
      const scale = Math.min(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    };

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const y0 = titleH + pad + r * (rowHdrH + colHdrH + CELL + pad);

      // Row title strip
      ctx.fillStyle = '#A62C2B';
      ctx.fillRect(pad, y0, sheetW - pad * 2, rowHdrH);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 15px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText(row.name, pad + 14, y0 + rowHdrH / 2);

      const cols = [
        { label: 'REFERENCE PHOTO', url: row.refUrl },
        { label: 'THREE.JS r186 — FRONT VIEW', url: row.frontUrl },
        { label: 'THREE.JS r186 — 3/4 VIEW', url: row.tqUrl },
      ];
      for (let c = 0; c < 3; c++) {
        const x = pad + c * (CELL + pad);
        const cy = y0 + rowHdrH;
        ctx.fillStyle = '#232B3A';
        ctx.fillRect(x, cy, CELL, colHdrH);
        ctx.fillStyle = c === 0 ? '#F7C924' : '#7BF7B2';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(cols[c].label, x + CELL / 2, cy + colHdrH / 2);
        ctx.textAlign = 'left';

        if (cols[c].url) {
          const im = await loadImg(cols[c].url);
          drawContain(im, x, cy + colHdrH, CELL, CELL);
        }
      }
    }
    return cv.toDataURL('image/png').replace(/^data:image\/png;base64,/, '');
  }, { rows, CELL, pad, titleH, rowHdrH, colHdrH, sheetW, sheetH });

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, Buffer.from(sheetB64, 'base64'));
  console.log(`[comparison_sheet] Saved: ${OUT_PATH}`);
  await compPage.close();
} finally {
  await browser.close();
  server.close();
}
