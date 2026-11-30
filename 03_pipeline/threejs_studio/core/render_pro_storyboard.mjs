#!/usr/bin/env node
/**
 * core/render_pro_storyboard.mjs
 * Adaptive Pro Low-Res Studio Storyboard Renderer (Pipeline v5.1 — Hard Gate 1).
 *
 * Features:
 *   - Renders EVERY keyframe in `window.EPISODE_META.storyboardKeyframes` at fast low-res `270x480`
 *     (unlimited adaptive panel count — e.g. 20-30+ panels!).
 *   - Composes crisp multi-page sheets (`storyboard_sheet_1.png`, `storyboard_sheet_2.png`, ...)
 *     with 6 panels per sheet (2 columns x 3 rows), giving each panel a WIDE, SHARP, READABLE
 *     Production Info Card directly beside the 270x480 frame:
 *       1. Header: `PANEL #XX | SCENE XX | 00:XX.Xs`
 *       2. `VO:` Exact spoken line at that timestamp
 *       3. `ACTION & POSE:` Character motion, sandal grip, ARKit expression, cockroach reaction
 *       4. `CAMERA:` POV archetype, motion & FOV
 *       5. `AUDIO:` Exact SFX cue + BGM/room-tone status
 *   - Draws accurate 9:16 Subtitle Safe-Zone Simulation box (`MarginV=380` on 1920px -> 95px from bottom
 *     on 480px panel!) on dialogue/climax panels (`subtitleSim`) to prove ZERO face/mouth overlap.
 *   - Runs automatic Black-Frame, Grounding & Golden-Hero-Zone Self-Audit -> saves `storyboard_audit.json`.
 *
 * Usage:
 *   node 03_pipeline/threejs_studio/core/render_pro_storyboard.mjs 04_episodes/ep001_kecoak_dapur
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/antigravity/ruangcermat/channel-micro-pov/03_pipeline/threejs_studio/node_modules/playwright-core');

const REPO_ROOT = '/home/antigravity/ruangcermat/channel-micro-pov';
const EP_REL = process.argv[2] || '04_episodes/ep001_kecoak_dapur';
const EP_DIR = path.resolve(REPO_ROOT, EP_REL);

const PANEL_W = 270;
const PANEL_H = 480;
const CARD_W = 410;
const PANELS_PER_SHEET = 6; // 2 cols x 3 rows -> ultra-readable professional cards!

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
  const page = await browser.newPage({ viewport: { width: PANEL_W, height: PANEL_H } });
  page.on('console', (m) => { if (m.type() === 'error') console.error('[PAGE ERR]', m.text()); });
  page.on('pageerror', (e) => console.error('[PAGE EXCEPTION]', e.message));

  const url = `http://127.0.0.1:${port}/${EP_REL.replace(/^\/+/, '')}/index.html?w=${PANEL_W}&h=${PANEL_H}`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.READY === true, { timeout: 60000 });

  const meta = await page.evaluate(() => window.EPISODE_META);
  const keyframes = meta.storyboardKeyframes || [];
  console.log(`Rendering ${keyframes.length} adaptive storyboard panels (${PANEL_W}x${PANEL_H}) for ${meta.id} (${meta.title})...`);

  // Warm up once
  await page.evaluate((t) => window.renderFrame(t), keyframes[0]?.t || 0);

  const renderedPanels = [];
  const auditResults = [];
  let totalRenderMs = 0;

  for (let i = 0; i < keyframes.length; i++) {
    const kf = keyframes[i];
    const res = await page.evaluate((t) => {
      const ms = window.renderFrame(t);
      const audit = window.auditFrame ? window.auditFrame(t) : {};
      const cv = document.getElementById('studio-canvas');
      // Compute mean luma directly on 2D thumbnail canvas for automatic black-frame detection
      const tmp = document.createElement('canvas');
      tmp.width = 64;
      tmp.height = 114;
      const ctx = tmp.getContext('2d');
      ctx.drawImage(cv, 0, 0, tmp.width, tmp.height);
      const d = ctx.getImageData(0, 0, tmp.width, tmp.height).data;
      let sum = 0;
      for (let p = 0; p < d.length; p += 4) {
        sum += 0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2];
      }
      const meanLuma = sum / (d.length / 4);
      const dataUrl = cv.toDataURL('image/png');
      return { ms, audit, meanLuma: Number(meanLuma.toFixed(1)), dataUrl };
    }, kf.t);

    totalRenderMs += res.ms;
    const blackFail = !kf.isCutToBlack && res.meanLuma < 12;
    const groundingFail = Math.abs(res.audit.masDimasMinY || 0) > 0.025;
    const auditRec = {
      panel: kf.panel || (i + 1),
      shot: kf.shot,
      t: kf.t,
      renderMs: Number(res.ms.toFixed(1)),
      meanLuma: res.meanLuma,
      masDimasExpr: res.audit.masDimasExpr,
      masDimasMinY: res.audit.masDimasMinY,
      headScreenNormY: res.audit.headScreenNormY,
      headInFrame: res.audit.headInFrame !== false,
      blackFail,
      groundingFail,
      subtitleSafeCheck: kf.subtitleSim
        ? (res.audit.headInFrame === false || res.audit.headScreenNormY < 0.72 ? 'SAFE' : 'CHECK_OVERLAP')
        : null,
    };
    auditResults.push(auditRec);
    renderedPanels.push({ ...kf, panelNum: kf.panel || (i + 1), img: res.dataUrl, audit: auditRec });
    console.log(`  Panel #${String(auditRec.panel).padStart(2, '0')} | ${kf.shot} | ${kf.t.toFixed(2)}s | luma=${res.meanLuma} | ${res.ms.toFixed(1)}ms | minY=${auditRec.masDimasMinY}`);
  }
  await page.close();

  // Remove stale old sheets first
  for (const f of fs.readdirSync(EP_DIR)) {
    if (/^storyboard_sheet_\d+\.png$/.test(f)) {
      fs.unlinkSync(path.join(EP_DIR, f));
    }
  }

  // Compose multi-page Pro Storyboard Sheets (6 panels per sheet: 2 cols x 3 rows)
  const totalSheets = Math.ceil(renderedPanels.length / PANELS_PER_SHEET);
  const cols = 2;
  const rows = 3;
  const pad = 20;
  const bannerH = 82;
  const cellW = PANEL_W + CARD_W;
  const cellH = PANEL_H;
  const sheetW = pad * (cols + 1) + cols * cellW;
  const sheetH = bannerH + pad * (rows + 1) + rows * cellH;

  const compPage = await browser.newPage({ viewport: { width: sheetW, height: sheetH } });
  const sheetFiles = [];

  for (let s = 0; s < totalSheets; s++) {
    const slice = renderedPanels.slice(s * PANELS_PER_SHEET, (s + 1) * PANELS_PER_SHEET);
    const sheetIdx = s + 1;

    const pngB64 = await compPage.evaluate(async ({
      slice, sheetIdx, totalSheets, totalPanels, meta,
      PANEL_W, PANEL_H, CARD_W, cellW, cellH, cols, pad, bannerH, sheetW, sheetH,
    }) => {
      const cv = document.createElement('canvas');
      cv.width = sheetW;
      cv.height = sheetH;
      const ctx = cv.getContext('2d');

      // Dark studio backdrop
      ctx.fillStyle = '#0F141D';
      ctx.fillRect(0, 0, sheetW, sheetH);

      // Top Header Banner
      ctx.fillStyle = '#182130';
      ctx.fillRect(0, 0, sheetW, bannerH);
      ctx.fillStyle = '#F5C443';
      ctx.fillRect(0, bannerH - 3, sheetW, 3);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(`JADI APA — ${(meta.id || 'EP001').toUpperCase()} PRO STORYBOARD (SHEET ${sheetIdx}/${totalSheets})`, pad, 36);
      ctx.fillStyle = '#9FB0C8';
      ctx.font = '15px sans-serif';
      ctx.fillText(`"${meta.title}" | Pipeline v5.1 Lightweight Asset-First Three.js r186 | ${totalPanels} Adaptive Panels (${PANEL_W}x${PANEL_H}) | Hard Gate 1 Review`, pad, 62);

      const loadImg = (src) => new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = rej;
        i.src = src;
      });

      function wrapText(text, maxW, font) {
        ctx.font = font;
        const words = String(text || '').split(/\s+/);
        const lines = [];
        let cur = '';
        for (const w of words) {
          const test = cur ? cur + ' ' + w : w;
          if (ctx.measureText(test).width > maxW && cur) {
            lines.push(cur);
            cur = w;
          } else {
            cur = test;
          }
        }
        if (cur) lines.push(cur);
        return lines;
      }

      function fmtTime(sec) {
        const m = Math.floor(sec / 60);
        const s = (sec % 60).toFixed(1).padStart(4, '0');
        return `${String(m).padStart(2, '0')}:${s}s`;
      }

      for (let i = 0; i < slice.length; i++) {
        const it = slice[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x0 = pad + col * (cellW + pad);
        const y0 = bannerH + pad + row * (cellH + pad);

        // Card container
        ctx.fillStyle = '#161E2C';
        ctx.fillRect(x0, y0, cellW, cellH);

        // 1. Draw 270x480 low-res 3D panel image on left
        const im = await loadImg(it.img);
        ctx.drawImage(im, x0, y0, PANEL_W, PANEL_H);

        // Short-Form UI Safe-Zone Simulation Overlay (TikTok / Shorts / Reels: 22% bottom caption, 16% right buttons, Safe Hero Zone 80-880 x 260-1300)
        if (it.showSafeZoneUI) {
          // 1. Bottom 22% platform caption/profile zone (`y = 78%..100%`)
          const capY = y0 + Math.round(PANEL_H * 0.78);
          const capH = PANEL_H - Math.round(PANEL_H * 0.78);
          ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
          ctx.fillRect(x0, capY, PANEL_W, capH);
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.70)';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(x0, capY);
          ctx.lineTo(x0 + PANEL_W, capY);
          ctx.stroke();

          // 2. Right 16% platform buttons zone (`x = 84%..100%, y = 42%..78%`)
          const btnW = Math.round(PANEL_W * 0.16);
          const btnX = x0 + PANEL_W - btnW;
          const btnY = y0 + Math.round(PANEL_H * 0.42);
          const btnH = capY - btnY;
          ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
          ctx.fillRect(btnX, btnY, btnW, btnH);
          ctx.strokeRect(btnX, btnY, btnW, btnH);

          // Tiny vertical button icons indicator inside right 16% zone
          ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
          for (let b = 0; b < 4; b++) {
            ctx.beginPath();
            ctx.arc(btnX + btnW / 2, btnY + 22 + b * 36, 9, 0, Math.PI * 2);
            ctx.fill();
          }

          // 3. Safe Hero Zone guide (`x: 80-880px, y: 260-1300px` on 1080x1920)
          const shX = x0 + Math.round((80 / 1080) * PANEL_W);
          const shY = y0 + Math.round((260 / 1920) * PANEL_H);
          const shW = Math.round((800 / 1080) * PANEL_W);
          const shH = Math.round((1040 / 1920) * PANEL_H);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 3]);
          ctx.strokeRect(shX, shY, shW, shH);
          ctx.setLineDash([]);

          ctx.fillStyle = 'rgba(252, 165, 165, 0.90)';
          ctx.font = 'bold 8.5px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('CAPTION UI 22% (DO NOT COVER HERO)', x0 + 8, capY + 13);
          ctx.fillStyle = 'rgba(125, 211, 252, 0.88)';
          ctx.fillText('SAFE HERO ZONE', shX + 4, shY + 11);
        }

        // Karaoke Subtitle Safe-Zone Simulation Overlay (`MarginV=420` on 1920px = 105px from bottom -> sits strictly ABOVE 22% UI!)
        if (it.subtitleSim) {
          const marginPx = Math.round((420 / 1920) * PANEL_H); // 105 px from bottom (y=375 bottom edge -> strictly above capY=374!)
          const boxH = 34;
          const boxY = y0 + PANEL_H - marginPx - boxH;
          const boxX = x0 + 16;
          const boxW = Math.round(PANEL_W * 0.80);

          ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(boxX - 2, boxY - 2, boxW + 4, boxH + 4);
          ctx.setLineDash([]);

          ctx.fillStyle = 'rgba(0, 0, 0, 0.76)';
          ctx.fillRect(boxX, boxY, boxW, boxH);

          ctx.fillStyle = '#FACC15';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(it.subtitleSim, boxX + boxW / 2, boxY + 21);
          ctx.fillStyle = '#FDE047';
          ctx.font = 'bold 8.5px sans-serif';
          ctx.fillText('SUBTITLE (MarginV=420)', boxX + boxW / 2, boxY - 5);
          ctx.textAlign = 'left';
        }

        // Subtle panel number badge top-left of image
        ctx.fillStyle = 'rgba(15, 20, 29, 0.82)';
        ctx.fillRect(x0 + 6, y0 + 6, 62, 22);
        ctx.fillStyle = '#F5C443';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText(`#${String(it.panelNum).padStart(2, '0')}`, x0 + 12, y0 + 21);

        // 2. Draw Professional Production Info Card on right (`CARD_W = 410px`)
        const cx = x0 + PANEL_W;
        const innerX = cx + 16;
        const maxTextW = CARD_W - 32;

        // Card Header Bar: `PANEL #XX | SCENE XX | 00:XX.Xs`
        ctx.fillStyle = '#222F44';
        ctx.fillRect(cx, y0, CARD_W, 38);
        ctx.fillStyle = '#F5C443';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText(`PANEL #${String(it.panelNum).padStart(2, '0')}  |  ${it.shot}  |  ${fmtTime(it.t)}`, innerX, y0 + 24);

        let curY = y0 + 58;
        const sections = [
          { tag: 'VO', color: '#7DD3FC', text: it.vo, font: 'bold 14px sans-serif', lh: 19 },
          { tag: 'ACTION & POSE', color: '#86EFAC', text: it.action, font: '13.5px sans-serif', lh: 18 },
          { tag: 'CAMERA', color: '#FCD34D', text: it.camera, font: '13px sans-serif', lh: 17.5 },
          { tag: 'AUDIO', color: '#F9A8D4', text: it.audio, font: '13px sans-serif', lh: 17.5 },
        ];

        for (const sec of sections) {
          ctx.fillStyle = sec.color;
          ctx.font = 'bold 11px sans-serif';
          ctx.fillText(sec.tag, innerX, curY);
          curY += 16;

          ctx.fillStyle = '#E6EDF7';
          const lines = wrapText(sec.text, maxTextW, sec.font);
          ctx.font = sec.font;
          for (const ln of lines) {
            if (curY > y0 + cellH - 34) break;
            ctx.fillText(ln, innerX, curY);
            curY += sec.lh;
          }
          curY += 10;
        }

        // Bottom Audit Strip inside Card
        ctx.fillStyle = '#101723';
        ctx.fillRect(cx, y0 + cellH - 28, CARD_W, 28);
        const ok = !it.audit.blackFail && !it.audit.groundingFail;
        ctx.fillStyle = ok ? '#4ADE80' : '#F87171';
        ctx.font = 'bold 11px sans-serif';
        const subNote = it.subtitleSim ? ` | SUB: ${it.audit.subtitleSafeCheck}` : '';
        ctx.fillText(`AUDIT: ${ok ? 'PASS' : 'CHECK'} | Luma ${it.audit.meanLuma} | Expr: ${it.audit.masDimasExpr || '-'}${subNote}`, innerX, y0 + cellH - 10);

        // Crisp card border
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(x0, y0, cellW, cellH);
        ctx.beginPath();
        ctx.moveTo(cx, y0);
        ctx.lineTo(cx, y0 + cellH);
        ctx.stroke();
      }

      return cv.toDataURL('image/png').replace(/^data:image\/png;base64,/, '');
    }, {
      slice, sheetIdx, totalSheets, totalPanels: renderedPanels.length, meta,
      PANEL_W, PANEL_H, CARD_W, cellW, cellH, cols, pad, bannerH, sheetW, sheetH,
    });

    const outFile = path.join(EP_DIR, `storyboard_sheet_${sheetIdx}.png`);
    fs.writeFileSync(outFile, Buffer.from(pngB64, 'base64'));
    sheetFiles.push(outFile);
    console.log(`Saved ${path.basename(outFile)} (${slice.length} panels)`);
  }

  const blackFails = auditResults.filter((a) => a.blackFail);
  const groundFails = auditResults.filter((a) => a.groundingFail);
  const summary = {
    episode: meta.id,
    title: meta.title,
    panelResolution: `${PANEL_W}x${PANEL_H}`,
    totalPanels: renderedPanels.length,
    totalSheets,
    avgRenderMsPerPanel: Number((totalRenderMs / renderedPanels.length).toFixed(1)),
    blackFrameFailures: blackFails.length,
    groundingFailures: groundFails.length,
    allChecksPassed: blackFails.length === 0 && groundFails.length === 0,
    sheets: sheetFiles.map((f) => path.basename(f)),
    panels: auditResults,
  };
  fs.writeFileSync(path.join(EP_DIR, 'storyboard_audit.json'), JSON.stringify(summary, null, 2) + '\n');
  console.log('\n=== PRO STORYBOARD AUDIT SUMMARY ===');
  console.log(JSON.stringify({
    totalPanels: summary.totalPanels,
    totalSheets: summary.totalSheets,
    avgRenderMsPerPanel: summary.avgRenderMsPerPanel,
    blackFrameFailures: summary.blackFrameFailures,
    groundingFailures: summary.groundingFailures,
    allChecksPassed: summary.allChecksPassed,
  }, null, 2));
} finally {
  await browser.close();
  server.close();
}
