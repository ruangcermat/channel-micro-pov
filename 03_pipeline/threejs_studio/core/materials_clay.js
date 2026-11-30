/**
 * core/materials_clay.js
 * Procedural Tactile Matte Clay / Stylized Toy 3D material & CanvasTexture generator (Three.js r186).
 * Includes:
 *   - Procedural clay micro-grain & plaster wall textures with baked corner AO depth
 *   - Grouted ceramic tiles & glossy golden cooking oil splatter
 *   - Exact reference-matched SandalIjo green concentric footbed & strap rib textures
 *   - Seamless continuous lofted Mas Dimas brick-red "JADI APA" shirt texture
 *   - High-contrast expressive Mas Dimas face swapper (calm, shock, angry, unmistakable screaming TERROR)
 *   - Soft curved translucent cyan wind ribbon texture & veined amber cockroach wings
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
  tex.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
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
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const u = (x / N) * Math.PI * 2;
        const v = (y / N) * Math.PI * 2;
        const swell =
          Math.sin(u * 2 + Math.cos(v * 3)) * 0.25 +
          Math.cos(v * 4 - Math.sin(u * 2)) * 0.20 +
          Math.sin((u + v) * 6) * 0.12;
        const grain = (rand() - 0.5) * 0.16;
        H[y * N + x] = 0.5 + swell * 0.28 + grain;
      }
    }
    _cachedClayNormal = heightToNormalTexture(H, N, N, 1.45, repeat, repeat);
  }
  const clone = _cachedClayNormal.clone();
  clone.repeat.set(repeat, repeat);
  clone.needsUpdate = true;
  return clone;
}

export function makeClayMaterial(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.0,
    normalMap: opts.noNormal ? null : getClayNormalMap(opts.normalRepeat ?? 3),
    normalScale: new THREE.Vector2(opts.normalScale ?? 0.18, opts.normalScale ?? 0.18),
    ...opts.extra,
  });
}

/* ======================== TEXTURED KOSAN PLASTER WALL (ANTI-FLAT WALLS!) ======================== */

export function createPlasterWallMaterial({
  baseTop = '#D7CFC0',
  baseMid = '#E3DCCD',
  baseBot = '#C5BBA8',
  repeatX = 1,
  repeatY = 1,
} = {}) {
  const S = 512;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');
  const rand = mulberry32(7319);
  const H = new Float32Array(S * S);

  // Vertical warm kosan plaster tone + baked subtle top/bottom corner ambient occlusion!
  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0.0, '#ACA496');   // subtle ceiling cornice AO
  grad.addColorStop(0.10, baseTop);
  grad.addColorStop(0.55, baseMid);
  grad.addColorStop(0.90, baseBot);
  grad.addColorStop(1.0, '#9B9181');   // subtle baseboard floor AO
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Subtle side-corner AO vignette so room corners feel dimensional and sculptural
  const sideGradL = ctx.createLinearGradient(0, 0, S * 0.14, 0);
  sideGradL.addColorStop(0, 'rgba(62, 54, 44, 0.26)');
  sideGradL.addColorStop(1, 'rgba(62, 54, 44, 0.0)');
  ctx.fillStyle = sideGradL;
  ctx.fillRect(0, 0, S, S);

  const sideGradR = ctx.createLinearGradient(S, 0, S * 0.86, 0);
  sideGradR.addColorStop(0, 'rgba(62, 54, 44, 0.26)');
  sideGradR.addColorStop(1, 'rgba(62, 54, 44, 0.0)');
  ctx.fillStyle = sideGradR;
  ctx.fillRect(0, 0, S, S);

  // Hand-troweled matte plaster mottling & clay warmth
  for (let i = 0; i < 420; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 14 + rand() * 54;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const warm = rand() > 0.5;
    g.addColorStop(0, warm ? 'rgba(255,248,234,0.065)' : 'rgba(110,98,82,0.055)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine plaster trowel bump height field
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x / S) * Math.PI * 2;
      const v = (y / S) * Math.PI * 2;
      const wave =
        Math.sin(u * 5 + Math.cos(v * 4)) * 0.25 +
        Math.cos(v * 7 - Math.sin(u * 6)) * 0.22;
      H[y * S + x] = 0.5 + wave * 0.25 + (rand() - 0.5) * 0.22;
    }
  }

  return new THREE.MeshStandardMaterial({
    map: canvasToTexture(cv, { srgb: true, repeatX, repeatY, wrap: false }),
    normalMap: heightToNormalTexture(H, S, S, 2.2, 2, 2),
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.78,
    metalness: 0.0,
  });
}

/* ======================== CERAMIC TILES (BACKSPLASH, COUNTER, FLOOR) ======================== */

export function createCeramicTileMaterials({
  tileColor = '#F0EFEA',
  tileAltColor = '#E4E5DF',
  groutColor = '#6A7480',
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
  const groutW = Math.max(5, Math.round(S * 0.014));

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

      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + 2, y0 + 2, w - 4, h - 4);

      for (let s = 0; s < 16; s++) {
        ctx.fillStyle = `rgba(110,118,128,${0.03 + rand() * 0.04})`;
        ctx.beginPath();
        ctx.arc(x0 + rand() * w, y0 + rand() * h, 1 + rand() * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const lx = (x % tw) / tw;
      const ly = (y % th) / th;
      const e = Math.min(Math.min(lx, 1 - lx), Math.min(ly, 1 - ly));
      const bevel = clamp((e - 0.028) / 0.055, 0, 1);
      H[y * S + x] = 0.12 + bevel * 0.88;
    }
  }

  return new THREE.MeshStandardMaterial({
    map: canvasToTexture(cv, { srgb: true, repeatX, repeatY }),
    normalMap: heightToNormalTexture(H, S, S, 3.6, repeatX, repeatY),
    normalScale: new THREE.Vector2(0.58, 0.58),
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
    { x: 256, y: 215, rx: 148, ry: 108, a: 0.94 },
    { x: 178, y: 262, rx: 98, ry: 74, a: 0.90 },
    { x: 336, y: 245, rx: 92, ry: 70, a: 0.88 },
    { x: 265, y: 315, rx: 78, ry: 88, a: 0.88 },
    { x: 218, y: 386, rx: 28, ry: 68, a: 0.84 },
    { x: 306, y: 400, rx: 24, ry: 74, a: 0.82 },
    { x: 145, y: 178, rx: 42, ry: 34, a: 0.80 },
    { x: 375, y: 168, rx: 38, ry: 30, a: 0.80 },
  ];
  for (let i = 0; i < 30; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = 110 + rand() * 115;
    blobs.push({
      x: 256 + Math.cos(ang) * rad,
      y: 235 + Math.sin(ang) * rad * 0.9,
      rx: 7 + rand() * 16,
      ry: 8 + rand() * 20,
      a: 0.74 + rand() * 0.2,
    });
  }

  for (const b of blobs) {
    const grad = ctx.createRadialGradient(b.x - b.rx * 0.2, b.y - b.ry * 0.2, 4, b.x, b.y, Math.max(b.rx, b.ry));
    grad.addColorStop(0, '#FFE46B');
    grad.addColorStop(0.55, '#F0AC14');
    grad.addColorStop(0.9, '#CC7E08');
    grad.addColorStop(1, 'rgba(204,126,8,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.rx, b.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,253,230,0.48)';
    ctx.beginPath();
    ctx.ellipse(b.x - b.rx * 0.24, b.y - b.ry * 0.26, b.rx * 0.34, b.ry * 0.22, -0.35, 0, Math.PI * 2);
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

  return new THREE.MeshPhysicalMaterial({
    map: canvasToTexture(cv, { srgb: true, wrap: false }),
    alphaMap: canvasToTexture(alphaCv, { srgb: false, wrap: false }),
    transparent: true,
    opacity: 0.52,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 1.0,
    ior: 1.47,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}

/* ======================== SANDAL IJO FOOTBED (GREEN CONCENTRIC RUBBER GROOVES) ======================== */

export function createSandalGreenFootbedMaterial() {
  const S = 512;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');
  const H = new Float32Array(S * S);

  // Rich polymer-clay Swallow green matching reference photo (#2B8E5B)
  ctx.fillStyle = '#2B8E5B';
  ctx.fillRect(0, 0, S, S);

  // Subtle concentric grip rings & horizontal micro-grooves like reference photo
  const cx = S * 0.5;
  const cy = S * 0.5;
  for (let r = 14; r < S * 0.72; r += 11) {
    ctx.strokeStyle = 'rgba(18, 72, 44, 0.34)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.65, r, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(105, 198, 146, 0.20)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.65 + 2, r + 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x - cx) / 0.65;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      const ring = Math.sin(d * 0.57) * 0.5 + 0.5;
      H[y * S + x] = 0.3 + ring * 0.7;
    }
  }

  return new THREE.MeshStandardMaterial({
    map: canvasToTexture(cv, { srgb: true, wrap: false }),
    normalMap: heightToNormalTexture(H, S, S, 2.2, 1, 1),
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.62,
    metalness: 0.0,
  });
}

export function createSandalGreenStrapMaterial() {
  const S = 256;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');
  const H = new Float32Array(S * S);

  ctx.fillStyle = '#288554';
  ctx.fillRect(0, 0, S, S);
  // Subtle molded rubber side ribs matching reference flip-flop strap
  for (let x = 0; x < S; x += 8) {
    ctx.fillStyle = 'rgba(16, 62, 38, 0.28)';
    ctx.fillRect(x, 0, 3, S);
    ctx.fillStyle = 'rgba(110, 200, 150, 0.16)';
    ctx.fillRect(x + 3, 0, 2, S);
  }
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      H[y * S + x] = 0.5 + 0.45 * Math.sin((x / 8) * Math.PI * 2);
    }
  }
  return new THREE.MeshStandardMaterial({
    map: canvasToTexture(cv, { srgb: true, repeatX: 4, repeatY: 1 }),
    normalMap: heightToNormalTexture(H, S, S, 1.8, 4, 1),
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.56,
    metalness: 0.0,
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

  for (let i = 0; i < 45; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 210;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(235,98,22,0.72)' : 'rgba(255,235,145,0.65)';
    ctx.beginPath();
    ctx.arc(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 4 + rand() * 14, 0, Math.PI * 2);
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

  ctx.fillStyle = '#FAF8F2';
  ctx.fillRect(0, 0, S, S);

  ctx.strokeStyle = '#D5D0C6';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.stroke();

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

  ctx.fillStyle = '#181D26';
  ctx.font = 'bold 46px "DejaVu Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let h = 1; h <= 12; h++) {
    const ang = (h / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(String(h), cx + Math.cos(ang) * 166, cy + Math.sin(ang) * 166 + 2);
  }

  ctx.fillStyle = '#222832';
  ctx.beginPath();
  ctx.roundRect(cx - 58, cy + 56, 116, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#4FF2FF';
  ctx.font = 'bold 28px monospace';
  ctx.fillText('02:00', cx, cy + 77);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#181D26';
  ctx.lineCap = 'round';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(0, 24);
  ctx.lineTo(0, -158);
  ctx.stroke();

  ctx.rotate((2 / 12) * Math.PI * 2);
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(0, -112);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#D93B3B';
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();

  return canvasToTexture(cv, { srgb: true, wrap: false });
}

/* ======================== MAS DIMAS SEAMLESS CONTINUOUS T-SHIRT ("JADI APA") ======================== */

/**
 * Full-wrap UV texture for Mas Dimas's continuous sculpted lofted torso mesh!
 * u = 0.5 corresponds cleanly to front +Z chest center; v = 0 bottom hem, v = 1 collar.
 * Eliminates ALL separate chest-patch seams completely!
 */
export function createMasDimasShirtTexture() {
  const W = 2048;
  const H = 1024;
  const cv = makeCanvas(W, H);
  const ctx = cv.getContext('2d');

  // Rich brick-red / crimson matte clay matching Mas Dimas 4-view reference (#A62C2B)
  ctx.fillStyle = '#A62C2B';
  ctx.fillRect(0, 0, W, H);

  // Subtle natural matte-clay cotton shading & gentle fabric hem folds (matching 4-view!)
  const foldGrad = ctx.createLinearGradient(0, H * 0.72, 0, H);
  foldGrad.addColorStop(0, 'rgba(65, 14, 14, 0.0)');
  foldGrad.addColorStop(0.75, 'rgba(65, 14, 14, 0.14)');
  foldGrad.addColorStop(1, 'rgba(52, 10, 10, 0.24)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, H * 0.72, W, H * 0.28);

  // Subtle horizontal hem stitch crease near bottom
  ctx.strokeStyle = 'rgba(72, 16, 16, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.945);
  ctx.lineTo(W, H * 0.945);
  ctx.stroke();

  // Front chest graphic centered cleanly at u = 0.5 (x = 1024), upper-chest (y = 335)
  const cx = W * 0.5;
  const cy = H * 0.33;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 106px "DejaVu Sans", Arial Black, sans-serif';

  ctx.fillStyle = 'rgba(55, 8, 8, 0.45)';
  ctx.fillText('JADI APA', cx + 4, cy + 4);

  ctx.fillStyle = '#FBF9F5';
  ctx.fillText('JADI APA', cx, cy);

  // Sleek crisp golden-yellow stripe directly beneath "JADI APA" (matching reference!)
  ctx.fillStyle = '#F5C62E';
  ctx.beginPath();
  ctx.roundRect(cx - 262, cy + 68, 524, 24, 10);
  ctx.fill();
  ctx.restore();

  return canvasToTexture(cv, { srgb: true, wrap: true });
}

/* ======================== MAS DIMAS EXPRESSION SWAPPER (FIXED TERROR!) ======================== */

/**
 * Generates crisp matte-clay face CanvasTextures mapped cleanly onto the sculpted head UV.
 * Expressions: 'calm', 'shock', 'angry', 'terror' (+ blinking variants).
 * 'terror' is explicitly engineered to look UNMISTAKABLY TERRIFIED & SCREAMING (NEVER smiling!).
 */
function paintMasDimasFace(expr = 'calm', blink = false) {
  const S = 1024;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');

  // Exact warm Southeast Asian polymer-clay skin matching Mas Dimas 4-view reference (#D89668)
  ctx.fillStyle = '#D89668';
  ctx.fillRect(0, 0, S, S);

  // Soft cheek warmth strictly inside inner face zone (zero UV border seam)
  const drawCheek = (x, y, r, alpha) => {
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(210, 92, 72, ${alpha})`);
    g.addColorStop(1, 'rgba(210, 92, 72, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCheek(295, 595, 92, expr === 'terror' ? 0.08 : 0.25);
  drawCheek(729, 595, 92, expr === 'terror' ? 0.08 : 0.25);

  // Pale bluish panic pallor across upper brow/temples on TERROR
  if (expr === 'terror') {
    const tg = ctx.createRadialGradient(512, 290, 20, 512, 290, 300);
    tg.addColorStop(0, 'rgba(110, 160, 224, 0.44)');
    tg.addColorStop(1, 'rgba(110, 160, 224, 0)');
    ctx.fillStyle = tg;
    ctx.fillRect(0, 0, S, S);
  }

  const lx = 368;
  const rx = 656;
  const ey = 496;

  const drawEye = (x, y) => {
    if (blink && expr !== 'terror' && expr !== 'shock') {
      ctx.strokeStyle = '#1E1815';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y + 8, 56, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      return;
    }

    const rX = expr === 'terror' ? 88 : expr === 'shock' ? 80 : expr === 'angry' ? 72 : 70;
    const rY = expr === 'terror' ? 98 : expr === 'shock' ? 86 : expr === 'angry' ? 60 : 58;

    // Soft orbital clay shadow
    ctx.fillStyle = expr === 'terror' ? 'rgba(92, 54, 48, 0.34)' : 'rgba(128, 74, 46, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, rX + 12, rY + 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bright sclera
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(x, y, rX, rY, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp clay lash outline
    ctx.strokeStyle = '#241914';
    ctx.lineWidth = expr === 'terror' ? 11 : 9;
    ctx.stroke();

    // Iris + Pupil: TINY pinpoint pupils in TERROR for instant comic horror!
    if (expr === 'terror') {
      // Faint panic ring around tiny pupil
      ctx.strokeStyle = 'rgba(120, 130, 150, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 6, 32, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#141010';
      ctx.beginPath();
      ctx.arc(x, y - 6, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x - 6, y - 12, 6, 0, Math.PI * 2);
      ctx.fill();

      // Lower eyelid panic stress bags
      ctx.strokeStyle = 'rgba(105, 58, 46, 0.65)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y + 18, rX * 0.85, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();
    } else {
      const irisR = expr === 'shock' ? 28 : 37;
      const pupilR = expr === 'shock' ? 17 : 21;
      const lookY = expr === 'shock' ? 8 : 2;
      ctx.fillStyle = '#4A2C1A';
      ctx.beginPath();
      ctx.arc(x, y + lookY, irisR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#18100C';
      ctx.beginPath();
      ctx.arc(x, y + lookY, pupilR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x - irisR * 0.34, y + lookY - irisR * 0.34, Math.max(7, irisR * 0.28), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + irisR * 0.32, y + lookY + irisR * 0.22, Math.max(4, irisR * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }

    // Angry upper eyelid slant
    if (expr === 'angry') {
      ctx.fillStyle = '#D89668';
      ctx.beginPath();
      const inward = x < 512 ? 1 : -1;
      ctx.moveTo(x - rX - 18, y - rY - 22);
      ctx.lineTo(x + rX + 18, y - rY - 22);
      ctx.lineTo(x + inward * (rX + 14), y - 2);
      ctx.lineTo(x - inward * (rX + 14), y - 34);
      ctx.closePath();
      ctx.fill();
    }
  };

  drawEye(lx, ey);
  drawEye(rx, ey);

  // Expressive sculpted matte-clay eyebrows
  ctx.strokeStyle = '#1A181A';
  ctx.lineCap = 'round';

  if (expr === 'calm') {
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(lx - 66, ey - 84);
    ctx.quadraticCurveTo(lx + 2, ey - 104, lx + 64, ey - 86);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx - 64, ey - 86);
    ctx.quadraticCurveTo(rx - 2, ey - 104, rx + 66, ey - 84);
    ctx.stroke();
  } else if (expr === 'shock') {
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(lx - 72, ey - 108);
    ctx.quadraticCurveTo(lx - 4, ey - 166, lx + 68, ey - 118);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx - 68, ey - 118);
    ctx.quadraticCurveTo(rx + 4, ey - 166, rx + 72, ey - 108);
    ctx.stroke();
  } else if (expr === 'angry') {
    ctx.lineWidth = 32;
    ctx.beginPath();
    ctx.moveTo(lx - 74, ey - 104);
    ctx.lineTo(lx + 72, ey - 48);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx + 74, ey - 104);
    ctx.lineTo(rx - 72, ey - 48);
    ctx.stroke();
  } else if (expr === 'terror') {
    // High panicked inverted-V brows (/ \) + vertical worry creases!
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.moveTo(lx - 86, ey - 82);
    ctx.quadraticCurveTo(lx - 10, ey - 152, lx + 72, ey - 156);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx + 86, ey - 82);
    ctx.quadraticCurveTo(rx + 10, ey - 152, rx - 72, ey - 156);
    ctx.stroke();

    // Forehead terror wrinkle lines between brows
    ctx.strokeStyle = 'rgba(110, 62, 42, 0.72)';
    ctx.lineWidth = 8;
    for (const wx of [486, 512, 538]) {
      ctx.beginPath();
      ctx.moveTo(wx, ey - 162);
      ctx.lineTo(wx, ey - 118);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(410, ey - 188);
    ctx.quadraticCurveTo(512, ey - 208, 614, ey - 188);
    ctx.stroke();
  }

  // Subtle nose shadow under 3D clay nose
  ctx.fillStyle = 'rgba(136, 76, 44, 0.24)';
  ctx.beginPath();
  ctx.ellipse(512, 578, 34, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive mouth
  const my = 706;
  if (expr === 'calm') {
    ctx.strokeStyle = '#6A3828';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(444, my - 4);
    ctx.quadraticCurveTo(512, my + 24, 580, my - 4);
    ctx.stroke();
  } else if (expr === 'shock') {
    ctx.fillStyle = '#4E1418';
    ctx.beginPath();
    ctx.ellipse(512, my + 12, 56, 72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2B0D10';
    ctx.lineWidth = 11;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(472, my - 48, 80, 24, 9);
    ctx.fill();
  } else if (expr === 'angry') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(412, my - 30, 200, 66, 20);
    ctx.fill();
    ctx.strokeStyle = '#301412';
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(418, my + 3);
    ctx.lineTo(606, my + 3);
    for (let tx = 456; tx <= 568; tx += 36) {
      ctx.moveTo(tx, my - 26);
      ctx.lineTo(tx, my + 32);
    }
    ctx.stroke();
  } else if (expr === 'terror') {
    // UNMISTAKABLE SCREAMING HORROR MOUTH (arched HIGH in center, corners pulled sharply DOWN — ZERO smile!)
    ctx.save();
    ctx.fillStyle = '#380910';
    ctx.beginPath();
    // Top lip arches steeply UP in the center like a horrified scream ("AAAHHH!")
    ctx.moveTo(376, my + 66);
    ctx.bezierCurveTo(378, my - 58, 444, my - 88, 512, my - 88);
    ctx.bezierCurveTo(580, my - 88, 646, my - 58, 648, my + 66);
    // Bottom lip dips DOWN in a trembling arched-frown hollow (corners stay LOW!)
    ctx.bezierCurveTo(646, my + 114, 588, my + 90, 512, my + 86);
    ctx.bezierCurveTo(436, my + 90, 378, my + 114, 376, my + 66);
    ctx.closePath();
    ctx.fill();

    // Clip inner mouth for screaming teeth & tongue
    ctx.save();
    ctx.clip();

    // Upper panic teeth curve along arched top lip
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(512, my - 68, 108, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2A0A0E';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Lower panic teeth along bottom lip edge
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(512, my + 96, 98, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Trembling tongue at very back-bottom of screaming throat
    ctx.fillStyle = '#C94456';
    ctx.beginPath();
    ctx.ellipse(512, my + 48, 62, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Strong dark horror-mouth rim outline
    ctx.strokeStyle = '#24080B';
    ctx.lineWidth = 14;
    ctx.stroke();

    // Nasolabial scream stress creases flanking mouth corners
    ctx.strokeStyle = 'rgba(112, 60, 42, 0.72)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(382, my - 46);
    ctx.quadraticCurveTo(342, my + 16, 356, my + 86);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(642, my - 46);
    ctx.quadraticCurveTo(682, my + 16, 668, my + 86);
    ctx.stroke();
    ctx.restore();

    // Vivid cold-sweat droplets on temples
    const drawSweat = (sx, sy, sc) => {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(sc, sc);
      ctx.fillStyle = '#6BE4FF';
      ctx.strokeStyle = '#1B6F94';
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
    drawSweat(236, 352, 1.12);
    drawSweat(788, 336, 1.05);
    drawSweat(812, 426, 0.76);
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

/* ======================== CURVED TRANSLUCENT CYAN WIND RIBBON TEXTURE ======================== */

export function createWindRibbonTexture() {
  const W = 512;
  const H = 64;
  const cv = makeCanvas(W, H);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  // Soft translucent cyan airflow streak fading smoothly at head, tail, and side edges
  const gradX = ctx.createLinearGradient(0, 0, W, 0);
  gradX.addColorStop(0.0, 'rgba(64, 245, 255, 0.0)');
  gradX.addColorStop(0.18, 'rgba(92, 248, 255, 0.65)');
  gradX.addColorStop(0.55, 'rgba(215, 255, 255, 0.92)');
  gradX.addColorStop(0.84, 'rgba(42, 224, 255, 0.55)');
  gradX.addColorStop(1.0, 'rgba(42, 224, 255, 0.0)');

  ctx.fillStyle = gradX;
  ctx.fillRect(0, 0, W, H);

  // Soft vertical edge feather mask via destination-in
  ctx.globalCompositeOperation = 'destination-in';
  const gradY = ctx.createLinearGradient(0, 0, 0, H);
  gradY.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  gradY.addColorStop(0.32, 'rgba(255,255,255,0.85)');
  gradY.addColorStop(0.5, 'rgba(255,255,255,1.0)');
  gradY.addColorStop(0.68, 'rgba(255,255,255,0.85)');
  gradY.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = gradY;
  ctx.fillRect(0, 0, W, H);

  return canvasToTexture(cv, { srgb: true, wrap: false });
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

  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(65,34,16,0.16)' : 'rgba(182,126,84,0.12)';
    ctx.fillRect(rand() * W, 0, 3 + rand() * 14, H);
  }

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
    normalScale: new THREE.Vector2(0.16, 0.16),
  });
}

export function createStainlessSteelMaterial() {
  const S = 256;
  const cv = makeCanvas(S, S);
  const ctx = cv.getContext('2d');
  const rand = mulberry32(2233);
  ctx.fillStyle = '#CFD6DE';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    const shade = 196 + Math.floor(rand() * 28);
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

  ctx.strokeStyle = 'rgba(92, 40, 12, 0.9)';
  ctx.lineWidth = 6;
  ctx.stroke();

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
