/**
 * core/sets/kitchen_kosan.js
 * Reusable Lived-In Indonesian Kosan Kitchen Set (Pipeline v5.1 — Lightweight Asset-First Three.js r186).
 *
 * Multi-Source Free CC0 Inventory (Zero Login):
 *   - Poly Haven API (1K HDRI + 1K PBR textures + 14 kitchen props, textures <=512px)
 *   - Kenney.nl Furniture Kit (fridge, ceiling lamp GLBs)
 *   - Quaternius Furniture Pack (closed wooden bedroom door, wooden stool GLBs)
 *   - Procedural episode-ready hero set pieces: recessed stainless steel sink basin + drain + gooseneck faucet,
 *     white grouted ceramic backsplash with glossy yellow cooking-oil splatter, hanging chrome metal wire dish rack
 *     with 2.4cm top shadow crevice, instant noodle bowl (yellow broth + curly noodles), Broco light switch,
 *     low wooden sandal rack + flat pair of green SandalIjo, clean Indonesian kosan ceramic floor tiles.
 *
 * Exposes `setLightMode(neonOn)` for deterministic midnight-blue (02:00) <-> overhead-lamp-ON transitions!
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { unifyMaterial, fitAndGroundProp } from '../material_unifier.js';
import {
  makeClayMaterial,
  createCeramicTileMaterials,
  createOilPatchMaterial,
  createNoodleBrothMaterial,
  createNoodleMaterial,
  createStainlessSteelMaterial,
  createBrocoSwitchTexture,
  createWoodDoorMaterial,
} from '../materials_clay.js';
import { buildSandalHijau } from '../characters.js';

const PROPS_BASE = '/03_pipeline/threejs_studio/assets/ep001_props';

async function loadPBRTextures(texLoader, folderName, repeatX = 1, repeatY = 1) {
  const base = `${PROPS_BASE}/textures/${folderName}`;
  const loadOpt = async (file, isSRGB) => {
    try {
      const t = await texLoader.loadAsync(`${base}/${file}`);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeatX, repeatY);
      t.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = 4;
      return t;
    } catch {
      return null;
    }
  };
  const [map, normalMap, roughnessMap] = await Promise.all([
    loadOpt('diff.jpg', true),
    loadOpt('nor.jpg', false),
    loadOpt('rough.jpg', false),
  ]);
  return { map, normalMap, roughnessMap };
}

function makeClock0200FaceTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#F4F1E8';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#2B2F36';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#181A20';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let h = 1; h <= 12; h++) {
    const a = (h / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#262930';
    ctx.lineWidth = h % 3 === 0 ? 4.5 : 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
    ctx.lineTo(128 + Math.cos(a) * 113, 128 + Math.sin(a) * 113);
    ctx.stroke();
    if (h % 3 === 0 || h === 2) {
      ctx.fillText(String(h), 128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82);
    }
  }

  // Exact 02:00 AM hands!
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#14161A';
  ctx.lineWidth = 9;
  const aHour = (2 / 12) * Math.PI * 2 - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + Math.cos(aHour) * 56, 128 + Math.sin(aHour) * 56);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 40);
  ctx.stroke();

  ctx.strokeStyle = '#C93B2B';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(128, 142);
  ctx.lineTo(156, 102);
  ctx.stroke();

  ctx.fillStyle = '#14161A';
  ctx.beginPath();
  ctx.arc(128, 128, 7.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactAOMaterial(opacity = 0.30) {
  const cv = document.createElement('canvas');
  cv.width = 16;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, `rgba(18, 14, 12, ${opacity})`);
  g.addColorStop(0.35, `rgba(18, 14, 12, ${opacity * 0.42})`);
  g.addColorStop(1.0, 'rgba(18, 14, 12, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
}

function buildBrocoSwitch() {
  const g = new THREE.Group();
  g.name = 'BrocoLightSwitch';
  const brocoTex = createBrocoSwitchTexture();
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.12, 0.016),
    new THREE.MeshStandardMaterial({ map: brocoTex, roughness: 0.52, metalness: 0.0 })
  );
  const rocker = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.056, 0.018),
    new THREE.MeshStandardMaterial({ color: '#F6F3EC', roughness: 0.50, metalness: 0.0 })
  );
  rocker.position.set(0, -0.004, 0.008);
  rocker.rotation.x = -0.18;
  const led = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.005, 0.005),
    new THREE.MeshStandardMaterial({ color: '#FF6B35', emissive: '#FF5522', emissiveIntensity: 2.2, roughness: 0.35 })
  );
  led.position.set(0, 0.022, 0.017);
  g.add(plate, rocker, led);
  return { group: g, rocker, led };
}

function buildProceduralSponge() {
  const g = new THREE.Group();
  g.name = 'KitchenSponge';
  const yellow = new THREE.Mesh(
    new THREE.BoxGeometry(0.105, 0.024, 0.068),
    new THREE.MeshStandardMaterial({ color: '#E3B93B', roughness: 0.74, metalness: 0.0 })
  );
  yellow.position.y = 0.012;
  const greenPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.106, 0.008, 0.069),
    new THREE.MeshStandardMaterial({ color: '#2F6F42', roughness: 0.75, metalness: 0.0 })
  );
  greenPad.position.y = 0.028;
  g.add(yellow, greenPad);
  return g;
}

function buildInstantNoodleBowl() {
  const g = new THREE.Group();
  g.name = 'InstantNoodleBowl';

  const bowlCeramicMat = makeClayMaterial('#F8F5EE', { roughness: 0.36, normalScale: 0.08 });
  const bowlRimMat = makeClayMaterial('#C9382E', { roughness: 0.38, normalScale: 0.06 });

  const pts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.056, 0.0),
    new THREE.Vector2(0.064, 0.010),
    new THREE.Vector2(0.095, 0.048),
    new THREE.Vector2(0.108, 0.088),
    new THREE.Vector2(0.103, 0.090),
    new THREE.Vector2(0.090, 0.052),
    new THREE.Vector2(0.058, 0.014),
    new THREE.Vector2(0.001, 0.012),
  ];
  const bowlMesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), bowlCeramicMat);
  bowlMesh.castShadow = true;
  bowlMesh.receiveShadow = true;
  g.add(bowlMesh);

  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.0038, 10, 28), bowlRimMat);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.087;
  g.add(rimRing);

  const brothMat = new THREE.MeshPhysicalMaterial({
    color: '#E6A312',
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.68,
  });
  // Thin leftover oily yellow broth puddle strictly at the BOTTOM of the bowl (far below the 0.088m rim!)
  const broth = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.006, 24), brothMat);
  broth.position.y = 0.019;
  g.add(broth);

  // Subtle oily sheen residue ring clinging low on the inner wall
  const sheenRing = new THREE.Mesh(
    new THREE.RingGeometry(0.062, 0.072, 24),
    new THREE.MeshPhysicalMaterial({
      color: '#E6A618',
      roughness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  sheenRing.rotation.x = -Math.PI / 2;
  sheenRing.position.y = 0.023;
  g.add(sheenRing);

  // ONLY 5 truly organic, asymmetric thin curly leftover noodle strands lying flat on the bowl floor (ZERO DNA pattern!)
  const noodleMat = createNoodleMaterial();
  const leftoverStrands = [
    [[-0.044, 0.024, -0.012], [-0.028, 0.025, -0.026], [-0.006, 0.024, -0.018], [0.016, 0.025, -0.030], [0.034, 0.026, -0.015]],
    [[-0.032, 0.024,  0.024], [-0.012, 0.026,  0.012], [ 0.004, 0.025,  0.028], [0.026, 0.024,  0.018], [0.042, 0.027,  0.030]],
    [[-0.018, 0.025, -0.038], [ 0.002, 0.024, -0.022], [-0.008, 0.026,  0.002], [0.012, 0.025,  0.010], [0.006, 0.024,  0.034]],
    [[-0.046, 0.027,  0.008], [-0.030, 0.025,  0.002], [-0.020, 0.026, -0.010], [-0.034, 0.025, -0.022]],
    [[ 0.022, 0.025, -0.004], [ 0.036, 0.027,  0.006], [ 0.028, 0.026,  0.022], [ 0.048, 0.031,  0.010]],
    // 1 tiny stray curly leftover fragment clinging low on the inner wall slope (still far below rim!)
    [[ 0.052, 0.036,  0.018], [ 0.060, 0.043,  0.004], [ 0.056, 0.046, -0.012]],
  ];
  for (const rawPts of leftoverStrands) {
    const curve = new THREE.CatmullRomCurve3(rawPts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const strand = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0021, 6, false), noodleMat);
    g.add(strand);
  }

  // USED-BOWL RESIDUE: thin glossy yellow-orange seasoning-oil film, tide marks, drips & fine
  // spice/chili/scallion specks clinging to the INNER ceramic wall (realistic "habis dimakan" look).
  const residueLining = buildBowlResidueLining();
  if (residueLining) g.add(residueLining);

  return g;
}

/**
 * Procedural CanvasTexture of used instant-noodle bowl inner-wall residue.
 * Canvas top (v=1) = upper inner wall, canvas bottom (v=0) = near bowl floor. Horizontally wraps.
 */
function createBowlResidueTexture() {
  if (typeof document === 'undefined') return null;
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  let seed = 90210;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  ctx.clearRect(0, 0, S, S);

  // 1. Soft amber oil film rising from floor (strongest at bottom, fades out up the wall)
  const film = ctx.createLinearGradient(0, S, 0, S * 0.35);
  film.addColorStop(0.0, 'rgba(222,144,24,0.64)');
  film.addColorStop(0.45, 'rgba(230,154,30,0.32)');
  film.addColorStop(1.0, 'rgba(236,170,40,0.0)');
  ctx.fillStyle = film;
  ctx.fillRect(0, 0, S, S);

  // 2. Wavy tide marks (broth level lines left as the soup was eaten) — wrap seamlessly
  const tides = [
    { v: 0.30, a: 0.66, w: 6.0, col: '214,128,22' },
    { v: 0.47, a: 0.50, w: 4.0, col: '222,140,26' },
    { v: 0.63, a: 0.34, w: 3.0, col: '228,150,30' },
  ];
  for (const td of tides) {
    const baseY = S * (1 - td.v);
    const ph1 = rnd() * Math.PI * 2, ph2 = rnd() * Math.PI * 2;
    ctx.strokeStyle = `rgba(${td.col},${td.a})`;
    ctx.lineWidth = td.w;
    ctx.beginPath();
    for (let x = 0; x <= S; x += 4) {
      const u = x / S;
      const y = baseY + Math.sin(u * Math.PI * 2 * 3 + ph1) * 6 + Math.sin(u * Math.PI * 2 * 7 + ph2) * 2.5;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // faint film band just below each tide line
    const band = ctx.createLinearGradient(0, baseY, 0, baseY + 26);
    band.addColorStop(0, `rgba(${td.col},${td.a * 0.45})`);
    band.addColorStop(1, `rgba(${td.col},0)`);
    ctx.fillStyle = band;
    ctx.fillRect(0, baseY, S, 26);
  }

  // 3. Oil drips running down from the tide marks
  for (let i = 0; i < 22; i++) {
    const x = rnd() * S;
    const y0 = S * (1 - (0.28 + rnd() * 0.36));
    const len = 18 + rnd() * 70;
    const w = 1.5 + rnd() * 3.0;
    const gr = ctx.createLinearGradient(0, y0, 0, y0 + len);
    gr.addColorStop(0, 'rgba(216,130,22,0.60)');
    gr.addColorStop(1, 'rgba(220,136,24,0.0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.ellipse(x, y0 + len / 2, w, len / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(206,120,20,0.42)';
    ctx.beginPath();
    ctx.arc(x, y0 + len * 0.92, w * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Seasoning-oil smears (spoon/noodle swipes) in orange-red chili oil tones
  for (let i = 0; i < 12; i++) {
    const x = rnd() * S;
    const y = S * (1 - (0.12 + rnd() * 0.45));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rnd() - 0.5) * 0.9);
    const rx = 14 + rnd() * 30, ry = 3 + rnd() * 7;
    const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    const red = rnd() < 0.4;
    sg.addColorStop(0, red ? 'rgba(200,78,22,0.42)' : 'rgba(224,142,26,0.46)');
    sg.addColorStop(1, 'rgba(224,142,26,0.0)');
    ctx.fillStyle = sg;
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. Fine spice specks: chili flakes, dried scallion, pepper/brown seasoning powder, fried shallot
  const speckCols = [
    ['139,30,16', 0.85], ['168,44,18', 0.80], ['88,52,18', 0.85],
    ['63,107,42', 0.85], ['48,36,22', 0.80], ['196,110,30', 0.75],
  ];
  for (let i = 0; i < 620; i++) {
    const v = Math.pow(rnd(), 1.7) * 0.72; // denser low on the wall
    const x = rnd() * S;
    const y = S * (1 - v);
    const [col, a] = speckCols[Math.floor(rnd() * speckCols.length)];
    ctx.fillStyle = `rgba(${col},${a})`;
    const r = 0.6 + rnd() * (rnd() < 0.08 ? 2.6 : 1.3);
    ctx.beginPath();
    if (rnd() < 0.3) ctx.ellipse(x, y, r * 1.8, r * 0.7, rnd() * Math.PI, 0, Math.PI * 2);
    else ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

function buildBowlResidueLining() {
  const tex = createBowlResidueTexture();
  if (!tex) return null;
  // Follow the inner ceramic wall profile, inset ~1.1 mm toward the axis (y: 0.018 -> 0.080)
  const innerR = (y) => (y <= 0.052 ? 0.058 + (y - 0.014) * (0.032 / 0.038) : 0.090 + (y - 0.052) * (0.013 / 0.038));
  const pts = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const y = 0.018 + (0.080 - 0.018) * (i / N);
    pts.push(new THREE.Vector2(innerR(y) - 0.0011, y + 0.0004));
  }
  const mat = new THREE.MeshPhysicalMaterial({
    map: tex,
    color: '#FFFFFF',
    roughness: 0.07,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const lining = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), mat);
  lining.name = 'BowlInnerResidue';
  lining.renderOrder = 2;
  lining.receiveShadow = true;
  return lining;
}

/**
 * 2-tier thigh/hip-height wooden sandal rack (0.64 m top shelf) so Mas Dimas can grab SandalIjo naturally!
 */
function buildLowSandalRack(woodMat) {
  const g = new THREE.Group();
  g.name = 'TwoTierSandalRack';
  const rackH = 0.66;
  const legGeo = new THREE.BoxGeometry(0.032, rackH, 0.032);
  for (const [lx, lz] of [[-0.25, -0.14], [0.25, -0.14], [-0.25, 0.14], [0.25, 0.14]]) {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(lx, rackH / 2, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    g.add(leg);
  }
  const railGeo = new THREE.BoxGeometry(0.52, 0.018, 0.048);
  // Lower tier (0.24m) & Upper tier (0.64m — hip/thigh height!)
  for (const shelfY of [0.24, 0.64]) {
    for (const rz of [-0.09, 0.0, 0.09]) {
      const slat = new THREE.Mesh(railGeo, woodMat);
      slat.position.set(0, shelfY, rz);
      slat.castShadow = true;
      slat.receiveShadow = true;
      g.add(slat);
    }
  }
  return g;
}

function addBox(parent, w, h, d, mat, x, y, z, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Reusable Indonesian Kosan Kitchen Set Builder (`buildKosanKitchenSet`).
 * Used by EP001 and all future Kosan Universe episodes!
 */
export async function buildKosanKitchenSet(scene, renderer) {
  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();
  const hdrLoader = new HDRLoader();
  const root = new THREE.Group();
  root.name = 'KosanKitchenSet';
  scene.add(root);

  // ---------------------------------------------------------------------------
  // 1. LIGHTWEIGHT CINEMATIC LIGHTING: 1 HDRI + 1 Key + 1 Rim + Soft Face Bounce
  // ---------------------------------------------------------------------------
  const pmrem = new THREE.PMREMGenerator(renderer);
  const hdrTex = await hdrLoader.loadAsync(`${PROPS_BASE}/hdri/small_empty_room_3_1k.hdr`);
  hdrTex.mapping = THREE.EquirectangularReflectionMapping;
  const envMapTex = pmrem.fromEquirectangular(hdrTex).texture;
  scene.environment = null;
  hdrTex.dispose();
  pmrem.dispose();

  const hemiFill = new THREE.HemisphereLight('#BFD2FF', '#6E5540', 0.36);
  hemiFill.name = 'AmbientHemiFill';
  root.add(hemiFill);

  scene.background = new THREE.Color('#0E1320');
  scene.fog = new THREE.Fog('#121726', 5.8, 12.0);

  // 1 Key Light: Warm kosan overhead ceiling lamp
  const keyLight = new THREE.SpotLight('#FFE3B5', 18.0, 11.5, Math.PI * 0.54, 0.62, 1.25);
  keyLight.name = 'KeyLight_KitchenLamp';
  keyLight.position.set(0.12, 2.48, -0.02);
  keyLight.target.position.set(0.24, 0.65, -0.42);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.25;
  keyLight.shadow.camera.far = 7.8;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.016;
  root.add(keyLight, keyLight.target);

  // 1 Rim Light: Cool midnight blue rim light (02:00 AM warm-vs-cool contrast!)
  const rimLight = new THREE.DirectionalLight('#6CA3FF', 1.12);
  rimLight.name = 'RimLight_MidnightMoon';
  rimLight.position.set(-1.95, 2.15, 2.10);
  rimLight.target.position.set(0.10, 0.90, -0.95);
  root.add(rimLight, rimLight.target);

  // Soft Warm Face Bounce Fill (gently uplifts shadow under overhead lamp so Mas Dimas's face is NEVER dark!)
  const faceBounce = new THREE.PointLight('#FFE8CC', 1.85, 4.4, 1.5);
  faceBounce.name = 'FaceBounceLight';
  faceBounce.position.set(0.25, 1.18, 0.95);
  root.add(faceBounce);

  // Deep midnight moonlight fill (active when overhead switch is OFF @ 0.00–1.59s!)
  const nightMoonFill = new THREE.DirectionalLight('#356CE8', 0.0);
  nightMoonFill.name = 'MidnightMoonKey';
  nightMoonFill.position.set(-1.4, 2.0, 1.8);
  root.add(nightMoonFill);

  // ---------------------------------------------------------------------------
  // 2. ROOM ARCHITECTURE — CLEAN KOSAN CERAMIC FLOOR + PLASTER WALLS
  // ---------------------------------------------------------------------------
  const [wallPBR, woodPBR] = await Promise.all([
    loadPBRTextures(texLoader, 'clay_plaster', 2.4, 1.7),
    loadPBRTextures(texLoader, 'brown_planks_04', 1.4, 1.2),
  ]);

  const ROOM_W = 3.50;
  const ROOM_D = 3.60;
  const ROOM_H = 2.65;
  const BACK_Z = -1.45;
  const LEFT_X = -ROOM_W / 2;   // -1.75
  const RIGHT_X = ROOM_W / 2;   // +1.75

  const floorTileMat = createCeramicTileMaterials({
    tileColor: '#DED9CE',
    tileAltColor: '#D4CFC3',
    groutColor: '#767E87',
    tilesX: 4,
    tilesY: 4,
    repeatX: 2.5,
    repeatY: 2.6,
    roughness: 0.56,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorTileMat);
  floor.name = 'KitchenFloor_KosanCeramic';
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, BACK_Z + ROOM_D / 2);
  floor.receiveShadow = true;
  root.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({
    color: '#DDD1BD',
    map: wallPBR.map,
    normalMap: wallPBR.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: wallPBR.roughnessMap,
    roughness: 0.74,
    metalness: 0.0,
  });

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), wallMat);
  backWall.position.set(0, ROOM_H / 2, BACK_Z);
  backWall.receiveShadow = true;
  root.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, ROOM_H), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(LEFT_X, ROOM_H / 2, BACK_Z + ROOM_D / 2);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, ROOM_H), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(RIGHT_X, ROOM_H / 2, BACK_Z + ROOM_D / 2);
  rightWall.receiveShadow = true;
  root.add(rightWall);

  const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), wallMat);
  frontWall.rotation.y = Math.PI;
  frontWall.position.set(0, ROOM_H / 2, BACK_Z + ROOM_D);
  frontWall.receiveShadow = true;
  root.add(frontWall);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_W, ROOM_D),
    new THREE.MeshStandardMaterial({ color: '#C6C0B4', roughness: 0.75, metalness: 0.0 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, ROOM_H, BACK_Z + ROOM_D / 2);
  root.add(ceiling);

  const baseboardMat = makeClayMaterial('#9C9486', { roughness: 0.65 });
  addBox(root, 0.02, 0.08, ROOM_D, baseboardMat, RIGHT_X - 0.01, 0.04, BACK_Z + ROOM_D / 2, false);

  // ---------------------------------------------------------------------------
  // 3. WHITE GROUTED CERAMIC WALL + GLOSSY YELLOW OIL SPLATTER + HANGING METAL DISH RACK
  // ---------------------------------------------------------------------------
  const aoSoftMat = createContactAOMaterial(0.32);
  const wallTileMat = createCeramicTileMaterials({
    tileColor: '#F2F1EB',
    tileAltColor: '#E6E7E0',
    groutColor: '#66707D',
    tilesX: 4,
    tilesY: 4,
    repeatX: 4.2,
    repeatY: 2.2,
    roughness: 0.44,
  });

  const backsplash = new THREE.Mesh(new THREE.PlaneGeometry(2.18, 1.14), wallTileMat);
  backsplash.name = 'WhiteGroutedCeramicWall';
  backsplash.position.set(-0.02, 1.42, BACK_Z + 0.006);
  backsplash.receiveShadow = true;
  root.add(backsplash);

  const counterAO = new THREE.Mesh(new THREE.PlaneGeometry(2.18, 0.11), aoSoftMat);
  counterAO.position.set(-0.02, 0.905, BACK_Z + 0.009);
  counterAO.rotation.z = Math.PI;
  root.add(counterAO);

  const SINK_X = 0.16;
  const SINK_Z = -1.11;
  const oilPatchMat = createOilPatchMaterial();
  const oilPatch = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.46), oilPatchMat);
  oilPatch.name = 'WallGlossyOilSplatter';
  oilPatch.castShadow = false;
  oilPatch.receiveShadow = false;
  oilPatch.position.set(SINK_X, 1.54, BACK_Z + 0.010);
  root.add(oilPatch);

  // Ultra-flat slick glossy semi-transparent amber cooking-oil sheen streaks (NOT thick cream pancakes!)
  const oilDropMat = new THREE.MeshPhysicalMaterial({
    color: '#E8A310',
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 1.0,
    ior: 1.47,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  let seed = 4211;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 22; i++) {
    const r = 0.007 + nextRand() * 0.013;
    const dm = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), oilDropMat);
    // Razor-flat against ceramic tile (`scale.z = 0.04`), elongated slightly vertically like running oil streaks!
    dm.scale.set(0.85 + nextRand() * 0.45, 1.35 + nextRand() * 0.85, 0.04);
    dm.castShadow = false;
    dm.receiveShadow = false;
    dm.position.set(
      SINK_X + (nextRand() - 0.5) * 0.34,
      1.53 + (nextRand() - 0.5) * 0.30,
      BACK_Z + 0.0108
    );
    root.add(dm);
  }

  // Hanging Metal Wire Dish Rack (`Y = 1.92 .. 2.26`) + slim 2.4cm top shadow crevice
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#CFD7E0', roughness: 0.32, metalness: 0.62 });
  const dishRack = new THREE.Group();
  dishRack.name = 'HangingMetalDishRack';
  dishRack.position.set(SINK_X - 0.04, 1.94, BACK_Z + 0.16);
  root.add(dishRack);

  const darkCreviceMat = new THREE.MeshStandardMaterial({ color: '#111419', roughness: 0.92 });
  addBox(root, 0.94, 0.024, 0.055, darkCreviceMat, SINK_X - 0.04, 1.924, BACK_Z + 0.028, false);
  const rackShadowAO = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.12), aoSoftMat);
  rackShadowAO.position.set(SINK_X - 0.04, 1.855, BACK_Z + 0.010);
  root.add(rackShadowAO);

  const rackW = 0.92;
  const rackH = 0.32;
  const rackD = 0.27;
  const barR = 0.007;
  for (let i = 0; i <= 12; i++) {
    const bx = -rackW / 2 + (i / 12) * rackW;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(barR * 0.72, barR * 0.72, rackD, 8), chromeMat);
    b.rotation.x = Math.PI / 2;
    b.position.set(bx, 0, 0);
    dishRack.add(b);
  }
  for (const rz of [-rackD / 2, rackD / 2]) {
    for (const ry of [0, 0.14, rackH]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(barR, barR, rackW, 10), chromeMat);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0, ry, rz);
      dishRack.add(rail);
    }
  }
  for (const rx of [-rackW / 2, rackW / 2]) {
    for (const rz of [-rackD / 2, rackD / 2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(barR, barR, rackH, 10), chromeMat);
      post.position.set(rx, rackH / 2, rz);
      dishRack.add(post);
    }
  }

  const dishColors = ['#2E9BB0', '#F0B224', '#E05B45', '#F0ECE0', '#38A85A'];
  for (let i = 0; i < dishColors.length; i++) {
    const pm = makeClayMaterial(dishColors[i], { roughness: 0.56 });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.018, 20), pm);
    plate.rotation.z = Math.PI / 2;
    plate.position.set(-0.34 + i * 0.095, 0.112, 0.0);
    plate.castShadow = true;
    dishRack.add(plate);
  }
  const mugMat1 = makeClayMaterial('#EBE6DA', { roughness: 0.56 });
  const mugMat2 = makeClayMaterial('#4B728A', { roughness: 0.58 });
  for (const [mx, mm] of [[0.22, mugMat1], [0.34, mugMat2]]) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.092, 16), mm);
    mug.position.set(mx, 0.048, 0.02);
    mug.castShadow = true;
    dishRack.add(mug);
  }

  // ---------------------------------------------------------------------------
  // 4. CERAMIC COUNTERTOP + REAL RECESSED STAINLESS STEEL SINK BASIN + NOODLE BOWL
  // ---------------------------------------------------------------------------
  const COUNTER_Y = 0.85;
  const cabinetMat = makeClayMaterial('#B89A76', { roughness: 0.68, normalScale: 0.16 });
  const cabinetDoorMat = makeClayMaterial('#A0805B', { roughness: 0.70, normalScale: 0.14 });
  const handleMat = new THREE.MeshStandardMaterial({ color: '#E2E0D8', roughness: 0.45, metalness: 0.3 });
  const counterTileMat = createCeramicTileMaterials({
    tileColor: '#ECECE5',
    tileAltColor: '#DFE2DC',
    groutColor: '#727A85',
    tilesX: 4,
    tilesY: 4,
    repeatX: 3.4,
    repeatY: 1.4,
    roughness: 0.52,
  });

  addBox(root, 0.40, 0.80, 0.61, cabinetMat, -0.34, 0.40, -1.145);
  addBox(root, 0.60, 0.70, 0.61, cabinetMat, SINK_X, 0.35, -1.145);
  addBox(root, 0.60, 0.13, 0.04, cabinetMat, SINK_X, 0.755, -0.86);
  addBox(root, 0.48, 0.80, 0.61, cabinetMat, 0.70, 0.40, -1.145);

  for (const dx of [-0.34, 0.02, 0.30, 0.70]) {
    const dw = dx === 0.02 || dx === 0.30 ? 0.26 : 0.36;
    const dh = dx === 0.02 || dx === 0.30 ? 0.56 : 0.66;
    addBox(root, dw, dh, 0.02, cabinetDoorMat, dx, 0.38, -0.835, false);
    addBox(root, 0.08, 0.016, 0.024, handleMat, dx, 0.56, -0.822, false);
  }

  addBox(root, 0.40, 0.05, 0.64, counterTileMat, -0.34, 0.825, -1.13);
  addBox(root, 0.48, 0.05, 0.64, counterTileMat, 0.70, 0.825, -1.13);
  addBox(root, 0.60, 0.05, 0.11, counterTileMat, SINK_X, 0.825, -1.395);
  addBox(root, 0.60, 0.05, 0.07, counterTileMat, SINK_X, 0.825, -0.845);

  const stainlessMat = createStainlessSteelMaterial();
  const sinkGroup = new THREE.Group();
  sinkGroup.name = 'StainlessSteelSinkBasin';
  root.add(sinkGroup);
  addBox(sinkGroup, 0.60, 0.015, 0.46, stainlessMat, SINK_X, 0.725, SINK_Z, false);
  addBox(sinkGroup, 0.015, 0.132, 0.46, stainlessMat, SINK_X - 0.30, 0.790, SINK_Z, false);
  addBox(sinkGroup, 0.015, 0.132, 0.46, stainlessMat, SINK_X + 0.30, 0.790, SINK_Z, false);
  addBox(sinkGroup, 0.60, 0.132, 0.015, stainlessMat, SINK_X, 0.790, SINK_Z - 0.23, false);
  addBox(sinkGroup, 0.60, 0.132, 0.015, stainlessMat, SINK_X, 0.790, SINK_Z + 0.23, false);
  addBox(sinkGroup, 0.64, 0.008, 0.028, stainlessMat, SINK_X, 0.854, SINK_Z + 0.242, false);
  addBox(sinkGroup, 0.64, 0.008, 0.028, stainlessMat, SINK_X, 0.854, SINK_Z - 0.242, false);
  addBox(sinkGroup, 0.028, 0.008, 0.51, stainlessMat, SINK_X - 0.312, 0.854, SINK_Z, false);
  addBox(sinkGroup, 0.028, 0.008, 0.51, stainlessMat, SINK_X + 0.312, 0.854, SINK_Z, false);

  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.006, 20), chromeMat);
  drain.position.set(SINK_X + 0.17, 0.734, SINK_Z - 0.02);
  sinkGroup.add(drain);

  const faucetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(SINK_X + 0.22, 0.85, -1.39),
    new THREE.Vector3(SINK_X + 0.22, 1.08, -1.38),
    new THREE.Vector3(SINK_X + 0.22, 1.12, -1.27),
    new THREE.Vector3(SINK_X + 0.22, 1.05, -1.21),
  ]);
  const faucetMesh = new THREE.Mesh(new THREE.TubeGeometry(faucetCurve, 20, 0.014, 12, false), chromeMat);
  faucetMesh.castShadow = true;
  sinkGroup.add(faucetMesh);

  const noodleBowl = buildInstantNoodleBowl();
  noodleBowl.scale.setScalar(1.12);
  const BOWL_POS = new THREE.Vector3(SINK_X - 0.02, 0.733, SINK_Z + 0.02);
  noodleBowl.position.copy(BOWL_POS);
  root.add(noodleBowl);

  // ---------------------------------------------------------------------------
  // 5. MULTI-SOURCE CC0 PROPS (Poly Haven + Kenney.nl + Quaternius)
  // ---------------------------------------------------------------------------
  const loadedProps = [];
  async function loadCC0(relPath, {
    name,
    source,
    targetHeight = null,
    targetMaxDim = null,
    targetY = 0.0,
    pos = [0, 0, 0],
    rotY = 0,
    scaleMul = [1, 1, 1],
    tintColor = null,
    tintStrength = 0.0,
  }) {
    const gltf = await gltfLoader.loadAsync(`${PROPS_BASE}/${relPath}`);
    const obj = gltf.scene;
    obj.name = name;
    const st = unifyMaterial(obj, {
      minRoughness: 0.56,
      maxRoughness: 0.74,
      maxMetalness: 0.28,
      envMapIntensity: 0.26,
      tintColor,
      tintStrength,
    });
    const { wrapper } = fitAndGroundProp(obj, { targetHeight, targetMaxDim, targetY, rotY });
    if (scaleMul[0] !== 1 || scaleMul[1] !== 1 || scaleMul[2] !== 1) {
      wrapper.scale.set(scaleMul[0], scaleMul[1], scaleMul[2]);
      wrapper.updateMatrixWorld(true);
      const bAfter = new THREE.Box3().setFromObject(wrapper);
      wrapper.position.y += (targetY - bAfter.min.y);
    }
    wrapper.position.x = pos[0];
    wrapper.position.z = pos[2];
    wrapper.updateMatrixWorld(true);
    const finalBox = new THREE.Box3().setFromObject(wrapper);
    root.add(wrapper);
    loadedProps.push({
      name,
      source,
      tris: st.triCount,
      minY: Number(finalBox.min.y.toFixed(3)),
      maxY: Number(finalBox.max.y.toFixed(3)),
    });
    return { wrapper, box: finalBox };
  }

  const [fridge, stove, ceilLamp, woodDoor, wallClock] = await Promise.all([
    loadCC0('models/kenney/kitchenFridge.glb', {
      name: 'Kenney_Fridge',
      source: 'Kenney.nl CC0',
      targetHeight: 1.72,
      targetY: 0.0,
      pos: [-1.42, 0, -1.16],
      rotY: Math.PI,
      tintColor: '#CFD8E0',
      tintStrength: 0.20,
    }),
    loadCC0('models/electric_stove/electric_stove_1k.gltf', {
      name: 'PH_ElectricStove',
      source: 'Poly Haven CC0',
      targetHeight: 0.85,
      targetY: 0.0,
      pos: [-0.82, 0, -1.12],
      rotY: 0.0,
    }),
    loadCC0('models/kenney/lampSquareCeiling.glb', {
      name: 'Kenney_CeilingLamp',
      source: 'Kenney.nl CC0',
      targetHeight: 0.22,
      targetY: ROOM_H - 0.22,
      pos: [0.08, 0, -0.08],
    }),
    loadCC0('models/quaternius/Door1.glb', {
      name: 'Quaternius_WoodenDoor',
      source: 'Quaternius CC0',
      targetHeight: 2.06,
      targetY: 0.0,
      pos: [RIGHT_X - 0.07, 0, 0.24],
      rotY: Math.PI / 2,
    }),
    loadCC0('models/wall_clock/wall_clock_1k.gltf', {
      name: 'PH_WallClock_0200',
      source: 'Poly Haven CC0',
      targetMaxDim: 0.34,
      targetY: 1.82,
      pos: [1.34, 0, BACK_Z + 0.035],
    }),
  ]);

  const doorWoodMat = createWoodDoorMaterial();
  const doorFrameMat = makeClayMaterial('#6B4425', { roughness: 0.65 });
  const brassKnobMat = new THREE.MeshStandardMaterial({ color: '#E0BA62', roughness: 0.32, metalness: 0.65 });
  woodDoor.wrapper.traverse((o) => {
    if (!o.isMesh) return;
    const n = (o.name || '').toLowerCase();
    if (n.includes('handle')) o.material = brassKnobMat;
    else if (n.includes('frame')) o.material = doorFrameMat;
    else o.material = doorWoodMat;
  });

  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#FFF6DE',
    emissive: '#FFDA8C',
    emissiveIntensity: 3.5,
    roughness: 0.28,
  });
  const bulbPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.18), bulbMat);
  bulbPlate.position.set(0.08, ROOM_H - 0.20, -0.08);
  root.add(bulbPlate);

  const clockDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.134, 28),
    new THREE.MeshStandardMaterial({ map: makeClock0200FaceTexture(), roughness: 0.42, metalness: 0.0 })
  );
  wallClock.wrapper.rotation.y = -Math.PI / 2;
  wallClock.wrapper.position.set(RIGHT_X - 0.04, 0, -0.44);
  wallClock.wrapper.updateMatrixWorld(true);
  const cbRight = new THREE.Box3().setFromObject(wallClock.wrapper);
  clockDial.rotation.y = -Math.PI / 2;
  clockDial.position.set(cbRight.min.x - 0.005, (cbRight.min.y + cbRight.max.y) / 2, (cbRight.min.z + cbRight.max.z) / 2);
  root.add(clockDial);

  const broco = buildBrocoSwitch();
  broco.group.rotation.y = -Math.PI / 2;
  broco.group.position.set(RIGHT_X - 0.008, 1.24, -0.44);
  root.add(broco.group);

  const woodMat = new THREE.MeshStandardMaterial({
    color: '#A97D52',
    map: woodPBR.map,
    normalMap: woodPBR.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.68,
    metalness: 0.0,
  });
  // 2-tier waist/thigh-height sandal rack right next to the closed bedroom door!
  const sandalRack = buildLowSandalRack(woodMat);
  sandalRack.rotation.y = -Math.PI / 2;
  sandalRack.position.set(RIGHT_X - 0.22, 0.0, 0.90);
  root.add(sandalRack);

  // Pair of green SandalIjo sitting neatly on TOP TIER (`y = 0.65m`) so Mas Dimas snatches them naturally!
  const SANDAL_TOP_Y = 0.65;
  const floorSandals = [];
  for (const [sx, sz, sRot] of [[RIGHT_X - 0.22, 0.78, -1.52], [RIGHT_X - 0.22, 1.00, -1.62]]) {
    const sf = buildSandalHijau();
    unifyMaterial(sf, { minRoughness: 0.58, maxRoughness: 0.72, maxMetalness: 0.05 });
    sf.rotation.x = -Math.PI / 2;
    const { wrapper: sfWrap } = fitAndGroundProp(sf, { targetMaxDim: 0.25, targetY: SANDAL_TOP_Y, rotY: sRot });
    sfWrap.position.x = sx;
    sfWrap.position.z = sz;
    root.add(sfWrap);
    floorSandals.push(sfWrap);
  }

  const STOVE_TOP_Y = stove.box.max.y;
  const [, , , , cuttingBoard] = await Promise.all([
    loadCC0('models/brass_pan_01/brass_pan_01_1k.gltf', {
      name: 'PH_BrassPan',
      source: 'Poly Haven CC0',
      targetMaxDim: 0.33,
      targetY: STOVE_TOP_Y,
      pos: [-0.92, 0, -1.10],
      rotY: 0.72,
    }),
    loadCC0('models/pot_enamel_01/pot_enamel_01_1k.gltf', {
      name: 'PH_EnamelPot',
      source: 'Poly Haven CC0',
      targetMaxDim: 0.23,
      targetY: STOVE_TOP_Y,
      pos: [-0.69, 0, -1.24],
      rotY: -0.35,
    }),
    loadCC0('models/vintage_electric_kettle/vintage_electric_kettle_1k.gltf', {
      name: 'PH_ElectricKettle',
      source: 'Poly Haven CC0',
      targetHeight: 0.24,
      targetY: COUNTER_Y,
      pos: [-0.46, 0, -1.30],
      rotY: 0.48,
    }),
    loadCC0('models/small_oil_can_01/small_oil_can_01_1k.gltf', {
      name: 'PH_OilBottle',
      source: 'Poly Haven CC0',
      targetHeight: 0.21,
      targetY: COUNTER_Y,
      pos: [-0.46, 0, -1.04],
      rotY: -0.25,
    }),
    loadCC0('models/wooden_cutting_board/wooden_cutting_board_1k.gltf', {
      name: 'PH_CuttingBoard',
      source: 'Poly Haven CC0',
      targetMaxDim: 0.26,
      targetY: COUNTER_Y,
      pos: [-0.34, 0, -0.98],
      rotY: 0.14,
    }),
    loadCC0('models/all_purpose_cleaner/all_purpose_cleaner_1k.gltf', {
      name: 'PH_DishSoapBottle',
      source: 'Poly Haven CC0',
      targetHeight: 0.23,
      targetY: COUNTER_Y,
      pos: [0.64, 0, -1.28],
      rotY: -0.45,
    }),
    loadCC0('models/bleach_bottle/bleach_bottle_1k.gltf', {
      name: 'PH_BleachBottle',
      source: 'Poly Haven CC0',
      targetHeight: 0.25,
      targetY: COUNTER_Y,
      pos: [0.80, 0, -1.30],
      rotY: 0.30,
    }),
    loadCC0('models/carved_wooden_plate/carved_wooden_plate_1k.gltf', {
      name: 'PH_DishRackPlate',
      source: 'Poly Haven CC0',
      targetMaxDim: 0.21,
      targetY: 1.948,
      pos: [SINK_X + 0.08, 0, BACK_Z + 0.16],
    }),
    loadCC0('models/plastic_bottle_gallon/plastic_bottle_gallon_1k.gltf', {
      name: 'PH_WaterGallon',
      source: 'Poly Haven CC0',
      targetHeight: 0.48,
      targetY: 0.0,
      pos: [-1.40, 0, -0.34],
      rotY: 0.35,
    }),
    loadCC0('models/cardboard_box_01/cardboard_box_01_1k.gltf', {
      name: 'PH_CardboardBox',
      source: 'Poly Haven CC0',
      targetHeight: 0.34,
      targetY: 0.0,
      pos: [-1.36, 0, 0.34],
      rotY: 0.28,
    }),
    loadCC0('models/metal_trash_can/metal_trash_can_1k.gltf', {
      name: 'PH_TrashCan',
      source: 'Poly Haven CC0',
      targetHeight: 0.46,
      targetY: 0.0,
      pos: [1.12, 0, -1.16],
      rotY: -0.4,
    }),
    // Relocated chairs against right/back wall beside door (safe clearance from sandal rack, visible in #01-#08 & #19!)
    loadCC0('models/plastic_monobloc_chair_01/plastic_monobloc_chair_01_1k.gltf', {
      name: 'PH_MonoblocChair',
      source: 'Poly Haven CC0',
      targetHeight: 0.80,
      targetY: 0.0,
      pos: [0.92, 0, 1.56],
      rotY: 3.02,
      tintColor: '#A97B52',
      tintStrength: 0.52,
    }),
    loadCC0('models/quaternius/Stool.glb', {
      name: 'Quaternius_Stool',
      source: 'Quaternius CC0',
      targetHeight: 0.48,
      targetY: 0.0,
      pos: [1.46, 0, -0.78],
      rotY: -0.42,
    }),
  ]);

  await loadCC0('models/wooden_spoon/wooden_spoon_1k.gltf', {
    name: 'PH_WoodenSpoon',
    source: 'Poly Haven CC0',
    targetMaxDim: 0.25,
    targetY: cuttingBoard.box.max.y,
    pos: [-0.34, 0, -0.98],
    rotY: 0.45,
  });

  const sponge = buildProceduralSponge();
  sponge.position.set(0.64, COUNTER_Y, -1.02);
  sponge.rotation.y = 0.28;
  root.add(sponge);

  // Apply selective PMREM envMap ONLY to metallic/glossy/wet surfaces + skip shadow pass on tiny clutter
  const envMats = [];
  const skipShadowNames = new Set([
    'PH_CardboardBox', 'PH_WaterGallon', 'PH_TrashCan', 'PH_ElectricStove',
    'PH_ElectricKettle', 'PH_EnamelPot', 'PH_BrassPan', 'PH_OilBottle',
    'PH_DishSoapBottle', 'PH_BleachBottle', 'PH_CuttingBoard', 'PH_WoodenSpoon',
  ]);
  root.traverse((o) => {
    if (!o.isMesh) return;
    let p = o;
    while (p && p !== root) {
      if (skipShadowNames.has(p.name)) { o.castShadow = false; break; }
      p = p.parent;
    }
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of mats) {
      if ((m.metalness || 0) > 0.25 || (m.clearcoat || 0) > 0.45) {
        m.envMap = envMapTex;
        m.envMapIntensity = 0.22;
        m.needsUpdate = true;
        envMats.push(m);
      }
    }
  });

  /**
   * Deterministic lighting switch (`on` in `[0..1]`):
   *   0.0 = 02:00 AM deep midnight blue (overhead lamp OFF, moonlight rim + Broco indicator LED)
   *   1.0 = Warm overhead kosan lamp ON + crisp soft shadows + face bounce fill
   */
  const _colNight = new THREE.Color('#091632');
  const _colDay = new THREE.Color('#141A26');
  const _rimNight = new THREE.Color('#4A86FF');
  const _rimOn = new THREE.Color('#6CA3FF');
  function setLightState(on = 1.0) {
    const k = Math.max(0, Math.min(1, on));
    keyLight.visible = k > 0.002;
    keyLight.intensity = 18.0 * k;
    faceBounce.intensity = 1.95 * k + 0.35 * (1 - k);
    faceBounce.color.set(k > 0.3 ? '#FFE8CC' : '#3C6BD4');
    rimLight.intensity = 1.12 * k + 1.45 * (1 - k);
    rimLight.color.lerpColors(_rimNight, _rimOn, k);
    nightMoonFill.visible = (1 - k) > 0.002;
    nightMoonFill.intensity = 1.10 * (1 - k);
    hemiFill.intensity = 0.16 + 0.24 * k;
    const ei = 0.08 + 0.16 * k;
    for (const m of envMats) m.envMapIntensity = ei;
    scene.background.lerpColors(_colNight, _colDay, k);
    if (scene.fog) scene.fog.color.copy(scene.background);
    bulbMat.emissiveIntensity = 3.5 * k;
    broco.rocker.rotation.x = k > 0.5 ? 0.18 : -0.18;
  }

  setLightState(1.0);

  return {
    root,
    keyLight,
    rimLight,
    faceBounce,
    nightMoonFill,
    setLightState,
    counterY: COUNTER_Y,
    backWallZ: BACK_Z,
    rightWallX: RIGHT_X,
    sinkCenter: new THREE.Vector3(SINK_X, 0.733, SINK_Z),
    bowlPos: BOWL_POS,
    noodleBowl,
    oilPatchPos: new THREE.Vector3(SINK_X, 1.54, BACK_Z + 0.011),
    dishRackCreviceY: 1.924,
    brocoSwitchPos: new THREE.Vector3(RIGHT_X - 0.02, 1.24, -0.44),
    clockPos: new THREE.Vector3(RIGHT_X - 0.04, 1.98, -0.44),
    sandalRackPos: new THREE.Vector3(RIGHT_X - 0.24, 0.0, 0.86),
    floorSandals,
    woodDoor,
    loadedProps,
  };
}
