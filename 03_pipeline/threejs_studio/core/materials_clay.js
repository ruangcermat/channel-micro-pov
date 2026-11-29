/**
 * core/materials_clay.js
 * Procedural Tactile Matte Clay / Stylized Toy 3D material & CanvasTexture generator.
 * Adheres strictly to Three.js r186 API (SRGBColorSpace for color maps, NoColorSpace for data/normal maps)
 * and incorporates heightToNormal procedural tangent-space normal generation.
 */
import * as THREE from 'three';
import { mulberry32, clamp } from './camera_presets.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function canvasToTexture(canvas, { srgb = true, repeatX = 1, repeatY = 1, wrap = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Convert a 2D height field Float32Array (0..1) into a wrapping tangent-space normal DataTexture.
 */
export function heightToNormalTexture(H, w, h, strength = 2.0, repeatX = 1, repeatY = 1) {
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const xl = (x - 1 + w) % w;
      const xr = (x + 1) % w;
      const yd = (y - 1 + h) % h;
      const yu = (y + 1) % h;
      const dx = (H[y * w + xr] - H[y * w + xl]) * 0.5 * strength;
      const dy = (H[yu * w + x] - H[yd * w + x]) * 0.5 * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * w + x) * 4;
      out[i] = Math.round(nx * 127.5 + 127.5);
      out[i + 1] = Math.round(ny * 127.5 + 127.5);
      out[i + 2] = Math.round(nz * 127.5 + 127.5);
      out[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/* ======================== CLAY MICRO-GRAIN NORMAL MAP ======================== */

let _cachedClayNormal = null;
export function getClayNormalMap(repeat = 4) {
  if (!_cachedClayNormal) {
    const N = 256;
    const rand = mulberry32(4041);
    const H = new Float32Array(N * N);
    // Low-frequency organic clay thumb-smooth undulations + fine micro-pore grain
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const u = (x / N) * Math.PI * 2;
        const v = (y / N) * Math.PI * 2;
        const swell =
          Math.sin(u * 2 + Math.cos(v * 3)) * 0.25 +
          Math.cos(v * 4 - Math.sin(u * 2)) * 0.2 +
          Math.sin((u + v) * 6) * 0.1;
        const grain = (rand() - 0.5) * 0.18;
        H[y * N + x] = 0.5 + swell * 0.3 + grain;
      }
    }
    _cachedClayNormal = heightToNormalTexture(H, N, N, 1.35, repeat, repeat);
  }
  const clone = _cachedClayNormal.clone();
  clone.repeat.set(repeat, repeat);
  clone.needsUpdate = true;
  return clone;
}

export function makeClayMaterial(color, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.0,
    normalMap: opts.noNormal ? null : getClayNormalMap(opts.normalRepeat ?? 3),
    normalScale: new THREE.Vector2(opts.normalScale ?? 0.18, opts.normalScale ?? 0.18),
    ...opts.extra,
  });
  return mat;
}

/* ======================== CERAMIC TILES (BACKSPLASH, COUNTER, FLOOR) ======================== */

export function createCeramicTileMaterials({
  tileColor = '#F0EFEA',
  tileAltColor = '#E7E6E0',
  groutColor = '#8E96A0',
  tilesX = 4,
  tilesY = 4,
  repeatX = 3,
  repeatY = 2,
  roughness = 0.42,
} = {}) {
  const S = 512;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');
  const rand = mulberry32(9021);
  const H = new Float32Array(S * S);

  ctx.fillStyle = groutColor;
  ctx.fillRect(0, 0, S, S);

  const tw = S / tilesX;
  const th = S / tilesY;
  const groutW = Math.max(4, Math.round(S * 0.012));

  for (let ty = 0; ty < tilesY; ty++) {
    for (let tx = 0; tx < tilesX; tx++) {
      const x0 = Math.round(tx * tw + groutW * 0.5);
      const y0 = Math.round(ty * th + groutW * 0.5);
      const w = Math.round(tw - groutW);
      const h = Math.round(th - groutW);

      const base = (tx + ty) % 2 === 0 ? tileColor : tileAltColor;
      const g = ctx.createLinearGradient(x0, y0, x0 + w, y0 + h);
      g.addColorStop(0, base);
      g.addColorStop(1, tileAltColor);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x0, y0, w, h, 4);
      ctx.fill();

      // Subtle ceramic glaze speckle & inner edge highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + 2, y0 + 2, w - 4, h - 4);

      for (let s = 0; s < 18; s++) {
        ctx.fillStyle = `rgba(120,128,136,${0.03 + rand() * 0.04})`;
        ctx.beginPath();
        ctx.arc(x0 + rand() * w, y0 + rand() * h, 1 + rand() * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Height map for beveled ceramic tiles & recessed grout
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const lx = (x % tw) / tw;
      const ly = (y % th) / th;
      const edgeX = Math.min(lx, 1 - lx);
      const edgeY = Math.min(ly, 1 - ly);
      const e = Math.min(edgeX, edgeY);
      const bevel = clamp((e - 0.025) / 0.05, 0, 1);
      H[y * S + x] = 0.15 + bevel * 0.85;
    }
  }

  const map = canvasToTexture(cv, { srgb: true, repeatX, repeatY });
  const normalMap = heightToNormalTexture(H, S, S, 3.2, repeatX, repeatY);

  return new THREE.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness,
    metalness: 0.03,
  });
}

/* ======================== GLOSSY COOKING OIL PATCH ======================== */

export function createOilPatchMaterial() {
  const S = 512;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');
  const alphaCv = makeCanvas(S, S);
  const actx = alphaCv.getContext('2d');
  const rand = mulberry32(7711);

  ctx.clearRect(0, 0, S, S);
  actx.fillStyle = '#000000';
  actx.fillRect(0, 0, S, S);

  const blobs = [
    { x: 256, y: 215, rx: 145, ry: 105, a: 0.92 },
    { x: 180, y: 260, rx: 95, ry: 72, a: 0.88 },
    { x: 335, y: 245, rx: 90, ry: 68, a: 0.86 },
    { x: 265, y: 310, rx: 75, ry: 85, a: 0.85 },
    { x: 220, y: 380, rx: 28, ry: 65, a: 0.82 }, // oil drip
    { x: 305, y: 395, rx: 22, ry: 72, a: 0.8 },  // oil drip
    { x: 145, y: 180, rx: 40, ry: 32, a: 0.78 },
    { x: 375, y: 170, rx: 36, ry: 28, a: 0.78 },
  ];

  // Add smaller oil splatter droplets
  for (let i = 0; i < 28; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = 110 + rand() * 115;
    blobs.push({
      x: 256 + Math.cos(ang) * rad,
      y: 235 + Math.sin(ang) * rad * 0.9,
      rx: 7 + rand() * 16,
      ry: 8 + rand() * 20,
      a: 0.72 + rand() * 0.2,
    });
  }

  for (const b of blobs) {
    const grad = ctx.createRadialGradient(b.x - b.rx * 0.2, b.y - b.ry * 0.2, 4, b.x, b.y, Math.max(b.rx, b.ry));
    grad.addColorStop(0, '#FFE474');
    grad.addColorStop(0.55, '#F2B41C');
    grad.addColorStop(0.9, '#D88D0E');
    grad.addColorStop(1, 'rgba(216,141,14,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.rx, b.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Specular wet sheen highlight baked lightly for extra readability at low-res
    ctx.fillStyle = 'rgba(255,253,230,0.42)';
    ctx.beginPath();
    ctx.ellipse(b.x - b.rx * 0.25, b.y - b.ry * 0.28, b.rx * 0.34, b.ry * 0.22, -0.35, 0, Math.PI * 2);
    ctx.fill();

    const agrad = actx.createRadialGradient(b.x, b.y, 4, b.x, b.y, Math.max(b.rx, b.ry));
    const v = Math.round(b.a * 255);
    agrad.addColorStop(0, `rgb(${v},${v},${v})`);
    agrad.addColorStop(0.78, `rgb(${Math.round(v * 0.92)},${Math.round(v * 0.92)},${Math.round(v * 0.92)})`);
    agrad.addColorStop(1, 'rgb(0,0,0)');
    actx.fillStyle = agrad;
    actx.beginPath();
    actx.ellipse(b.x, b.y, b.rx, b.ry, 0, 0, Math.PI * 2);
    actx.fill();
  }

  const map = canvasToTexture(cv, { srgb: true, wrap: false });
  const alphaMap = canvasToTexture(alphaCv, { srgb: false, wrap: false });

  return new THREE.MeshPhysicalMaterial({
    map,
    alphaMap,
    transparent: true,
    roughness: 0.06,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}

/* ======================== NOODLE BROTH & INSTANT NOODLES ======================== */

export function createNoodleBrothMaterial() {
  const S = 512;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');
  const rand = mulberry32(3141);

  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  grad.addColorStop(0, '#F5C94C');
  grad.addColorStop(0.65, '#E4A628');
  grad.addColorStop(1, '#B87414');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Floating chili oil droplets & scallion flecks
  for (let i = 0; i < 45; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 210;
    const x = 256 + Math.cos(a) * r;
    const y = 256 + Math.sin(a) * r;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(235,98,22,0.72)' : 'rgba(255,235,145,0.65)';
    ctx.beginPath();
    ctx.arc(x, y, 4 + rand() * 14, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 24; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 195;
    ctx.fillStyle = '#3F8F3B';
    ctx.beginPath();
    ctx.ellipse(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 8, 4, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return new THREE.MeshPhysicalMaterial({
    map: canvasToTexture(cv, { srgb: true, wrap: false }),
    roughness: 0.12,
    metalness: 0.0,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });
}

export function createNoodleMaterial() {
  return makeClayMaterial('#F5D260', { roughness: 0.36, normalScale: 0.14 });
}

/* ======================== WALL CLOCK (EXACTLY 02:00) ======================== */

export function createWallClockTexture() {
  const S = 512;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');
  const cx = 256;
  const cy = 256;

  // Clean cream-white clock dial
  ctx.fillStyle = '#FAF8F2';
  ctx.fillRect(0, 0, S, S);

  // Subtle rim ring
  ctx.strokeStyle = '#D5D0C6';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.stroke();

  // Minute ticks
  for (let i = 0; i < 60; i++) {
    const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r0 = isHour ? 204 : 216;
    const r1 = 230;
    ctx.strokeStyle = isHour ? '#1E242E' : '#8A909A';
    ctx.lineWidth = isHour ? 7 : 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.stroke();
  }

  // Bold readable numbers 1..12
  ctx.fillStyle = '#181D26';
  ctx.font = 'bold 46px "DejaVu Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let h = 1; h <= 12; h++) {
    const ang = (h / 12) * Math.PI * 2 - Math.PI / 2;
    const r = 166;
    ctx.fillText(String(h), cx + Math.cos(ang) * r, cy + Math.sin(ang) * r + 2);
  }

  // Digital sub-readout "02:00" for unmistakable clarity at 270x480
  ctx.fillStyle = '#222832';
  ctx.beginPath();
  ctx.roundRect(cx - 58, cy + 56, 116, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#4FF2FF';
  ctx.font = 'bold 28px monospace';
  ctx.fillText('02:00', cx, cy + 77);

  // Minute hand pointing straight up to 12 (02:00)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#181D26';
  ctx.lineCap = 'round';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(0, 24);
  ctx.lineTo(0, -158);
  ctx.stroke();

  // Hour hand pointing directly at 2 (60 deg clockwise from 12)
  ctx.rotate((2 / 12) * Math.PI * 2);
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(0, -112);
  ctx.stroke();
  ctx.restore();

  // Red center cap
  ctx.fillStyle = '#D93B3B';
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();

  return canvasToTexture(cv, { srgb: true, wrap: false });
}

/* ======================== MAS DIMAS "JADI APA" T-SHIRT ======================== */

export function createMasDimasShirtTexture() {
  const W = 1024;
  const H = 1024;
  const cv = makeCanvas(W, H);
  const ctx = cv.getContext('2d');

  // Pure uniform Crimson / Brick-Red base (#A62C2B) so chest patch blends 100% seamlessly into torso!
  ctx.fillStyle = '#A62C2B';
  ctx.fillRect(0, 0, W, H);

  // Front chest graphic centered cleanly at u = 0.5 (front +Z of torso decal/panel)
  const cx = W * 0.5;
  const cy = H * 0.44;

  // Bold white "JADI APA"
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 138px "DejaVu Sans", Arial Black, sans-serif';

  // Crisp subtle drop shadow for maximum punch on mobile
  ctx.fillStyle = 'rgba(58, 8, 8, 0.55)';
  ctx.fillText('JADI APA', cx + 5, cy + 6);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('JADI APA', cx, cy);

  // Iconic vibrant yellow accent stripe underneath "JADI APA"
  ctx.fillStyle = '#F7C924';
  ctx.beginPath();
  ctx.roundRect(cx - 345, cy + 88, 690, 38, 14);
  ctx.fill();

  // Thin crisp highlight line on stripe
  ctx.fillStyle = '#FFF2A6';
  ctx.fillRect(cx - 325, cy + 94, 650, 8);
  ctx.restore();

  return canvasToTexture(cv, { srgb: true, wrap: false });
}

/* ======================== MAS DIMAS EXPRESSION SWAPPER ======================== */

/**
 * Generates crisp matte-clay face CanvasTextures for:
 * 'calm', 'shock', 'angry', 'terror' (+ blinking variants).
 * Uses uniform '#E3A67B' perimeter matching skinMat so the curved face plate has ZERO visible UV edge seams.
 */
function paintMasDimasFace(expr = 'calm', blink = false) {
  const S = 1024;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');

  // Exact uniform base skin color matching skinMat ('#E3A67B') -> zero border seam!
  ctx.fillStyle = '#E3A67B';
  ctx.fillRect(0, 0, S, S);

  // Subtle central warm highlight kept strictly inside inner face area (fades to 0 before edges)
  const innerGrad = ctx.createRadialGradient(512, 490, 40, 512, 490, 350);
  innerGrad.addColorStop(0, 'rgba(255, 224, 198, 0.20)');
  innerGrad.addColorStop(1, 'rgba(255, 224, 198, 0.0)');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(0, 0, S, S);

  // Soft warm clay cheek blush
  const drawCheek = (x, y, r, alpha) => {
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(224, 102, 82, ${alpha})`);
    g.addColorStop(1, 'rgba(224, 102, 82, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCheek(295, 580, 92, expr === 'terror' ? 0.12 : 0.30);
  drawCheek(729, 580, 92, expr === 'terror' ? 0.12 : 0.30);

  // Pale terror forehead radial tint (fades cleanly before border)
  if (expr === 'terror') {
    const tg = ctx.createRadialGradient(512, 270, 20, 512, 270, 260);
    tg.addColorStop(0, 'rgba(115, 168, 228, 0.36)');
    tg.addColorStop(1, 'rgba(115, 168, 228, 0)');
    ctx.fillStyle = tg;
    ctx.fillRect(0, 0, S, S);
  }

  // Eye coordinates
  const lx = 365;
  const rx = 659;
  const ey = 465;

  // Draw eyes
  const drawEye = (x, y) => {
    if (blink && expr !== 'terror' && expr !== 'shock') {
      ctx.strokeStyle = '#1E1A18';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y + 10, 58, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      return;
    }

    const rX = expr === 'terror' ? 88 : expr === 'shock' ? 80 : expr === 'angry' ? 68 : 64;
    const rY = expr === 'terror' ? 98 : expr === 'shock' ? 88 : expr === 'angry' ? 62 : 70;

    // Subtle orbital clay shadow
    ctx.fillStyle = 'rgba(120, 68, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, rX + 10, rY + 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bright white sclera
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(x, y, rX, rY, 0, 0, Math.PI * 2);
    ctx.fill();

    // Outline
    ctx.strokeStyle = '#2A1F1A';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Iris + Pupil (tiny shrunken pupils in terror/shock for instant cartoon panic!)
    const pupilR = expr === 'terror' ? 22 : expr === 'shock' ? 28 : expr === 'angry' ? 38 : 40;
    const lookY = expr === 'terror' ? -16 : expr === 'shock' ? 12 : 4;
    ctx.fillStyle = '#231710';
    ctx.beginPath();
    ctx.arc(x, y + lookY, pupilR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp glossy eye specular catchlights
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x - pupilR * 0.38, y + lookY - pupilR * 0.38, Math.max(8, pupilR * 0.32), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + pupilR * 0.35, y + lookY + pupilR * 0.25, Math.max(4, pupilR * 0.16), 0, Math.PI * 2);
    ctx.fill();

    // Angry upper eyelid cut
    if (expr === 'angry') {
      ctx.fillStyle = '#E2A376';
      ctx.beginPath();
      const inward = x < 512 ? 1 : -1;
      ctx.moveTo(x - rX - 18, y - rY - 22);
      ctx.lineTo(x + rX + 18, y - rY - 22);
      ctx.lineTo(x + inward * (rX + 12), y - 2);
      ctx.lineTo(x - inward * (rX + 12), y - 34);
      ctx.closePath();
      ctx.fill();
    }
  };

  drawEye(lx, ey);
  drawEye(rx, ey);

  // Expressive thick dark clay eyebrows (clear flip between angry vs worried/terror!)
  ctx.strokeStyle = '#1B191B';
  ctx.lineWidth = 30;
  ctx.lineCap = 'round';

  if (expr === 'calm') {
    ctx.beginPath();
    ctx.moveTo(lx - 70, ey - 96);
    ctx.quadraticCurveTo(lx, ey - 118, lx + 68, ey - 98);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx - 68, ey - 98);
    ctx.quadraticCurveTo(rx, ey - 118, rx + 70, ey - 96);
    ctx.stroke();
  } else if (expr === 'shock') {
    // High arched surprised brows
    ctx.beginPath();
    ctx.moveTo(lx - 76, ey - 114);
    ctx.quadraticCurveTo(lx - 8, ey - 172, lx + 70, ey - 122);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx - 70, ey - 122);
    ctx.quadraticCurveTo(rx + 8, ey - 172, rx + 76, ey - 114);
    ctx.stroke();
  } else if (expr === 'angry') {
    // Fierce V-brows angled steeply down toward center nose
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(lx - 78, ey - 112);
    ctx.lineTo(lx + 76, ey - 58);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx + 78, ey - 112);
    ctx.lineTo(rx - 76, ey - 58);
    ctx.stroke();
  } else if (expr === 'terror') {
    // High worried/terrified inverted-V brows (inner corners lifted high!)
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.moveTo(lx - 84, ey - 95);
    ctx.quadraticCurveTo(lx - 15, ey - 155, lx + 74, ey - 152);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx + 84, ey - 95);
    ctx.quadraticCurveTo(rx + 15, ey - 155, rx - 74, ey - 152);
    ctx.stroke();
  }

  // Subtle nose bridge & tip shadow (3D clay nose sits right over this)
  ctx.fillStyle = 'rgba(145, 82, 48, 0.22)';
  ctx.beginPath();
  ctx.ellipse(512, 578, 36, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive mouth
  const my = 702;
  if (expr === 'calm') {
    ctx.strokeStyle = '#4A251B';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(430, my);
    ctx.quadraticCurveTo(512, my + 32, 594, my - 4);
    ctx.stroke();
  } else if (expr === 'shock') {
    // Open oval gasp mouth
    ctx.fillStyle = '#5E1A1E';
    ctx.beginPath();
    ctx.ellipse(512, my + 8, 66, 82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#331214';
    ctx.lineWidth = 12;
    ctx.stroke();
    // Upper teeth & tongue
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(468, my - 60, 88, 28, 10);
    ctx.fill();
    ctx.fillStyle = '#D95D66';
    ctx.beginPath();
    ctx.ellipse(512, my + 56, 38, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expr === 'angry') {
    // Gritted teeth fierce snarl
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(408, my - 34, 208, 72, 22);
    ctx.fill();
    ctx.strokeStyle = '#361614';
    ctx.lineWidth = 14;
    ctx.stroke();
    // Teeth divider lines
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(414, my + 2);
    ctx.lineTo(610, my + 2);
    for (let tx = 456; tx <= 568; tx += 36) {
      ctx.moveTo(tx, my - 30);
      ctx.lineTo(tx, my + 34);
    }
    ctx.stroke();
  } else if (expr === 'terror') {
    // Huge screaming panic mouth!
    ctx.fillStyle = '#5A141A';
    ctx.beginPath();
    ctx.moveTo(392, my - 24);
    ctx.quadraticCurveTo(512, my - 80, 632, my - 24);
    ctx.quadraticCurveTo(646, my + 98, 512, my + 114);
    ctx.quadraticCurveTo(378, my + 98, 392, my - 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2B0D10';
    ctx.lineWidth = 14;
    ctx.stroke();

    // Upper & lower teeth
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(428, my - 50, 168, 32, 10);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(444, my + 66, 136, 26, 10);
    ctx.fill();

    // Tongue
    ctx.fillStyle = '#DF5B68';
    ctx.beginPath();
    ctx.ellipse(512, my + 48, 56, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Comic blue panic sweat drops on temple!
    const drawSweat = (sx, sy, sc) => {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(sc, sc);
      ctx.fillStyle = '#6BE1FF';
      ctx.strokeStyle = '#1E7398';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.bezierCurveTo(22, -4, 24, 28, 0, 34);
      ctx.bezierCurveTo(-24, 28, -22, -4, 0, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-6, 6, 5, 11, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawSweat(218, 360, 1.15);
    drawSweat(808, 340, 1.0);
    drawSweat(835, 425, 0.72);
  }

  return canvasToTexture(cv, { srgb: true, wrap: false });
}

export function createMasDimasFaceTextures() {
  const expressions = ['calm', 'shock', 'angry', 'terror'];
  const map = {};
  for (const e of expressions) {
    map[e] = paintMasDimasFace(e, false);
    map[`${e}_blink`] = paintMasDimasFace(e, true);
  }
  return map;
}

/* ======================== WOOD DOOR, STAINLESS, SWITCH, WING ======================== */

export function createWoodDoorMaterial() {
  const W = 512;
  const H = 1024;
  const cv = makeCanvas(W, H);
  const ctx = cv.getContext('2d');
  const rand = mulberry32(8123);

  ctx.fillStyle = '#8C5836';
  ctx.fillRect(0, 0, W, H);

  // Warm stylized wood grain bands
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(65,34,16,0.16)' : 'rgba(182,126,84,0.12)';
    ctx.fillRect(rand() * W, 0, 3 + rand() * 14, H);
  }

  // Two classic Indonesian kosan recessed door panels
  const drawPanel = (x, y, w, h) => {
    ctx.fillStyle = '#7A4A2C';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#5B341C';
    ctx.lineWidth = 10;
    ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = '#A87049';
    ctx.lineWidth = 5;
    ctx.strokeRect(x + 12, y + 12, w - 24, h - 24);
  };
  drawPanel(64, 72, 384, 390);
  drawPanel(64, 535, 384, 415);

  return new THREE.MeshStandardMaterial({
    map: canvasToTexture(cv, { srgb: true, wrap: false }),
    roughness: 0.66,
    metalness: 0.0,
    normalMap: getClayNormalMap(2),
    normalScale: new THREE.Vector2(0.15, 0.15),
  });
}

export function createStainlessSteelMaterial() {
  const S = 256;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');
  const rand = mulberry32(2233);
  ctx.fillStyle = '#D2D9E0';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    const shade = 200 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
    ctx.fillRect(0, y, S, 2);
  }
  return new THREE.MeshStandardMaterial({
    map: canvasToTexture(cv, { srgb: true, repeatX: 2, repeatY: 2 }),
    roughness: 0.28,
    metalness: 0.78,
  });
}

export function createBrocoSwitchTexture() {
  const S = 256;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#F6F5F0';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#D6D4CC';
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, S - 20, S - 20);
  ctx.fillStyle = '#6C737E';
  ctx.font = 'bold 20px "DejaVu Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BROCO', 128, 46);
  return canvasToTexture(cv, { srgb: true, wrap: false });
}

export function createCockroachWingMaterial() {
  const W = 512;
  const H = 256;
  const cv = makeCanvas(W, H);
  const ctx = cv.getContext('2d');

  ctx.clearRect(0, 0, W, H);

  // Translucent amber-brown cockroach tegmina wing shape
  const grad = ctx.createLinearGradient(0, H * 0.5, W, H * 0.5);
  grad.addColorStop(0, 'rgba(138, 66, 22, 0.92)');
  grad.addColorStop(0.45, 'rgba(196, 114, 42, 0.78)');
  grad.addColorStop(1, 'rgba(232, 165, 84, 0.55)');

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(18, H * 0.52);
  ctx.bezierCurveTo(110, 18, 380, 12, 492, H * 0.44);
  ctx.bezierCurveTo(498, H * 0.76, 310, H - 16, 18, H * 0.62);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Wing perimeter rim
  ctx.strokeStyle = 'rgba(92, 40, 12, 0.9)';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Crisp branching chitin veins
  ctx.clip();
  ctx.strokeStyle = 'rgba(95, 42, 14, 0.65)';
  ctx.lineCap = 'round';
  const veins = [
    [22, 134, 210, 68, 468, 92],
    [22, 138, 235, 112, 480, 128],
    [22, 142, 240, 152, 460, 174],
    [22, 148, 200, 195, 390, 216],
  ];
  for (const [x0, y0, cx1, cy1, x1, y1] of veins) {
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx1, cy1, x1, y1);
    ctx.stroke();
  }
  // Fine cross-veins
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(110, 52, 18, 0.42)';
  for (let x = 90; x < 440; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x + 18, 224);
    ctx.stroke();
  }
  ctx.restore();

  return new THREE.MeshPhysicalMaterial({
    map: canvasToTexture(cv, { srgb: true, wrap: false }),
    transparent: true,
    opacity: 0.9,
    roughness: 0.25,
    metalness: 0.02,
    clearcoat: 0.5,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}
