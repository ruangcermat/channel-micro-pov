#!/usr/bin/env node
/**
 * core/render_kitchen_preview.mjs
 * Renders the 2 story-accurate EP001 kitchen check images (540x960) locally in Playwright + Three.js r186:
 *   1. `04_episodes/ep001_kecoak_dapur/kitchen_set_wide.png`
 *   2. `04_episodes/ep001_kecoak_dapur/kitchen_pov_sink_check.png`
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/antigravity/ruangcermat/channel-micro-pov/03_pipeline/threejs_studio/node_modules/playwright-core');

const REPO_ROOT = '/home/antigravity/ruangcermat/channel-micro-pov';
const OUT_DIR = path.join(REPO_ROOT, '04_episodes/ep001_kecoak_dapur');
const OUT_WIDE = path.join(OUT_DIR, 'kitchen_set_wide.png');
const OUT_POV = path.join(OUT_DIR, 'kitchen_pov_sink_check.png');
const STATS_PATH = path.join(OUT_DIR, 'kitchen_set_preview.stats.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.hdr': 'application/octet-stream',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }
  const filePath = path.join(REPO_ROOT, urlPath);
  if (!filePath.startsWith(REPO_ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found: ' + urlPath);
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-webgl'],
});

try {
  const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
  page.on('console', (m) => { if (m.type() === 'error') console.error('[PAGE ERR]', m.text()); });
  page.on('pageerror', (e) => console.error('[PAGE EXCEPTION]', e.message));

  await page.goto(`http://127.0.0.1:${port}/03_pipeline/threejs_studio/core/kitchen_preview.html?w=540&h=960`, {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  await page.waitForFunction(() => window.READY === true, { timeout: 60000 });

  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 1. Render Wide Establishing Check (`kitchen_set_wide.png`)
  const wideRes = await page.evaluate(() => window.renderMode('wide'));
  fs.writeFileSync(OUT_WIDE, Buffer.from(wideRes.png, 'base64'));
  const stats = await page.evaluate(() => window.getSceneStats());

  // 2. Render Shot 01 Micro-POV Sink Check (`kitchen_pov_sink_check.png`)
  const povRes = await page.evaluate(() => window.renderMode('pov_sink'));
  fs.writeFileSync(OUT_POV, Buffer.from(povRes.png, 'base64'));

  const report = {
    resolution: '540x960',
    totalTris: stats.totalTris,
    totalMeshes: stats.totalMeshes,
    cc0PropsCount: stats.cc0PropsCount,
    masDimasMinY: stats.masDimasMinY,
    kecoakInSinkY: stats.kecoakInSinkY,
    wideSteadyAvgMs: Number(wideRes.avgMs.toFixed(1)),
    povSteadyAvgMs: Number(povRes.avgMs.toFixed(1)),
    cc0Props: stats.cc0Props,
  };
  fs.writeFileSync(STATS_PATH, JSON.stringify(report, null, 2) + '\n');
  console.log('Saved wide check:', OUT_WIDE, `(${report.wideSteadyAvgMs} ms/frame)`);
  console.log('Saved sink POV check:', OUT_POV, `(${report.povSteadyAvgMs} ms/frame)`);
  console.log(`Scene Stats: ${report.totalTris} tris | ${report.totalMeshes} meshes | ${report.cc0PropsCount} CC0 props | masDimasMinY=${report.masDimasMinY}, kecoakInSinkY=${report.kecoakInSinkY}`);
} finally {
  await browser.close();
  server.close();
}
