#!/usr/bin/env node
/**
 * core/render_mas_dimas_comparison.mjs
 * Renders ONLY `comparison_sheet_mas_dimas.png`:
 *   Row 1 (Full-Body Turnaround): Single Reference Photo | Front | 3/4 | Side | Back
 *   Row 2 (Face/Shirt & Expressions + Rig Test): Close-Up Reference | calm | angry | terror | Rig Pose Test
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

const OUT_PATH = path.resolve(REPO_ROOT, getOpt('--out', '04_episodes/ep001_kecoak_dapur/comparison_sheet_mas_dimas.png'));
const REF_FULL = getOpt('--ref-full', '/home/antigravity/image_20261129052737.jpg');
const REF_CLOSEUP = getOpt('--ref-closeup', '/home/antigravity/image_20261129052725.jpg');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.glb': 'model/gltf-binary',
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
  const CELL_W = 400;
  const CELL_H = 480;
  const page = await browser.newPage({ viewport: { width: CELL_W, height: CELL_H } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(`${baseUrl}/03_pipeline/threejs_studio/core/mas_dimas_turntable.html?w=${CELL_W}&h=${CELL_H}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.READY === true, { timeout: 30000 });
  if (errors.length) throw new Error(errors.join('\n'));

  const stats = await page.evaluate(() => window.getStats());
  console.log('Mas Dimas GLB runtime stats:', JSON.stringify(stats));

  const shotDefs = {
    front: { yaw: 0.0, expr: 'calm', camPos: [0, 0.86, 3.35], lookAt: [0, 0.82, 0], fov: 32 },
    three_quarter: { yaw: -0.54, expr: 'calm', camPos: [0, 0.86, 3.35], lookAt: [0, 0.82, 0], fov: 32 },
    side: { yaw: -Math.PI / 2, expr: 'calm', camPos: [0, 0.86, 3.35], lookAt: [0, 0.82, 0], fov: 32 },
    back: { yaw: Math.PI, expr: 'calm', camPos: [0, 0.86, 3.35], lookAt: [0, 0.82, 0], fov: 32 },
    expr_calm: { yaw: 0.0, expr: 'calm', camPos: [0, 1.40, 1.12], lookAt: [0, 1.37, 0], fov: 30 },
    expr_angry: { yaw: -0.14, expr: 'angry', camPos: [0, 1.40, 1.12], lookAt: [0, 1.37, 0], fov: 30 },
    expr_terror: { yaw: 0.10, expr: 'terror', camPos: [0, 1.40, 1.12], lookAt: [0, 1.37, 0], fov: 30 },
    rig_pose: {
      yaw: -0.35,
      expr: 'angry',
      holdSandal: true,
      camPos: [0, 0.94, 3.35],
      lookAt: [0, 0.92, 0],
      fov: 32,
      pose: {
        torsoX: -0.06,
        torsoY: 0.16,
        headX: -0.05,
        headY: -0.10,
        rShoulderX: -1.42,
        rShoulderZ: -0.24,
        rElbowX: -0.78,
        rWristZ: -0.18,
        gripRight: 0.95,
        lShoulderX: -0.35,
        lShoulderZ: -0.32,
        lElbowX: -0.55,
      },
    },
  };

  // Warm up WebGL shaders once before timing steady-state per-frame render speed
  await page.evaluate((s) => window.renderShot(s), shotDefs.front);

  const renders = {};
  const timesMs = [];
  for (const [k, def] of Object.entries(shotDefs)) {
    const dt = await page.evaluate((s) => window.renderShot(s), def);
    timesMs.push(dt);
    renders[k] = 'data:image/png;base64,' + (await page.screenshot({ type: 'png' })).toString('base64');
  }
  const avgMs = timesMs.reduce((a, b) => a + b, 0) / timesMs.length;
  console.log(`Steady-state render times (ms): ${timesMs.map((t) => t.toFixed(1)).join(', ')} | avg=${avgMs.toFixed(1)} ms/frame`);
  await page.close();

  const row1 = [
    { label: 'REFERENSI TUNGGAL (Full-Body)', img: fileToDataUrl(REF_FULL), cropCenter: true },
    { label: 'THREE.JS — DEPAN (Front)', img: renders.front },
    { label: 'THREE.JS — 3/4 VIEW', img: renders.three_quarter },
    { label: 'THREE.JS — SAMPING (Side)', img: renders.side },
    { label: 'THREE.JS — BELAKANG (Back)', img: renders.back },
  ];

  const row2 = [
    { label: 'REFERENSI CLOSE-UP (Wajah & Kaus)', img: fileToDataUrl(REF_CLOSEUP), cropCenter: true },
    { label: 'ARKIT MORPH: calm (Default)', img: renders.expr_calm },
    { label: 'ARKIT MORPH: angry (Geram)', img: renders.expr_angry },
    { label: 'ARKIT MORPH: terror (Panik)', img: renders.expr_terror },
    { label: 'RIG TEST: Pegang Sandal (hand_socket_R)', img: renders.rig_pose },
  ];

  const pad = 16;
  const headerH = 72;
  const subHdrH = 34;
  const capH = 30;
  const cols = 5;
  const sheetW = pad * (cols + 1) + CELL_W * cols;
  const sheetH = headerH + 2 * (subHdrH + capH + CELL_H + pad) + pad;

  const compPage = await browser.newPage({ viewport: { width: sheetW, height: sheetH } });
  const sheetB64 = await compPage.evaluate(async ({ row1, row2, CELL_W, CELL_H, pad, headerH, subHdrH, capH, sheetW, sheetH, stats, avgMs }) => {
    const cv = document.createElement('canvas');
    cv.width = sheetW;
    cv.height = sheetH;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#11151D';
    ctx.fillRect(0, 0, sheetW, sheetH);

    // Title Banner
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 25px sans-serif';
    ctx.fillText('MAS DIMAS — Lightweight Asset-First Three.js Studio (MPFB2 + 52 ARKit) COMPARISON SHEET', pad, 34);
    ctx.fillStyle = '#9AA7BD';
    ctx.font = '15px sans-serif';
    ctx.fillText(`mas_dimas_ready.blend -> mas_dimas.glb (${(stats.tris / 1000).toFixed(1)}K tris, ${stats.bones} bones, ${stats.morphTargets} ARKit morphTargets, <=1024px tex, ${avgMs.toFixed(1)} ms/frame) — Three.js r186`, pad, 58);

    const loadImg = (src) => new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = src;
    });

    async function drawRow(items, rowTitle, startY) {
      ctx.fillStyle = '#1D2432';
      ctx.fillRect(pad, startY, sheetW - pad * 2, subHdrH);
      ctx.fillStyle = '#F5C443';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(rowTitle, pad + 12, startY + 23);

      const yCap = startY + subHdrH;
      const yImg = yCap + capH;

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const x = pad + i * (CELL_W + pad);

        ctx.fillStyle = i === 0 ? '#273549' : '#181E2A';
        ctx.fillRect(x, yCap, CELL_W, capH);
        ctx.fillStyle = i === 0 ? '#7DD3FC' : '#E2E8F0';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(it.label, x + 10, yCap + 20);

        ctx.fillStyle = '#E3E3E1';
        ctx.fillRect(x, yImg, CELL_W, CELL_H);

        const im = await loadImg(it.img);
        if (it.cropCenter) {
          // Fit center subject cleanly from 16:9 studio reference into portrait cell without cropping height!
          const srcW = Math.min(im.width, Math.round(im.height * (CELL_W / CELL_H)));
          const sx = Math.round((im.width - srcW) / 2);
          ctx.drawImage(im, sx, 0, srcW, im.height, x, yImg, CELL_W, CELL_H);
        } else {
          ctx.drawImage(im, x, yImg, CELL_W, CELL_H);
        }

        ctx.strokeStyle = i === 0 ? '#38BDF8' : '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, yCap, CELL_W, capH + CELL_H);
      }
    }

    await drawRow(row1, 'ROW 1 — FULL-BODY TURNAROUND (Referensi Tunggal vs Three.js Depan / 3/4 / Samping / Belakang)', headerH);
    await drawRow(row2, 'ROW 2 — WAJAH, RAMBUT, KAUS "JADI APA", EKSPRESI (calm / angry / terror) & RIG POSE CHECK', headerH + subHdrH + capH + CELL_H + pad);

    return cv.toDataURL('image/png').replace(/^data:image\/png;base64,/, '');
  }, { row1, row2, CELL_W, CELL_H, pad, headerH, subHdrH, capH, sheetW, sheetH, stats, avgMs });

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, Buffer.from(sheetB64, 'base64'));
  console.log('Saved comparison sheet:', OUT_PATH);
} finally {
  await browser.close();
  server.close();
}
