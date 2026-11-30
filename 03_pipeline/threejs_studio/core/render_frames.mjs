#!/usr/bin/env node
/**
 * core/render_frames.mjs
 * Deterministic Three.js r186 + Playwright Headless Chromium + FFmpeg studio renderer.
 *
 * Modes:
 *   --storyboard  (Hard Gate 1 — Fast Low-Res Adaptive Multi-Keyframe Studio Storyboard)
 *                 Renders 1 full-res style_frame_<ep>.png (1080x1920) + all episode keyframes
 *                 at 270x480 grouped cleanly into max 9 panels (3x3) per sheet
 *                 (storyboard_sheet_1.png, storyboard_sheet_2.png, ...), with headers,
 *                 climax subtitle simulation overlay, and Automated Visual & Geometry Audit.
 *
 *   --final       (ONLY run after explicit user "ACC STORYBOARD")
 *                 Renders 1080x1920 @ 30fps deterministically via window.renderFrame(t)
 *                 and pipes directly into FFmpeg (zero PNG accumulation on disk).
 */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(STUDIO_DIR, '..', '..');

const args = process.argv.slice(2);
const hasFlag = (f) => args.includes(f);
const getOpt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};

const MODE_STORYBOARD = hasFlag('--storyboard');
const MODE_FINAL = hasFlag('--final');
if (!MODE_STORYBOARD && !MODE_FINAL) {
  console.error('Usage: node core/render_frames.mjs <--storyboard | --final> [--episode 04_episodes/ep001_kecoak_dapur]');
  process.exit(2);
}

const EPISODE_REL = getOpt('--episode', '04_episodes/ep001_kecoak_dapur');
const EPISODE_DIR = path.resolve(REPO_ROOT, EPISODE_REL);
if (!fs.existsSync(EPISODE_DIR)) {
  console.error(`Episode directory not found: ${EPISODE_DIR}`);
  process.exit(1);
}

/* ======================== LOCAL STATIC HTTP SERVER ======================== */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.hdr': 'application/octet-stream',
  '.woff2': 'font/woff2',
};

function startServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      if (cleanUrl === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }
      const fullPath = path.resolve(rootDir, '.' + cleanUrl);
      if (!fullPath.startsWith(rootDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        console.error(`[http 404] ${cleanUrl}`);
        res.writeHead(404);
        res.end(`Not found: ${cleanUrl}`);
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

/* ======================== PLAYWRIGHT HEADLESS CHROMIUM ======================== */

function findChromeExecutable() {
  if (process.env.PLAYWRIGHT_CHROME && fs.existsSync(process.env.PLAYWRIGHT_CHROME)) {
    return process.env.PLAYWRIGHT_CHROME;
  }
  const candidates = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

const WATCH_GL_LOST = `(() => {
  window.__glLost = null;
  addEventListener('webglcontextlost', (e) => {
    window.__glLost = (e.target && e.target.id) ? ('canvas#' + e.target.id) : 'webgl-canvas';
  }, true);
  addEventListener('webglcontextrestored', () => {
    window.__glLost = null;
  }, true);
})();`;

async function launchStudioBrowser() {
  const executablePath = findChromeExecutable();
  const useSwiftShader = process.env.USE_HW_GPU !== '1';
  const launchArgs = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--force-color-profile=srgb',
    '--font-render-hinting=none',
  ];
  if (useSwiftShader) {
    launchArgs.push('--use-gl=angle', '--use-angle=swiftshader');
  }
  return chromium.launch({
    executablePath,
    headless: true,
    args: launchArgs,
  });
}

async function openEpisodePage(browser, baseUrl, epRel, width, height, { noAA = false } = {}) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
  });
  await page.addInitScript(WATCH_GL_LOST);
  if (noAA) {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, attrs) {
        if (type && type.includes('webgl') && attrs) attrs = { ...attrs, antialias: false };
        return orig.call(this, type, attrs);
      };
    });
  }
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') pageErrors.push(msg.text());
  });

  const url = `${baseUrl}/${epRel.replace(/\\/g, '/')}/index.html?w=${width}&h=${height}`;
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.READY === true, { timeout: 30000 });

  const glLost = await page.evaluate(() => window.__glLost);
  if (glLost) throw new Error(`WebGL context lost immediately on ${glLost}`);
  if (pageErrors.length > 0) {
    throw new Error(`Page console/runtime errors:\n${pageErrors.join('\n')}`);
  }
  return { page, pageErrors };
}

/* ======================== PIXEL & SHEET COMPOSITING ======================== */

/**
 * Compute luminance, contrast, and saturation metrics directly from a base64 PNG via HTML5 Canvas.
 */
async function analyzeAndCompositeSheets(browser, panels, outDir, epId) {
  const compPage = await browser.newPage({ viewport: { width: 1200, height: 1800 } });
  const auditResults = [];

  // 1. Analyze every panel's pixels cleanly
  for (let idx = 0; idx < panels.length; idx++) {
    const p = panels[idx];
    const stats = await compPage.evaluate(async ({ b64 }) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64;
      await img.decode();
      const cv = document.createElement('canvas');
      cv.width = img.width;
      cv.height = img.height;
      const ctx = cv.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, cv.width, cv.height);
      let sumL = 0;
      let sumL2 = 0;
      let sumSat = 0;
      let n = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        sumL += l;
        sumL2 += l * l;
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        sumSat += mx > 0 ? (mx - mn) / mx : 0;
      }
      const meanL = sumL / n;
      const stdL = Math.sqrt(Math.max(0, sumL2 / n - meanL * meanL));
      const meanSat = sumSat / n;
      return {
        meanLuminance: Number(meanL.toFixed(1)),
        contrastStd: Number(stdL.toFixed(1)),
        meanSaturation: Number(meanSat.toFixed(3)),
      };
    }, { b64: p.pngBase64 });

    const issues = [];
    if (!p.expectBlack && stats.meanLuminance < 16) {
      issues.push(`BLACK/TOO DARK frame (luma=${stats.meanLuminance})`);
    }
    if (!p.expectBlack && stats.contrastStd < 12) {
      issues.push(`LOW CONTRAST/FLAT frame (std=${stats.contrastStd})`);
    }
    if (p.geoAudit) {
      if (p.geoAudit.cameraWallClearance !== undefined && p.geoAudit.cameraWallClearance < 0.03) {
        issues.push(`CAMERA CLIPPING wall/object (clearance=${p.geoAudit.cameraWallClearance.toFixed(3)}m)`);
      }
      if (p.geoAudit.propClipping) {
        issues.push(`PROP CLIPPING detected: ${p.geoAudit.propClipping}`);
      }
      if (p.subtitleSim && p.geoAudit.faceScreenY !== undefined) {
        // Golden Hero Zone: y in [260, 1250]; subtitle top at MarginV=380 is ~y=1460
        if (p.geoAudit.faceScreenY < 200 || p.geoAudit.faceScreenY > 1250) {
          issues.push(`FACE OUT OF GOLDEN HERO ZONE (faceY=${Math.round(p.geoAudit.faceScreenY)}px, expected 260..1250px)`);
        }
        if (p.geoAudit.faceBottomY && p.geoAudit.faceBottomY > 1430) {
          issues.push(`FACE OVERLAPS SUBTITLE ZONE (faceBottomY=${Math.round(p.geoAudit.faceBottomY)}px > 1430px)`);
        }
      }
    }

    auditResults.push({
      panelIndex: idx + 1,
      shot: p.shot,
      t: p.t,
      label: p.label,
      subtitleSim: p.subtitleSim || null,
      pixelStats: stats,
      geoAudit: p.geoAudit || {},
      passed: issues.length === 0,
      issues,
    });
  }

  // 2. Group panels into 3x3 sheets (max 9 panels per sheet, adaptive sheet count)
  const PER_SHEET = 9;
  const totalSheets = Math.ceil(panels.length / PER_SHEET);
  const sheetPaths = [];

  for (let s = 0; s < totalSheets; s++) {
    const slice = panels.slice(s * PER_SHEET, (s + 1) * PER_SHEET);
    const cols = 3;
    const rows = Math.ceil(slice.length / cols);
    const panelW = 270;
    const panelH = 480;
    const headerH = 46;
    const pad = 16;
    const titleH = 56;
    const sheetW = cols * panelW + (cols + 1) * pad;
    const sheetH = titleH + rows * (panelH + headerH) + (rows + 1) * pad;

    const sheetB64 = await compPage.evaluate(async ({
      sliceData, sheetW, sheetH, panelW, panelH, headerH, pad, titleH, sheetNum, totalSheets, epId, startNum
    }) => {
      const cv = document.createElement('canvas');
      cv.width = sheetW;
      cv.height = sheetH;
      const ctx = cv.getContext('2d');

      // Clean dark studio slate background
      ctx.fillStyle = '#12151C';
      ctx.fillRect(0, 0, sheetW, sheetH);

      // Sheet title bar
      ctx.fillStyle = '#1B202C';
      ctx.fillRect(0, 0, sheetW, titleH);
      ctx.fillStyle = '#F7C924';
      ctx.fillRect(0, titleH - 3, sheetW, 3);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 17px "DejaVu Sans", Arial, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(`JADI APA v5.0 — ${epId.toUpperCase()} STORYBOARD (Sheet ${sheetNum}/${totalSheets})`, pad, titleH / 2);

      ctx.fillStyle = '#9BA7BC';
      ctx.font = '12px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`270x480/panel • Three.js r186 Clay • Gate 1`, sheetW - pad, titleH / 2);
      ctx.textAlign = 'left';

      for (let i = 0; i < sliceData.length; i++) {
        const item = sliceData[i];
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = pad + col * (panelW + pad);
        const y = titleH + pad + row * (panelH + headerH + pad);

        // Panel card border
        ctx.fillStyle = '#1F2533';
        ctx.fillRect(x - 2, y - 2, panelW + 4, headerH + panelH + 4);

        // Header block
        ctx.fillStyle = '#232B3A';
        ctx.fillRect(x, y, panelW, headerH);

        // Panel number & Shot badge
        ctx.fillStyle = '#A62C2B';
        ctx.fillRect(x + 6, y + 6, 46, 18);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${String(startNum + i).padStart(2, '0')} ${item.shot}`, x + 29, y + 15);

        // Timecode
        ctx.fillStyle = '#F7C924';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${item.t.toFixed(2)}s`, x + panelW - 7, y + 15);

        // Beat/Action label
        ctx.fillStyle = '#E8EEF8';
        ctx.font = '600 11px "DejaVu Sans", Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(item.label.slice(0, 38), x + 6, y + 35);

        // Draw rendered 270x480 panel
        const img = new Image();
        img.src = 'data:image/png;base64,' + item.pngBase64;
        await img.decode();
        ctx.drawImage(img, x, y + headerH, panelW, panelH);

        // If climax subtitle simulation requested, draw exact proportional MarginV=380 subtitle box!
        // On 1080x1920, MarginV=380 -> bottom of text sits at y = 1920 - 380 = 1540px (80.2% height).
        // Scaled to 270x480 (1/4): bottom = 480 - 95 = 385px.
        if (item.subtitleSim) {
          const subBottomY = y + headerH + Math.round(panelH * (1 - 380 / 1920));
          const boxH = 30;
          const boxY = subBottomY - boxH;

          // Subtle Golden Hero Zone guide line (y=260..1250 -> 65..312.5px in 480h)
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 240, 255, 0.55)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 25, y + headerH + 65, 200, 248);
          ctx.restore();

          // Simulated ASS karaoke subtitle box ("MAAF YA, BANG.")
          ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
          ctx.fillRect(x + 18, boxY, panelW - 36, boxH);
          ctx.strokeStyle = '#F7C924';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 18, boxY, panelW - 36, boxH);

          ctx.font = '900 15px "DejaVu Sans", Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#000000';
          ctx.strokeText(item.subtitleSim.toUpperCase(), x + panelW / 2, boxY + boxH / 2);
          ctx.fillStyle = '#FFE838';
          ctx.fillText(item.subtitleSim.toUpperCase(), x + panelW / 2, boxY + boxH / 2);

          // Tiny verification tag
          ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
          ctx.fillRect(x + 4, y + headerH + panelH - 18, panelW - 8, 15);
          ctx.fillStyle = '#5BFF9B';
          ctx.font = 'bold 9px monospace';
          ctx.fillText('SUB SIM MarginV=380 | FACE SAFE CHECK', x + panelW / 2, y + headerH + panelH - 10);
          ctx.textAlign = 'left';
        }
      }

      return cv.toDataURL('image/png').replace(/^data:image\/png;base64,/, '');
    }, {
      sliceData: slice.map((p) => ({
        shot: p.shot,
        t: p.t,
        label: p.label,
        subtitleSim: p.subtitleSim || null,
        pngBase64: p.pngBase64,
      })),
      sheetW,
      sheetH,
      panelW,
      panelH,
      headerH,
      pad,
      titleH,
      sheetNum: s + 1,
      totalSheets,
      epId,
      startNum: s * PER_SHEET + 1,
    });

    const sheetFile = path.join(outDir, `storyboard_sheet_${s + 1}.png`);
    fs.writeFileSync(sheetFile, Buffer.from(sheetB64, 'base64'));
    sheetPaths.push(sheetFile);
  }

  await compPage.close();
  return { sheetPaths, auditResults };
}

/* ======================== MAIN EXECUTION ======================== */

async function runStoryboard(browser, baseUrl) {
  const tStart = Date.now();
  console.log(`[storyboard] Loading episode: ${EPISODE_REL}`);

  // 1. Open at 1080x1920 first to render full-res style_frame_<ep>.png
  const hi = await openEpisodePage(browser, baseUrl, EPISODE_REL, 1080, 1920);
  const meta = await hi.page.evaluate(() => window.EPISODE_META);
  if (!meta || !Array.isArray(meta.storyboardKeyframes) || meta.storyboardKeyframes.length === 0) {
    throw new Error('window.EPISODE_META.storyboardKeyframes is missing or empty');
  }

  const epId = meta.id || path.basename(EPISODE_DIR);
  const styleTime = meta.styleFrameTime ?? 11.5;
  await hi.page.evaluate((t) => window.renderFrame(t), styleTime);
  const styleFramePath = path.join(EPISODE_DIR, `style_frame_${epId}.png`);
  await hi.page.screenshot({ path: styleFramePath, type: 'png' });
  const styleGeoAudit = await hi.page.evaluate((t) => (window.auditFrame ? window.auditFrame(t) : {}), styleTime);
  console.log(`[storyboard] Saved full-res style frame (1080x1920 @ t=${styleTime}s): ${styleFramePath}`);
  await hi.page.close();

  // 2. Open at 270x480 for fast low-res multi-keyframe storyboard panels
  const lo = await openEpisodePage(browser, baseUrl, EPISODE_REL, 270, 480);
  const panels = [];
  for (let i = 0; i < meta.storyboardKeyframes.length; i++) {
    const kf = meta.storyboardKeyframes[i];
    await lo.page.evaluate((t) => window.renderFrame(t), kf.t);
    const glLost = await lo.page.evaluate(() => window.__glLost);
    if (glLost) throw new Error(`WebGL context lost at panel ${i + 1} (t=${kf.t}s)`);

    const buf = await lo.page.screenshot({ type: 'png' });
    const geoAudit = await lo.page.evaluate((t) => (window.auditFrame ? window.auditFrame(t) : {}), kf.t);

    panels.push({
      ...kf,
      pngBase64: buf.toString('base64'),
      geoAudit,
    });
  }
  await lo.page.close();

  // 3. Composite sheets & run Automated Visual + Geometry Audit
  const { sheetPaths, auditResults } = await analyzeAndCompositeSheets(browser, panels, EPISODE_DIR, epId);
  const failed = auditResults.filter((r) => !r.passed);

  const report = {
    episode: epId,
    generatedAt: new Date().toISOString(),
    elapsedSec: Number(((Date.now() - tStart) / 1000).toFixed(2)),
    styleFrame: { path: styleFramePath, time: styleTime, geoAudit: styleGeoAudit },
    sheetCount: sheetPaths.length,
    panelCount: panels.length,
    sheets: sheetPaths,
    allPassed: failed.length === 0,
    failedCount: failed.length,
    panels: auditResults,
  };

  const reportPath = path.join(EPISODE_DIR, 'storyboard_audit_report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  console.log('\n================ AUTOMATED VISUAL & GEOMETRY AUDIT ================');
  for (const r of auditResults) {
    const status = r.passed ? 'PASS' : 'FAIL';
    const faceStr = r.geoAudit.faceScreenY !== undefined ? ` faceY=${Math.round(r.geoAudit.faceScreenY)}px` : '';
    console.log(
      `[${status}] #${String(r.panelIndex).padStart(2, '0')} ${r.shot} @ ${r.t.toFixed(2)}s | ` +
      `luma=${r.pixelStats.meanLuminance} std=${r.pixelStats.contrastStd} sat=${r.pixelStats.meanSaturation}${faceStr} | ${r.label}`
    );
    for (const iss of r.issues) console.log(`       -> ISSUE: ${iss}`);
  }
  console.log('===================================================================');
  console.log(`[storyboard] Generated ${sheetPaths.length} sheets (${panels.length} panels) + 1 style frame in ${report.elapsedSec}s`);
  console.log(`[storyboard] Audit status: ${report.allPassed ? 'ALL PASSED' : `${failed.length} PANEL(S) FAILED`}`);
  if (!report.allPassed) {
    process.exitCode = 1;
  }
}

async function runFinal(browser, baseUrl) {
  const outDir = path.join(EPISODE_DIR, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const fps = Number(getOpt('--fps', 30));
  const outMp4 = path.resolve(getOpt('--out', path.join(outDir, 'video_only.mp4')));

  const { page } = await openEpisodePage(browser, baseUrl, EPISODE_REL, 1080, 1920, { noAA: true });
  const meta = await page.evaluate(() => window.EPISODE_META);
  const duration = meta.duration;
  const totalFrames = Math.round(duration * fps);
  const fromF = Math.max(0, Number(getOpt('--from', 0)));
  const toF = Math.min(totalFrames, Number(getOpt('--to', totalFrames)));
  console.log(`[final] Piping frames ${fromF}..${toF - 1} of ${totalFrames} (1080x1920 @ ${fps}fps, ${duration}s) directly to FFmpeg -> ${outMp4}`);

  // High-quality JPEG (0.98) frames grabbed straight from WebGL canvas (preserveDrawingBuffer: true).
  // NOTE: page.screenshot() times out and canvas.toDataURL('image/png') takes ~14s/frame on SwiftShader;
  // JPEG 0.98 runs in ~70ms/frame (~3 min total for 1238 frames at 1080x1920).
  const ff = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(fps), '-movflags', '+faststart',
    outMp4,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  const closed = new Promise((resolve) => ff.on('close', resolve));
  const t0 = Date.now();
  for (let f = fromF; f < toF; f++) {
    const t = f / fps;
    const dataUrl = await page.evaluate((sec) => {
      window.renderFrame(sec);
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.98);
    }, t);
    const buf = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
    if (!ff.stdin.write(buf)) {
      await new Promise((r) => ff.stdin.once('drain', r));
    }
    if ((f - fromF) % 15 === 0 || f === toF - 1) {
      const glLost = await page.evaluate(() => window.__glLost);
      if (glLost) throw new Error(`WebGL context lost during final render at frame ${f}`);
      const done = f - fromF + 1;
      const el = (Date.now() - t0) / 1000;
      console.log(`[final] frame ${f + 1}/${toF} (${el.toFixed(1)}s, ETA ${((el / done) * (toF - fromF - done)).toFixed(0)}s)`);
    }
  }
  ff.stdin.end();
  const code = await closed;
  await page.close();
  if (code !== 0) throw new Error(`FFmpeg exited with code ${code}`);
  console.log(`[final] Video render complete: ${outMp4}`);
}

const { server, baseUrl } = await startServer(REPO_ROOT);
const browser = await launchStudioBrowser();
try {
  if (MODE_STORYBOARD) {
    await runStoryboard(browser, baseUrl);
  } else if (MODE_FINAL) {
    await runFinal(browser, baseUrl);
  }
} finally {
  await browser.close();
  server.close();
}
