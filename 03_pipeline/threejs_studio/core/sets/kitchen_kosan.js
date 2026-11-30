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

  const brothMat = createNoodleBrothMaterial();
  const broth = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.014, 24), brothMat);
  broth.position.y = 0.046;
  g.add(broth);

  const noodleMat = createNoodleMaterial();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rad = 0.020 + (i % 4) * 0.014;
    const curvePts = [];
    for (let s = 0; s <= 10; s++) {
      const f = s / 10;
      const ang = a + f * 1.45;
      const r = rad + Math.sin(f * Math.PI * 3.5 + i) * 0.010;
      const y = 0.052 + Math.sin(f * Math.PI * 2.5 + i * 0.7) * 0.005;
      curvePts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
    }
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const strand = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.0028, 6, false), noodleMat);
    g.add(strand);
  }

  return g;
}

function buildLowSandalRack(woodMat) {
  const g = new THREE.Group();
  g.name = 'LowSandalRack';
  const legGeo = new THREE.BoxGeometry(0.028, 0.24, 0.028);
  for (const [lx, lz] of [[-0.24, -0.13], [0.24, -0.13], [-0.24, 0.13], [0.24, 0.13]]) {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(lx, 0.12, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    g.add(leg);
  }
  const railGeo = new THREE.BoxGeometry(0.50, 0.016, 0.042);
  for (const rz of [-0.08, 0.0, 0.08]) {
    const slatTop = new THREE.Mesh(railGeo, woodMat);
    slatTop.position.set(0, 0.22, rz);
    slatTop.castShadow = true;
    slatTop.receiveShadow = true;
    g.add(slatTop);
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
  scene.environment = pmrem.fromEquirectangular(hdrTex).texture;
  scene.environmentIntensity = 0.22;
  hdrTex.dispose();
  pmrem.dispose();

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
  oilPatch.position.set(SINK_X, 1.54, BACK_Z + 0.011);
  root.add(oilPatch);

  const oilDropMat = new THREE.MeshPhysicalMaterial({
    color: '#F2A912',
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.92,
  });
  let seed = 4211;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 24; i++) {
    const r = 0.008 + nextRand() * 0.015;
    const dm = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), oilDropMat);
    dm.scale.set(1.0, 1.5, 0.35);
    dm.position.set(
      SINK_X + (nextRand() - 0.5) * 0.34,
      1.53 + (nextRand() - 0.5) * 0.30,
      BACK_Z + 0.012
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
    new THREE.Vector3(SINK_X - 0.08, 0.85, -1.39),
    new THREE.Vector3(SINK_X - 0.08, 1.08, -1.38),
    new THREE.Vector3(SINK_X - 0.08, 1.12, -1.27),
    new THREE.Vector3(SINK_X - 0.08, 1.05, -1.21),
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
  const sandalRack = buildLowSandalRack(woodMat);
  sandalRack.rotation.y = -Math.PI / 2;
  sandalRack.position.set(RIGHT_X - 0.24, 0.0, 0.86);
  root.add(sandalRack);

  const floorSandals = [];
  for (const [sx, sz, sRot] of [[RIGHT_X - 0.56, 0.68, -1.42], [RIGHT_X - 0.56, 0.86, -1.66]]) {
    const sf = buildSandalHijau();
    unifyMaterial(sf, { minRoughness: 0.58, maxRoughness: 0.72, maxMetalness: 0.05 });
    sf.rotation.x = -Math.PI / 2;
    const { wrapper: sfWrap } = fitAndGroundProp(sf, { targetMaxDim: 0.25, targetY: 0.0, rotY: sRot });
    sfWrap.position.set(sx, 0.0, sz);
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
      pos: [-0.42, 0, -1.28],
      rotY: 0.48,
    }),
    loadCC0('models/small_oil_can_01/small_oil_can_01_1k.gltf', {
      name: 'PH_OilBottle',
      source: 'Poly Haven CC0',
      targetHeight: 0.21,
      targetY: COUNTER_Y,
      pos: [-0.24, 0, -1.32],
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
      pos: [1.34, 0, -1.08],
      rotY: -0.4,
    }),
    loadCC0('models/plastic_monobloc_chair_01/plastic_monobloc_chair_01_1k.gltf', {
      name: 'PH_MonoblocChair',
      source: 'Poly Haven CC0',
      targetHeight: 0.80,
      targetY: 0.0,
      pos: [-1.30, 0, 1.15],
      rotY: 2.35,
    }),
    loadCC0('models/quaternius/Stool.glb', {
      name: 'Quaternius_Stool',
      source: 'Quaternius CC0',
      targetHeight: 0.46,
      targetY: 0.0,
      pos: [-1.25, 0, 1.75],
      rotY: 0.42,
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
    keyLight.intensity = 18.0 * k;
    faceBounce.intensity = 1.95 * k + 0.35 * (1 - k);
    faceBounce.color.set(k > 0.3 ? '#FFE8CC' : '#3C6BD4');
    rimLight.intensity = 1.12 * k + 1.45 * (1 - k);
    rimLight.color.lerpColors(_rimNight, _rimOn, k);
    nightMoonFill.intensity = 1.10 * (1 - k);
    scene.environmentIntensity = 0.08 + 0.14 * k;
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
