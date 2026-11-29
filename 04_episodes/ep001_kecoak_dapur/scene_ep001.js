/**
 * 04_episodes/ep001_kecoak_dapur/scene_ep001.js
 * EP001 — "Tragedi Wastafel Jam 2 Pagi" (Pipeline v5.0 — Anti-Slop Edition)
 *
 * Synced 100% to verified Senandika VO manifest (vo_timing_manifest.json, 41.28s):
 *   Shot 01 (0.00–6.83s)   : True FPV inside noodle bowl; deep midnight 02:00 blue -> switch click @1.60s -> crisp neon ON -> Mas Dimas shock
 *   Shot 02 (6.83–14.54s)  : Macro cutaway behind rebuilt KecoakClay cerci; sets glass -> snatches green-top SandalIjo -> angry raise -> curved cyan wind ribbons sweep from sandal to cerci
 *   Shot 03 (14.54–20.82s) : True FPV; SandalIjo slams noodle bowl (broth/noodle splash) -> leap & 90° vertical ceramic sprint + speed streaks
 *   Shot 04 (20.82–26.96s) : True FPV; slim natural dish-rack shadow gap at top edge -> glossy yellow oil splatter dominates center -> legs flail & slide -> whip-tilt down to rising sandal
 *   Shot 05 (26.96–35.40s) : True FPV; cornered -> veined amber wings unfurl -> takeoff & chaotic Dutch-tilt zig-zag flight
 *   Shot 06 (35.40–41.28s) : True FPV; bird's-eye nosedive toward barefoot Mas Dimas screaming in pure TERROR -> green sandal slips & falls clearly from raised 5-finger hand -> ECU terror in Golden Hero Zone -> hard cut to black @41.28s
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import {
  clamp,
  lerp,
  invLerp,
  smoothstep,
  easeInOutCubic,
  easeOutCubic,
  easeInCubic,
  easeOutBack,
  mulberry32,
  applyCameraPreset,
  applyMicroShake,
  applyWhipPan,
  applyDutchTilt,
  worldToScreen,
} from '/03_pipeline/threejs_studio/core/camera_presets.js';

import {
  makeClayMaterial,
  createPlasterWallMaterial,
  createCeramicTileMaterials,
  createOilPatchMaterial,
  createNoodleBrothMaterial,
  createNoodleMaterial,
  createWallClockTexture,
  createWoodDoorMaterial,
  createStainlessSteelMaterial,
  createBrocoSwitchTexture,
  createWindRibbonTexture,
} from '/03_pipeline/threejs_studio/core/materials_clay.js';

import {
  buildMasDimas,
  setMasDimasExpression,
  setMasDimasPose,
  buildSandalHijau,
  buildGelasKosong,
  buildKecoakClay,
  updateKecoakClay,
  buildCockroachPovRig,
  updateCockroachPovRig,
} from '/03_pipeline/threejs_studio/core/characters.js';

/* ======================== EPISODE METADATA & STORYBOARD KEYFRAMES ======================== */

window.EPISODE_META = {
  id: 'ep001',
  title: 'Tragedi Wastafel Jam 2 Pagi',
  duration: 41.28,
  fps: 30,
  styleFrameTime: 11.20, // Hero Shot 02: bright neon, rebuilt Mas Dimas angry raising SandalIjo + rebuilt KecoakClay
  storyboardKeyframes: [
    // Sheet 1 (Panels 1–9)
    { t: 0.90,  shot: 'S01', label: '02:00 Deep Blue + Hand to Switch' },
    { t: 1.68,  shot: 'S01', label: 'Switch Click -> Neon ON + Stiff Ant.' },
    { t: 4.60,  shot: 'S01', label: 'Mas Dimas Turns Shock + JADI APA' },
    { t: 7.75,  shot: 'S02', label: 'Macro Cerci + Sets Glass on Counter' },
    { t: 9.25,  shot: 'S02', label: 'Snatches SandalIjo near Door' },
    { t: 11.20, shot: 'S02', label: 'Raises SandalIjo High (ANGRY)' },
    { t: 13.45, shot: 'S02', label: 'Curved Cyan Wind Sweeps Cerci' },
    { t: 14.95, shot: 'S03', label: 'SandalIjo Slams Noodle Bowl + Splash' },
    { t: 16.35, shot: 'S03', label: 'Start 90° Vertical Ceramic Sprint' },
    // Sheet 2 (Panels 10–18)
    { t: 19.20, shot: 'S03', label: 'Mid 90° Sprint (300km/h) + Streaks' },
    { t: 21.55, shot: 'S04', label: 'Slim Dish-Rack Gap + Oil Below' },
    { t: 23.95, shot: 'S04', label: 'Oil Patch Slip + Flailing Legs Tilt' },
    { t: 26.55, shot: 'S04', label: 'Whip-Tilt Down: Sandal Rising Fast' },
    { t: 31.15, shot: 'S05', label: 'Cornered -> Veined Wings Unfurl' },
    { t: 33.85, shot: 'S05', label: 'Chaotic Zig-Zag Flight (Dutch Tilt)' },
    { t: 36.45, shot: 'S06', label: 'Nosedive Start -> Barefoot TERROR' },
    { t: 38.45, shot: 'S06', label: 'Mid Nosedive + Sandal Falls + Hands' },
    { t: 40.25, shot: 'S06', label: 'Climax ECU TERROR + Sub Safe Check', subtitleSim: 'Maaf ya, bang.' },
  ],
};

/* ======================== RENDERER, SCENE, COMPOSER (THREE.JS r186) ======================== */

const params = new URLSearchParams(window.location.search);
const WIDTH = Number(params.get('w')) || window.innerWidth || 1080;
const HEIGHT = Number(params.get('h')) || window.innerHeight || 1920;

const canvas = document.getElementById('studio-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(1);
renderer.setSize(WIDTH, HEIGHT, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#07132A');

const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.16;

const camera = new THREE.PerspectiveCamera(65, WIDTH / HEIGHT, 0.012, 35);
scene.add(camera);

const rt = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, {
  type: THREE.HalfFloatType,
  samples: 4,
});
const composer = new EffectComposer(renderer, rt);
composer.setSize(WIDTH, HEIGHT);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(WIDTH, HEIGHT), 0.14, 0.30, 1.55);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

const studioTimer = new THREE.Timer();

/* ======================== 1 CONSISTENT 3D KOSAN KITCHEN (TEXTURED + CORNER AO!) ======================== */

const kitchen = new THREE.Group();
scene.add(kitchen);

// Textured kosan plaster walls with trowel normal map + baked ceiling/floor/corner AO!
const wallPlasterMat = createPlasterWallMaterial();
const ceilingMat = createPlasterWallMaterial({ baseTop: '#E7E3D8', baseMid: '#EFECE3', baseBot: '#DDD7C8' });
const floorTileMat = createCeramicTileMaterials({
  tileColor: '#E4DFD2',
  tileAltColor: '#DAD4C5',
  groutColor: '#727A84',
  tilesX: 4,
  tilesY: 4,
  repeatX: 3.5,
  repeatY: 3.5,
  roughness: 0.48,
});
const backsplashTileMat = createCeramicTileMaterials({
  tileColor: '#F1F0EA',
  tileAltColor: '#E5E6DF',
  groutColor: '#66707D',
  tilesX: 4,
  tilesY: 4,
  repeatX: 4.5,
  repeatY: 2.1,
  roughness: 0.40,
});
const counterTileMat = createCeramicTileMaterials({
  tileColor: '#E9EAE3',
  tileAltColor: '#DDE0DA',
  groutColor: '#6B7480',
  tilesX: 4,
  tilesY: 4,
  repeatX: 4.0,
  repeatY: 1.5,
  roughness: 0.42,
});
const cabinetMat = makeClayMaterial('#C4B395', { roughness: 0.70, normalScale: 0.18 });
const cabinetTrimMat = makeClayMaterial('#948062', { roughness: 0.70, normalScale: 0.16 });
const stainlessMat = createStainlessSteelMaterial();
const chromeMat = new THREE.MeshStandardMaterial({ color: '#D4DCE5', roughness: 0.24, metalness: 0.84 });
const woodDoorMat = createWoodDoorMaterial();
const doorFrameMat = makeClayMaterial('#5C351C', { roughness: 0.66 });
const oilPatchMat = createOilPatchMaterial();
const brothMat = createNoodleBrothMaterial();
const noodleMat = createNoodleMaterial();

// Soft contact AO gradient strip material for wall-counter / wall-floor / under-rack seams!
function createContactAOMaterial(opacity = 0.30) {
  const cv = document.createElement('canvas');
  cv.width = 16;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, `rgba(22, 16, 12, ${opacity})`);
  g.addColorStop(0.35, `rgba(22, 16, 12, ${opacity * 0.45})`);
  g.addColorStop(1.0, 'rgba(22, 16, 12, 0.0)');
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
const aoSoftMat = createContactAOMaterial(0.34);

function addBox(parent, w, h, d, mat, x, y, z, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ---- Room Shell (X: -1.55..1.55, Z: -1.15..1.85, Y: 0..2.55) ----
const floor = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), floorTileMat);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0, 0.35);
floor.receiveShadow = true;
kitchen.add(floor);

const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), ceilingMat);
ceiling.rotation.x = Math.PI / 2;
ceiling.position.set(0, 2.55, 0.35);
kitchen.add(ceiling);

// Textured plaster interior wall planes (facing cleanly inward with baked corner AO!)
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.55), wallPlasterMat);
backWall.position.set(0, 1.275, -1.15);
backWall.receiveShadow = true;
kitchen.add(backWall);

const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.55), wallPlasterMat);
leftWall.rotation.y = Math.PI / 2;
leftWall.position.set(-1.55, 1.275, 0.35);
leftWall.receiveShadow = true;
kitchen.add(leftWall);

const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.55), wallPlasterMat);
rightWall.rotation.y = -Math.PI / 2;
rightWall.position.set(1.55, 1.275, 0.35);
rightWall.receiveShadow = true;
kitchen.add(rightWall);

const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.55), wallPlasterMat);
frontWall.rotation.y = Math.PI;
frontWall.position.set(0, 1.275, 1.85);
frontWall.receiveShadow = true;
kitchen.add(frontWall);

// Warm ceramic baseboard plinth along right/back floor edges + contact AO
const baseboardMat = makeClayMaterial('#9C9486', { roughness: 0.65 });
addBox(kitchen, 0.90, 0.08, 0.02, baseboardMat, 1.10, 0.04, -1.14, false);
addBox(kitchen, 0.02, 0.08, 3.0, baseboardMat, 1.54, 0.04, 0.35, false);

// ---- White-Grey Grouted Ceramic Backsplash (X: -1.55..0.74, Y: 0.85..1.93, Z = -1.145) ----
const backsplash = new THREE.Mesh(new THREE.PlaneGeometry(2.29, 1.08), backsplashTileMat);
backsplash.position.set(-0.405, 1.39, -1.145);
backsplash.receiveShadow = true;
kitchen.add(backsplash);

const backsplashLeft = new THREE.Mesh(new THREE.PlaneGeometry(1.80, 1.08), backsplashTileMat);
backsplashLeft.rotation.y = Math.PI / 2;
backsplashLeft.position.set(-1.545, 1.39, -0.25);
backsplashLeft.receiveShadow = true;
kitchen.add(backsplashLeft);

// Contact AO strip along countertop-to-backsplash crease (eliminates flat CG look!)
const counterAO = new THREE.Mesh(new THREE.PlaneGeometry(2.26, 0.11), aoSoftMat);
counterAO.position.set(-0.40, 0.905, -1.142);
counterAO.rotation.z = Math.PI; // darkest right at Y=0.85 counter seam!
kitchen.add(counterAO);

const floorCabinetAO = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.14), aoSoftMat);
floorCabinetAO.rotation.x = -Math.PI / 2;
floorCabinetAO.position.set(-0.42, 0.004, -0.46);
kitchen.add(floorCabinetAO);

// ---- Glossy Golden Cooking Oil Splatter Patch on Middle-Upper Climbing Lane (X = 0.04, Y = 1.60) ----
const CLIMB_X = 0.04;
const oilPatch = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.46), oilPatchMat);
oilPatch.position.set(CLIMB_X, 1.60, -1.140);
kitchen.add(oilPatch);

const oilDropMat = new THREE.MeshPhysicalMaterial({
  color: '#F2A912',
  roughness: 0.04,
  metalness: 0.0,
  clearcoat: 1.0,
  clearcoatRoughness: 0.03,
  transparent: true,
  opacity: 0.94,
});
const dropRand = mulberry32(4211);
for (let i = 0; i < 28; i++) {
  const r = 0.009 + dropRand() * 0.017;
  const dm = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), oilDropMat);
  dm.scale.set(1.0, 1.55, 0.35);
  dm.position.set(
    CLIMB_X + (dropRand() - 0.5) * 0.36,
    1.59 + (dropRand() - 0.5) * 0.32,
    -1.139
  );
  kitchen.add(dm);
}

// ---- Hanging Metal Dish Rack + SLIM NATURAL SHADOW CREVICE AT TOP EDGE (Fix #3: NO Giant Black Block!) ----
const dishRack = new THREE.Group();
dishRack.position.set(-0.04, 1.94, -0.99);
kitchen.add(dishRack);

// Slim natural 2.4cm recessed dark crevice right under hanging rack back-rail (Y = 1.91..1.934)
const darkCreviceMat = new THREE.MeshStandardMaterial({ color: '#111419', roughness: 0.92 });
addBox(kitchen, 0.92, 0.024, 0.055, darkCreviceMat, -0.04, 1.922, -1.122, false);

// Soft natural ambient shadow gradient falling gently down from the slim crevice onto the white tiles
const rackShadowAO = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.12), aoSoftMat);
rackShadowAO.position.set(-0.04, 1.855, -1.141);
kitchen.add(rackShadowAO);

const rackW = 0.92;
const rackH = 0.34;
const rackD = 0.28;
const barR = 0.007;
for (let i = 0; i <= 12; i++) {
  const bx = -rackW / 2 + (i / 12) * rackW;
  const b = new THREE.Mesh(new THREE.CylinderGeometry(barR * 0.75, barR * 0.75, rackD, 8), chromeMat);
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
const plateColors = ['#2E9BB0', '#F0B224', '#E05B45', '#F0ECE0', '#38A85A', '#2E9BB0', '#F0B224'];
for (let i = 0; i < plateColors.length; i++) {
  const pm = makeClayMaterial(plateColors[i], { roughness: 0.45 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.018, 20), pm);
  plate.rotation.z = Math.PI / 2;
  plate.position.set(-0.34 + i * 0.11, 0.115, 0.0);
  plate.castShadow = true;
  dishRack.add(plate);
}

// ---- L-Shaped Ceramic Countertop with 1 Recessed Stainless Sink Basin ----
const counterGroup = new THREE.Group();
kitchen.add(counterGroup);

addBox(counterGroup, 1.07, 0.80, 0.60, cabinetMat, -1.015, 0.40, -0.85);
addBox(counterGroup, 0.56, 0.66, 0.60, cabinetMat, -0.20, 0.33, -0.85);
addBox(counterGroup, 0.50, 0.80, 0.60, cabinetMat, 0.33, 0.40, -0.85);
addBox(counterGroup, 0.58, 0.80, 1.18, cabinetMat, -1.26, 0.40, 0.04);

addBox(counterGroup, 0.46, 0.62, 0.02, cabinetTrimMat, 0.33, 0.42, -0.545);
addBox(counterGroup, 0.48, 0.62, 0.02, cabinetTrimMat, -0.20, 0.35, -0.545);

addBox(counterGroup, 1.07, 0.05, 0.64, counterTileMat, -1.015, 0.825, -0.83);
addBox(counterGroup, 0.50, 0.05, 0.64, counterTileMat, 0.33, 0.825, -0.83);
addBox(counterGroup, 0.56, 0.05, 0.10, counterTileMat, -0.20, 0.825, -1.10);
addBox(counterGroup, 0.56, 0.05, 0.07, counterTileMat, -0.20, 0.825, -0.545);
addBox(counterGroup, 0.60, 0.05, 1.22, counterTileMat, -1.25, 0.825, 0.08);

const sinkGroup = new THREE.Group();
kitchen.add(sinkGroup);
addBox(sinkGroup, 0.56, 0.015, 0.47, stainlessMat, -0.20, 0.69, -0.815, false);
addBox(sinkGroup, 0.015, 0.165, 0.47, stainlessMat, -0.48, 0.772, -0.815, false);
addBox(sinkGroup, 0.015, 0.165, 0.47, stainlessMat, 0.08, 0.772, -0.815, false);
addBox(sinkGroup, 0.56, 0.165, 0.015, stainlessMat, -0.20, 0.772, -1.05, false);
addBox(sinkGroup, 0.56, 0.165, 0.015, stainlessMat, -0.20, 0.772, -0.58, false);
addBox(sinkGroup, 0.61, 0.008, 0.03, stainlessMat, -0.20, 0.854, -0.568, false);
addBox(sinkGroup, 0.61, 0.008, 0.03, stainlessMat, -0.20, 0.854, -1.062, false);
addBox(sinkGroup, 0.03, 0.008, 0.52, stainlessMat, -0.495, 0.854, -0.815, false);
addBox(sinkGroup, 0.03, 0.008, 0.52, stainlessMat, 0.095, 0.854, -0.815, false);

const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.006, 20), chromeMat);
drain.position.set(-0.04, 0.699, -0.82);
sinkGroup.add(drain);

const faucetCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.24, 0.85, -1.08),
  new THREE.Vector3(-0.24, 1.07, -1.07),
  new THREE.Vector3(-0.24, 1.11, -0.96),
  new THREE.Vector3(-0.24, 1.04, -0.90),
]);
const faucetMesh = new THREE.Mesh(new THREE.TubeGeometry(faucetCurve, 20, 0.014, 12, false), chromeMat);
faucetMesh.castShadow = true;
sinkGroup.add(faucetMesh);

// ---- Instant Noodle Bowl Inside Stainless Sink Basin ----
const bowlGroup = new THREE.Group();
bowlGroup.position.set(-0.20, 0.698, -0.82);
kitchen.add(bowlGroup);

const bowlCeramicMat = makeClayMaterial('#FAF8F2', { roughness: 0.34, normalScale: 0.08 });
const bowlAccentMat = makeClayMaterial('#C9382E', { roughness: 0.36, normalScale: 0.08 });

const bowlPts = [
  new THREE.Vector2(0.001, 0.0),
  new THREE.Vector2(0.068, 0.0),
  new THREE.Vector2(0.095, 0.035),
  new THREE.Vector2(0.118, 0.092),
  new THREE.Vector2(0.110, 0.094),
  new THREE.Vector2(0.088, 0.038),
  new THREE.Vector2(0.062, 0.012),
  new THREE.Vector2(0.001, 0.012),
];
const bowlMesh = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 32), bowlCeramicMat);
bowlMesh.castShadow = true;
bowlMesh.receiveShadow = true;
bowlGroup.add(bowlMesh);

const bowlStripe = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.0045, 8, 32), bowlAccentMat);
bowlStripe.rotation.x = Math.PI / 2;
bowlStripe.position.y = 0.088;
bowlGroup.add(bowlStripe);

const brothDisc = new THREE.Mesh(new THREE.CircleGeometry(0.102, 28), brothMat);
brothDisc.rotation.x = -Math.PI / 2;
brothDisc.position.y = 0.056;
bowlGroup.add(brothDisc);

const noodleRand = mulberry32(6001);
for (let i = 0; i < 20; i++) {
  const pts = [];
  const a0 = noodleRand() * Math.PI * 2;
  const r0 = 0.015 + noodleRand() * 0.065;
  for (let k = 0; k < 7; k++) {
    const a = a0 + k * 0.45 + Math.sin(k * 2.1 + i) * 0.25;
    const r = Math.min(0.088, r0 + Math.cos(k * 1.8) * 0.022);
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0.055 + (k % 2) * 0.009 + noodleRand() * 0.004, Math.sin(a) * r));
  }
  bowlGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0036, 6, false), noodleMat));
}

// ---- Left L-Counter Kosan Props ----
const stoveMat = makeClayMaterial('#324A62', { roughness: 0.45, metalness: 0.35 });
addBox(kitchen, 0.32, 0.07, 0.30, stoveMat, -1.24, 0.885, -0.22);
const burner = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.01, 8, 20), makeClayMaterial('#22262B', { roughness: 0.5 }));
burner.rotation.x = Math.PI / 2;
burner.position.set(-1.24, 0.928, -0.22);
kitchen.add(burner);

const kecapBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.20, 16), makeClayMaterial('#2B1710', { roughness: 0.32 }));
kecapBottle.position.set(-1.12, 0.95, -0.78);
kecapBottle.castShadow = true;
kitchen.add(kecapBottle);
const kecapLabel = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.035, 0.08, 16), makeClayMaterial('#F2C226', { roughness: 0.55 }));
kecapLabel.position.set(-1.12, 0.95, -0.78);
kitchen.add(kecapLabel);

const oilBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.22, 16), oilDropMat);
oilBottle.position.set(-0.98, 0.96, -0.82);
oilBottle.castShadow = true;
kitchen.add(oilBottle);

// ---- White Broco Wall Light Switch ----
const brocoGroup = new THREE.Group();
brocoGroup.position.set(0.66, 1.28, -1.135);
kitchen.add(brocoGroup);

const brocoPlate = new THREE.Mesh(
  new THREE.BoxGeometry(0.11, 0.11, 0.018),
  new THREE.MeshStandardMaterial({ map: createBrocoSwitchTexture(), roughness: 0.45 })
);
brocoGroup.add(brocoPlate);

const switchRocker = new THREE.Mesh(
  new THREE.BoxGeometry(0.042, 0.056, 0.022),
  makeClayMaterial('#FFFFFF', { roughness: 0.38 })
);
switchRocker.position.set(0, -0.004, 0.012);
brocoGroup.add(switchRocker);

// ---- Closed Brown Wooden Bedroom Door ----
const doorGroup = new THREE.Group();
doorGroup.position.set(1.19, 1.03, -1.135);
kitchen.add(doorGroup);

addBox(doorGroup, 0.80, 2.09, 0.05, doorFrameMat, 0, 0.015, -0.01);
const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.04, 0.04), woodDoorMat);
doorLeaf.position.set(0, -0.01, 0.012);
doorLeaf.castShadow = true;
doorLeaf.receiveShadow = true;
doorGroup.add(doorLeaf);

const knob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 12), new THREE.MeshStandardMaterial({ color: '#E0B24B', roughness: 0.28, metalness: 0.8 }));
knob.position.set(-0.27, -0.05, 0.052);
doorGroup.add(knob);

// ---- Round Wall Clock (02:00) ----
const clockGroup = new THREE.Group();
clockGroup.position.set(0.66, 1.84, -1.130);
kitchen.add(clockGroup);

const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.042, 32), makeClayMaterial('#222A38', { roughness: 0.48 }));
clockRim.rotation.x = Math.PI / 2;
clockGroup.add(clockRim);

const clockFace = new THREE.Mesh(
  new THREE.CircleGeometry(0.148, 32),
  new THREE.MeshStandardMaterial({ map: createWallClockTexture(), roughness: 0.35 })
);
clockFace.position.z = 0.023;
clockGroup.add(clockFace);

// ---- Ceiling Fluorescent Neon Tube Light ----
const neonGroup = new THREE.Group();
neonGroup.position.set(0.0, 2.48, -0.35);
kitchen.add(neonGroup);
addBox(neonGroup, 1.24, 0.045, 0.10, makeClayMaterial('#DCE2EA', { roughness: 0.5 }), 0, 0.035, 0, false);

const neonTubeMat = new THREE.MeshStandardMaterial({
  color: '#DCE4EE',
  emissive: new THREE.Color('#FFFFFF'),
  emissiveIntensity: 0.0,
  roughness: 0.25,
});
const neonTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.18, 16), neonTubeMat);
neonTube.rotation.z = Math.PI / 2;
neonGroup.add(neonTube);

/* ======================== CHARACTERS & DYNAMIC PROPS ======================== */

const masDimas = buildMasDimas();
scene.add(masDimas.root);

const gelas = buildGelasKosong();
scene.add(gelas);

const sandalLeftFloor = buildSandalHijau();
sandalLeftFloor.position.set(1.06, 0.017, -0.72);
sandalLeftFloor.rotation.set(-Math.PI / 2, 0, -0.25);
scene.add(sandalLeftFloor);

const sandalHero = buildSandalHijau();
scene.add(sandalHero);

const kecoakFull = buildKecoakClay();
scene.add(kecoakFull.root);

const povRig = buildCockroachPovRig();
camera.add(povRig.rig);

/* ======================== VFX: CURVED TRANSLUCENT CYAN WIND RIBBONS (Fix #2!) ======================== */

/**
 * Builds a sleek, curved, tapered flat ribbon mesh along a 3D CatmullRomCurve3.
 * Replaces stiff straight tubes with organic sweeping wind ribbons from swinging green sandal -> cerci!
 */
function buildWindRibbonGeometry(points, widthMid = 0.026, steps = 36) {
  const curve = new THREE.CatmullRomCurve3(points);
  const pts = curve.getPoints(steps);
  const frames = curve.computeFrenetFrames(steps, false);

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    // Taper gently at both ends like a real wispy anime/clay airflow ribbon
    const halfW = widthMid * 0.5 * (0.18 + 0.82 * Math.sin(s * Math.PI));
    const side = frames.binormals[i];
    const pL = pts[i].clone().addScaledVector(side, -halfW);
    const pR = pts[i].clone().addScaledVector(side, halfW);
    positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
    uvs.push(s, 0, s, 1);
  }
  for (let i = 0; i < steps; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, d, a, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const windGroup = new THREE.Group();
scene.add(windGroup);
const windRibbonTex = createWindRibbonTexture();
const windRibbons = [];

// 5 graceful downward-sweeping curved ribbons starting directly from the swinging green flip-flop
// on the right and curving diagonally down-left straight onto KecoakClay's bent rear cerci!
const ribbonSpecs = [
  { pts: [[0.76, 1.42, -0.18], [0.42, 1.18, -0.34], [0.10, 0.99, -0.49], [-0.14, 0.90, -0.60], [-0.28, 0.88, -0.71]], w: 0.022 },
  { pts: [[0.80, 1.34, -0.22], [0.46, 1.11, -0.38], [0.14, 0.95, -0.52], [-0.12, 0.88, -0.62], [-0.26, 0.86, -0.73]], w: 0.028 },
  { pts: [[0.72, 1.48, -0.15], [0.36, 1.24, -0.31], [0.04, 1.04, -0.47], [-0.18, 0.92, -0.59], [-0.31, 0.90, -0.70]], w: 0.018 },
  { pts: [[0.78, 1.28, -0.24], [0.44, 1.05, -0.40], [0.12, 0.92, -0.54], [-0.14, 0.87, -0.64], [-0.27, 0.86, -0.75]], w: 0.020 },
  { pts: [[0.82, 1.38, -0.16], [0.48, 1.16, -0.32], [0.16, 0.98, -0.47], [-0.09, 0.90, -0.59], [-0.23, 0.88, -0.70]], w: 0.016 },
];
for (let i = 0; i < ribbonSpecs.length; i++) {
  const rs = ribbonSpecs[i];
  const vpts = rs.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const mat = new THREE.MeshBasicMaterial({
    map: windRibbonTex,
    color: '#4EF8FF',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(buildWindRibbonGeometry(vpts, rs.w, 34), mat);
  windGroup.add(mesh);
  windRibbons.push(mesh);
}

// 2. Shot 03 Noodle Bowl Splash Particles
const splashGroup = new THREE.Group();
splashGroup.position.set(-0.20, 0.77, -0.82);
scene.add(splashGroup);

const splashParticles = [];
const spRand = mulberry32(8831);
const dropletMat = new THREE.MeshPhysicalMaterial({
  color: '#F5B820',
  roughness: 0.08,
  clearcoat: 1.0,
  emissive: '#4A2B00',
  emissiveIntensity: 0.12,
});
for (let i = 0; i < 34; i++) {
  const isNoodle = i < 12;
  let mesh;
  if (isNoodle) {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.015, 0.022, 0.012),
      new THREE.Vector3(-0.012, 0.046, 0.018),
      new THREE.Vector3(0.014, 0.074, 0.004),
    ]);
    mesh = new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.0042, 6, false), noodleMat);
  } else {
    mesh = new THREE.Mesh(new THREE.SphereGeometry(0.008 + spRand() * 0.012, 10, 8), dropletMat);
  }
  const ang = spRand() * Math.PI * 2;
  const spd = 0.36 + spRand() * 0.56;
  splashGroup.add(mesh);
  splashParticles.push({
    mesh,
    vx: Math.cos(ang) * spd,
    vy: 0.68 + spRand() * 0.85,
    vz: Math.sin(ang) * spd,
    rx: (spRand() - 0.5) * 14,
    ry: (spRand() - 0.5) * 14,
  });
}

// 3. Shot 03 Vertical Wall Sprint Speed Streaks
const speedStreakGroup = new THREE.Group();
camera.add(speedStreakGroup);
const streakMat = new THREE.MeshBasicMaterial({
  color: '#3BD8FF',
  transparent: true,
  opacity: 0.62,
  depthWrite: false,
});
const speedStreaks = [];
const stRand = mulberry32(9912);
for (let i = 0; i < 18; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  const x = side * (0.048 + stRand() * 0.058);
  const z = -0.14 - stRand() * 0.16;
  const len = 0.055 + stRand() * 0.075;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0011, 0.0011, len, 5), streakMat);
  speedStreakGroup.add(m);
  speedStreaks.push({ mesh: m, x, z, phase: stRand() });
}

// 4. Hard Cut to Black Overlay Screen
const blackoutMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.MeshBasicMaterial({ color: '#000000', depthTest: false, depthWrite: false })
);
blackoutMesh.position.set(0, 0, -0.05);
blackoutMesh.renderOrder = 999;
blackoutMesh.visible = false;
camera.add(blackoutMesh);

/* ======================== DRAMATIC 2 AM BLUE NIGHT VS CRISP 3-POINT + RIM LIGHTING ======================== */

const hemiLight = new THREE.HemisphereLight('#EAF3FF', '#BFA68A', 0.54);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight('#FFF5E4', 1.85);
keyLight.position.set(-0.95, 2.38, 1.48);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.3;
keyLight.shadow.camera.far = 7.0;
keyLight.shadow.camera.left = -2.2;
keyLight.shadow.camera.right = 2.2;
keyLight.shadow.camera.top = 2.6;
keyLight.shadow.camera.bottom = -1.8;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.022;
keyLight.shadow.radius = 3.2; // crisp soft shadows!
scene.add(keyLight);

const neonLight = new THREE.PointLight('#FFFFFF', 0, 8.5, 1.5);
neonLight.position.set(0.0, 2.34, -0.35);
scene.add(neonLight);

// Dedicated strong Rim Light sculpting Mas Dimas & KecoakClay silhouettes off background walls!
const rimLight = new THREE.DirectionalLight('#B8E0FF', 1.35);
rimLight.position.set(1.45, 2.15, -1.05);
scene.add(rimLight);

const fillLight = new THREE.PointLight('#FFE8CC', 0.42, 6.0, 1.5);
fillLight.position.set(-0.55, 1.55, 0.85);
scene.add(fillLight);

function updateLighting(t) {
  const neonOn = t >= 1.60;
  switchRocker.rotation.x = neonOn ? -0.32 : 0.32;

  if (!neonOn) {
    // Rich, dramatic, moody 02:00 AM midnight sapphire-blue (Fix #1: NOT dull grey!)
    scene.background.set('#050E24');
    scene.fog = new THREE.Fog('#081530', 2.2, 6.8);
    scene.environmentIntensity = 0.04;

    hemiLight.color.set('#1C4BB8');
    hemiLight.groundColor.set('#070F24');
    hemiLight.intensity = 0.32;

    keyLight.color.set('#2E76FF');
    keyLight.intensity = 1.15;

    neonLight.intensity = 0.0;
    neonTubeMat.emissiveIntensity = 0.0;

    rimLight.color.set('#78C8FF');
    rimLight.intensity = 1.65;

    fillLight.color.set('#1A4090');
    fillLight.intensity = 0.22;
    bloomPass.strength = 0.12;
  } else {
    // Instant dramatic snap into bright, warm-neutral studio neon with strong rim & soft shadows!
    const flash = smoothstep(1.60, 1.66, t);
    scene.background.set('#D2D8E0');
    scene.fog = null;
    scene.environmentIntensity = 0.16;

    hemiLight.color.set('#EAF3FF');
    hemiLight.groundColor.set('#BCA488');
    hemiLight.intensity = 0.52 * flash;

    keyLight.color.set('#FFF6E6');
    keyLight.intensity = 1.88 * flash;

    neonLight.color.set('#FFFFFF');
    neonLight.intensity = 1.42 * flash;
    neonTubeMat.emissiveIntensity = 2.6 * flash;

    rimLight.color.set('#BFE2FF');
    rimLight.intensity = 1.38 * flash;

    fillLight.color.set('#FFE7C8');
    fillLight.intensity = 0.42 * flash;
    bloomPass.strength = 0.14;
  }
}

/* ======================== ZERO-CLIPPING 5-FINGER PROP ATTACHMENT ======================== */

function attachGelasToLeftHand() {
  masDimas.leftHandSocket.add(gelas);
  // Nested cleanly inside curved 5-finger palm cradle!
  gelas.position.set(0.0, -0.062, 0.018);
  gelas.rotation.set(0.12, 0, 0);
}

function placeGelasOnCounter() {
  scene.add(gelas);
  gelas.position.set(0.28, 0.852, -0.66);
  gelas.rotation.set(0, 0, 0);
}

function placeSandalOnFloor() {
  scene.add(sandalHero);
  sandalHero.position.set(0.86, 0.017, -0.66);
  sandalHero.rotation.set(-Math.PI / 2, 0, 0.18);
}

/**
 * Mas Dimas grips the HEEL end of SandalIjo cleanly inside his 5-finger palm cradle (ZERO clipping!).
 * Local sandal heel sits at y = -0.11; offsetting sandal +0.10 along Y puts the heel right between thumb & 4 fingers!
 */
function attachSandalToRightHand(rotX = 0.25, rotY = -0.35, rotZ = 0.45) {
  masDimas.rightHandSocket.add(sandalHero);
  sandalHero.position.set(0.005, 0.068, 0.024);
  sandalHero.rotation.set(rotX, rotY, rotZ);
}

/* ======================== DETERMINISTIC 6-SHOT CHOREOGRAPHY ======================== */

let _lastAuditState = {
  shot: 'S01',
  propMode: 'glass_left',
  checkFaceGoldenZone: false,
  expectBlack: false,
};

function updateSceneAtTime(t) {
  t = clamp(t, 0, 41.28);
  updateLighting(t);

  windGroup.visible = false;
  splashGroup.visible = false;
  speedStreakGroup.visible = false;
  kecoakFull.root.visible = false;
  blackoutMesh.visible = false;
  masDimas.root.visible = true;

  const blinkPhase = t % 3.7;
  const isBlinking = blinkPhase > 3.56 && blinkPhase < 3.66;

  /* =========================================================================
   * SHOT 01 (0.00–6.83s) — True FPV inside noodle bowl in sink
   * ========================================================================= */
  if (t < 6.83) {
    _lastAuditState = { shot: 'S01', propMode: 'glass_left', checkFaceGoldenZone: false, expectBlack: false };

    placeSandalOnFloor();
    attachGelasToLeftHand();

    const turnP = easeInOutCubic(invLerp(1.90, 3.15, t));
    const dimasX = lerp(0.82, 0.62, turnP);
    const dimasZ = lerp(-0.62, -0.26, turnP);
    masDimas.root.position.set(dimasX, 0, dimasZ);

    const sinkYaw = Math.atan2(-0.20 - dimasX, -0.82 - dimasZ);
    masDimas.root.rotation.set(0, lerp(-2.35, sinkYaw, turnP), 0);

    const reachPress = smoothstep(0.0, 1.50, t) * (1 - smoothstep(1.75, 2.35, t));
    const shockRecoil = easeOutBack(invLerp(2.10, 3.15, t));

    setMasDimasPose(masDimas, {
      torsoX: lerp(0.08, -0.05, shockRecoil),
      headX: lerp(0.02, 0.22, turnP),
      headY: lerp(0.18, 0.0, turnP),
      lShoulderX: lerp(-0.65, -0.78, shockRecoil),
      lShoulderZ: -0.20,
      lElbowX: -0.85,
      lGrip: 0.92, // 5 fingers wrapped firmly around empty glass!
      rShoulderX: lerp(-1.45 * reachPress - 0.15, -0.80 * shockRecoil - 0.15, turnP),
      rShoulderZ: lerp(0.10, 0.42, shockRecoil),
      rElbowX: lerp(-0.14, -1.08, shockRecoil),
      rGrip: lerp(0.10, 0.28, turnP),
    });

    setMasDimasExpression(masDimas, t < 2.05 ? 'calm' : 'shock', isBlinking);

    const jolt = smoothstep(1.60, 1.78, t) * Math.exp(-(Math.max(0, t - 1.60)) * 4.5) * 0.045;
    const riseAlert = easeOutCubic(invLerp(2.2, 4.2, t)) * 0.045;
    const camPos = new THREE.Vector3(-0.22, 0.815 + riseAlert + jolt, -0.80);
    const camLook = new THREE.Vector3(
      lerp(0.74, 0.58, turnP),
      lerp(1.36, 1.30, turnP),
      lerp(-0.96, -0.32, turnP)
    );
    applyCameraPreset(camera, 'insect_ground', camPos, camLook, { fov: lerp(68, 66, turnP) });
    applyMicroShake(camera, t, t < 1.60 ? 0.002 : 0.004, 14, 1);

    updateCockroachPovRig(povRig, {
      visible: true,
      t,
      antennaStiff: smoothstep(1.58, 1.70, t),
      showLegs: false,
      wingSpread: 0,
    });
  }

  /* =========================================================================
   * SHOT 02 (6.83–14.54s) — Macro Cutaway Behind Rebuilt KecoakClay & Rear Cerci
   * ========================================================================= */
  else if (t < 14.54) {
    _lastAuditState = { shot: 'S02', propMode: t < 8.6 ? 'glass_put' : 'sandal_right', checkFaceGoldenZone: false, expectBlack: false };

    kecoakFull.root.visible = true;
    kecoakFull.root.position.set(-0.14, 0.858, -0.58);
    kecoakFull.root.rotation.set(0, Math.atan2(0.56 - (-0.14), -0.02 - (-0.58)), 0);

    const pGlass = invLerp(6.83, 8.20, t);
    const pGrab = invLerp(8.35, 9.75, t);
    const pRaise = easeOutCubic(invLerp(9.75, 11.40, t));
    const pSwing = easeInOutCubic(invLerp(11.75, 14.54, t));

    let dimasX = 0.56;
    let dimasZ = -0.02;
    let pelvisY = 0.78;
    let torsoX = 0;
    let torsoY = 0;
    let headX = 0.16;
    let lShX = -0.55, lShZ = -0.22, lElX = -0.75, lGrip = 0.25;
    let rShX = -0.25, rShZ = 0.22, rElX = -0.45, rGrip = 0.25;
    let lHipX = 0, lKneeX = 0, rHipX = 0, rKneeX = 0;

    if (t < 8.35) {
      dimasX = lerp(0.56, 0.50, smoothstep(0, 1, pGlass));
      dimasZ = lerp(-0.18, -0.14, smoothstep(0, 1, pGlass));
      const putReach = Math.sin(pGlass * Math.PI);
      torsoX = 0.24 * putReach;
      lShX = lerp(-0.70, -1.16, putReach);
      lElX = lerp(-0.85, -0.30, putReach);
      lGrip = t < 7.65 ? 0.92 : 0.20;
      rShX = -0.22;
      rElX = -0.4;
      if (t < 7.65) attachGelasToLeftHand();
      else placeGelasOnCounter();
      placeSandalOnFloor();
      setMasDimasExpression(masDimas, 'shock', false);
    } else if (t < 9.75) {
      placeGelasOnCounter();
      const crouch = Math.sin(pGrab * Math.PI);
      dimasX = lerp(0.52, 0.74, crouch);
      dimasZ = lerp(-0.12, -0.28, crouch);
      pelvisY = 0.78 - 0.26 * crouch;
      torsoX = 0.55 * crouch;
      torsoY = -0.22 * crouch;
      lHipX = -0.60 * crouch;
      lKneeX = 1.08 * crouch;
      rHipX = -0.56 * crouch;
      rKneeX = 1.02 * crouch;
      rShX = lerp(-0.25, -1.32, crouch);
      rShZ = 0.16;
      rElX = -0.22;
      rGrip = t < 9.05 ? 0.35 : 0.95;
      lShX = -0.35;
      lElX = -0.6;
      if (t < 9.05) placeSandalOnFloor();
      else attachSandalToRightHand(-0.20, 0.20, 0.0);
      setMasDimasExpression(masDimas, 'angry', false);
    } else {
      placeGelasOnCounter();
      // Right 5-finger hand firmly grips heel of SandalIjo, raised high beside head & sweeping down in bullet-time!
      attachSandalToRightHand(lerp(0.28, 0.72, pSwing), lerp(-0.55, -0.18, pSwing), lerp(0.45, 0.12, pSwing));
      rGrip = 0.95;
      dimasX = 0.58;
      dimasZ = 0.08;
      pelvisY = 0.78;
      torsoX = lerp(0.05, -0.08, pRaise) + 0.34 * pSwing;
      torsoY = lerp(0.0, -0.14, pRaise) + 0.34 * pSwing;
      headX = lerp(0.16, 0.24, pSwing);
      rShX = lerp(-0.85, -2.02, pRaise) + 0.78 * pSwing;
      rShZ = lerp(0.22, 0.32, pRaise) - 0.50 * pSwing;
      rElX = lerp(-0.55, -0.78, pRaise) + 0.52 * pSwing;
      lShX = lerp(-0.35, -0.62, pRaise) + 0.25 * pSwing;
      lShZ = -0.26;
      lElX = -0.72;
      setMasDimasExpression(masDimas, 'angry', false);
    }

    masDimas.root.position.set(dimasX, 0, dimasZ);
    masDimas.root.rotation.set(0, Math.atan2(-0.14 - dimasX, -0.58 - dimasZ), 0);

    setMasDimasPose(masDimas, {
      pelvisY,
      torsoX,
      torsoY,
      headX,
      lShoulderX: lShX,
      lShoulderZ: lShZ,
      lElbowX: lElX,
      lGrip,
      rShoulderX: rShX,
      rShoulderZ: rShZ,
      rElbowX: rElX,
      rGrip,
      lHipX,
      lKneeX,
      rHipX,
      rKneeX,
    });

    const windP = smoothstep(12.05, 13.75, t);
    updateKecoakClay(kecoakFull, {
      t,
      alert: 1.0,
      cerciBend: windP,
      wingSpread: 0,
    });

    // Fix #2: Curved translucent cyan wind ribbons sweeping down from swinging sandal -> cockroach cerci!
    if (windP > 0.02) {
      windGroup.visible = true;
      windRibbons.forEach((rib, i) => {
        const pulse = 0.68 + 0.32 * Math.sin(t * 14 + i * 1.25);
        rib.material.opacity = windP * 0.82 * pulse;
        rib.position.set(0, Math.sin(t * 12 + i) * 0.008, 0);
      });
    }

    const camPush = smoothstep(11.8, 14.2, t);
    const camPos = new THREE.Vector3(
      lerp(-0.34, -0.31, camPush),
      lerp(0.925, 0.912, camPush),
      lerp(-0.76, -0.73, camPush)
    );
    const camLook = new THREE.Vector3(
      lerp(0.42, 0.38, camPush),
      lerp(1.20, 1.16, camPush),
      lerp(-0.06, -0.12, camPush)
    );
    applyCameraPreset(camera, 'insect_ground', camPos, camLook, { fov: lerp(66, 62, camPush) });
    applyMicroShake(camera, t, windP > 0.1 ? 0.0025 : 0.0015, 8, 2);
    updateCockroachPovRig(povRig, { visible: false });
  }

  /* =========================================================================
   * SHOT 03 (14.54–20.82s) — True FPV: SandalIjo Slams Noodle Bowl -> 90° Vertical Sprint
   * ========================================================================= */
  else if (t < 20.82) {
    _lastAuditState = { shot: 'S03', propMode: 'sandal_slam', checkFaceGoldenZone: false, expectBlack: false };

    placeGelasOnCounter();
    masDimas.root.position.set(0.46, 0, -0.32);
    masDimas.root.rotation.set(0, Math.atan2(-0.20 - 0.46, -0.82 - (-0.32)), 0);
    setMasDimasExpression(masDimas, 'angry', false);

    const impactT = Math.max(0, t - 14.65);
    const slamSwing = easeOutCubic(invLerp(14.54, 14.88, t));
    setMasDimasPose(masDimas, {
      torsoX: 0.45,
      headX: 0.35,
      rShoulderX: lerp(-1.2, -0.68, slamSwing),
      rShoulderZ: 0.12,
      rElbowX: -0.25,
      rGrip: 0.95,
      lShoulderX: -0.45,
      lElbowX: -0.75,
    });

    // Rebuilt SandalIjo slams cleanly onto noodle bowl (grooved emerald-green top & continuous Y-strap facing up, off-white sole edge below!)
    scene.add(sandalHero);
    const slamY = lerp(0.98, 0.805, slamSwing);
    sandalHero.position.set(-0.20, slamY, -0.80);
    sandalHero.rotation.set(-Math.PI / 2 + 0.18, 0.12, 0.42);

    if (impactT > 0.02 && impactT < 1.35) {
      splashGroup.visible = true;
      const dt = impactT;
      for (const sp of splashParticles) {
        sp.mesh.position.set(
          sp.vx * dt,
          Math.max(-0.04, sp.vy * dt - 1.85 * dt * dt),
          sp.vz * dt
        );
        sp.mesh.rotation.set(sp.rx * dt, sp.ry * dt, 0);
        sp.mesh.scale.setScalar(clamp(1.15 - dt * 0.7, 0.05, 1.20));
      }
    }

    if (t < 15.65) {
      const leapP = easeInOutCubic(invLerp(15.10, 15.65, t));
      const camPos = new THREE.Vector3(
        lerp(-0.14, CLIMB_X, leapP),
        lerp(0.95, 0.96, leapP),
        lerp(-1.00, -1.055, leapP)
      );
      const lookSplash = new THREE.Vector3(-0.20, 0.78, -0.80);
      const lookUpWall = new THREE.Vector3(CLIMB_X, 1.90, -1.11);
      const camLook = new THREE.Vector3().lerpVectors(lookSplash, lookUpWall, leapP);
      const upVec = new THREE.Vector3(0, 1, 0).lerp(new THREE.Vector3(0, 0, 1), leapP).normalize();
      applyCameraPreset(camera, 'insect_ground', camPos, camLook, { fov: lerp(70, 76, leapP), up: upVec });
      applyMicroShake(camera, t, 0.011 * (1 - leapP * 0.4), 26, 3);
      updateCockroachPovRig(povRig, { visible: true, t, antennaStiff: 1.0, showLegs: leapP > 0.4, legSpeed: 30, wingSpread: 0 });
    } else {
      const climbP = invLerp(15.65, 20.82, t);
      const yPos = lerp(0.96, 1.56, easeInOutCubic(climbP));
      const wobbleX = Math.sin(t * 14) * 0.012;
      const camPos = new THREE.Vector3(CLIMB_X + wobbleX, yPos, -1.045);
      const camLook = new THREE.Vector3(CLIMB_X + wobbleX * 0.4, yPos + 0.46, -1.135);
      applyCameraPreset(camera, 'insect_ground', camPos, camLook, {
        fov: 76 + Math.sin(t * 18) * 1.2,
        up: new THREE.Vector3(0, 0, 1),
      });
      applyMicroShake(camera, t, 0.008, 32, 4);

      speedStreakGroup.visible = true;
      for (const st of speedStreaks) {
        const cyc = ((st.phase - (t - 15.65) * 3.8) % 1 + 1) % 1;
        st.mesh.position.set(st.x, lerp(-0.14, 0.16, cyc), st.z);
      }

      updateCockroachPovRig(povRig, {
        visible: true,
        t,
        antennaStiff: 0.9,
        showLegs: true,
        legSpeed: 38,
        wingSpread: 0,
      });
    }
  }

  /* =========================================================================
   * SHOT 04 (20.82–26.96s) — Fix #3: Slim Dish-Rack Gap at Top Edge + Glossy Oil Center Frame!
   * ========================================================================= */
  else if (t < 26.96) {
    _lastAuditState = { shot: 'S04', propMode: 'sandal_rising', checkFaceGoldenZone: false, expectBlack: false };

    placeGelasOnCounter();
    const chaseP = easeInCubic(invLerp(24.6, 26.96, t));
    masDimas.root.position.set(0.32, 0, -0.30);
    masDimas.root.rotation.set(0, Math.atan2(CLIMB_X - 0.32, -1.05 - (-0.30)), 0);
    setMasDimasExpression(masDimas, 'angry', false);
    setMasDimasPose(masDimas, {
      torsoX: lerp(0.10, -0.06, chaseP),
      headX: -0.32,
      rShoulderX: lerp(-1.10, -1.78, chaseP),
      rShoulderZ: lerp(0.10, -0.28, chaseP),
      rElbowX: lerp(-0.55, -0.25, chaseP),
      rGrip: 0.95,
      lShoulderX: -0.5,
      lElbowX: -0.7,
    });
    attachSandalToRightHand(0.55, -0.25, 0.15);

    if (t < 22.65) {
      // Fix #3: Keep slim natural shadow crevice right at TOP EDGE while white tiles + golden oil fill center!
      const appr = easeOutCubic(invLerp(20.82, 22.65, t));
      const yPos = lerp(1.52, 1.66, appr);
      const camPos = new THREE.Vector3(CLIMB_X, yPos, -1.02);
      const camLook = new THREE.Vector3(CLIMB_X, yPos + 0.24, -1.142);
      applyCameraPreset(camera, 'insect_ground', camPos, camLook, { fov: 74, up: new THREE.Vector3(0, 0, 1) });
      applyMicroShake(camera, t, 0.004, 18, 5);
      updateCockroachPovRig(povRig, { visible: true, t, antennaStiff: 0.7, showLegs: true, legSpeed: 22, wingSpread: 0 });
    } else if (t < 25.35) {
      // Glossy yellow cooking oil splatter & white grouted ceramic tiles fill center of screen while slipping!
      const slipP = invLerp(22.65, 25.35, t);
      const slideY = lerp(1.66, 1.38, easeInCubic(slipP));
      const slideX = CLIMB_X + Math.sin(slipP * Math.PI * 3.2) * 0.055;
      const camPos = new THREE.Vector3(slideX, slideY, -0.99);
      const camLook = new THREE.Vector3(CLIMB_X, slideY + 0.16, -1.142);
      applyCameraPreset(camera, 'insect_ground', camPos, camLook, { fov: 76, up: new THREE.Vector3(0, 0, 1) });
      applyDutchTilt(camera, Math.sin(slipP * Math.PI * 2.4) * 0.40 - slipP * 0.22);
      applyMicroShake(camera, t, 0.011, 24, 6);
      updateCockroachPovRig(povRig, { visible: true, t, antennaStiff: 1.0, showLegs: true, legFlail: 1.0, wingSpread: 0 });
    } else {
      const whipP = invLerp(25.35, 26.55, t);
      const camPos = new THREE.Vector3(CLIMB_X, 1.38, -1.00);
      const fromUp = new THREE.Vector3(CLIMB_X, 1.72, -1.12);
      const toDown = new THREE.Vector3(0.32, 1.26, -0.34);
      camera.fov = 74;
      camera.near = 0.012;
      camera.updateProjectionMatrix();
      applyWhipPan(camera, camPos, fromUp, toDown, whipP, {
        up: new THREE.Vector3(0, 0, 1).lerp(new THREE.Vector3(0, 1, 0), smoothstep(0.2, 0.85, whipP)).normalize(),
        fovPunch: 8,
        rollKick: 0.18,
      });
      applyMicroShake(camera, t, 0.006, 20, 7);
      updateCockroachPovRig(povRig, { visible: true, t, antennaStiff: 1.0, showLegs: false, wingSpread: 0 });
    }
  }

  /* =========================================================================
   * SHOT 05 (26.96–35.40s) — True FPV: Cornered -> Veined Amber Wings Unfurl -> Zig-Zag Flight
   * ========================================================================= */
  else if (t < 35.40) {
    _lastAuditState = { shot: 'S05', propMode: 'flight', checkFaceGoldenZone: false, expectBlack: false };

    placeGelasOnCounter();
    attachSandalToRightHand(0.35, -0.15, 0.0);

    const wingUnfurl = easeOutBack(invLerp(30.45, 31.35, t));
    const flyP = invLerp(31.45, 35.40, t);

    const dimasStep = easeInOutCubic(flyP);
    const dX = lerp(0.34, 0.28, dimasStep);
    const dZ = lerp(-0.28, 0.18, dimasStep);
    masDimas.root.position.set(dX, 0, dZ);
    const wallYaw = Math.atan2(CLIMB_X - dX, -1.04 - dZ);
    masDimas.root.rotation.set(0, lerp(wallYaw, 0.12, dimasStep), 0);
    setMasDimasExpression(masDimas, flyP < 0.15 ? 'angry' : (flyP < 0.60 ? 'shock' : 'terror'), false);
    setMasDimasPose(masDimas, {
      torsoX: lerp(-0.06, -0.18, dimasStep),
      headX: lerp(-0.28, -0.58, dimasStep),
      rShoulderX: lerp(-1.82, -1.55, dimasStep),
      rShoulderZ: lerp(-0.22, 0.45, dimasStep),
      rElbowX: lerp(-0.28, -0.85, dimasStep),
      rGrip: 0.95,
      lShoulderX: lerp(-0.55, -1.25, dimasStep),
      lShoulderZ: lerp(-0.22, -0.55, dimasStep),
      lElbowX: -0.9,
      lGrip: 0.10,
    });

    if (t < 31.45) {
      const pushOut = smoothstep(30.45, 31.45, t);
      const camPos = new THREE.Vector3(CLIMB_X, lerp(1.32, 1.42, pushOut), lerp(-1.00, -0.84, pushOut));
      const camLook = new THREE.Vector3(0.34, lerp(1.30, 1.38, pushOut), -0.28);
      applyCameraPreset(camera, 'insect_ground', camPos, camLook, { fov: lerp(72, 78, pushOut) });
      applyMicroShake(camera, t, 0.005 + wingUnfurl * 0.010, 28, 8);
      updateCockroachPovRig(povRig, {
        visible: true,
        t,
        antennaStiff: 1.0,
        showLegs: false,
        wingSpread: wingUnfurl,
        wingBuzzFreq: 64,
      });
    } else {
      const zigX = CLIMB_X + Math.sin(flyP * Math.PI * 2.2) * 0.45 + flyP * 0.26;
      const flyY = 1.42 + Math.sin(flyP * Math.PI * 0.85) * 0.62 + flyP * 0.24;
      const flyZ = lerp(-0.84, 0.62, easeInOutCubic(flyP));
      const camPos = new THREE.Vector3(zigX, flyY, flyZ);

      const lookX = lerp(0.42, 0.28, flyP) + Math.cos(flyP * Math.PI * 2.4) * 0.30;
      const lookY = lerp(1.44, 1.28, flyP) + Math.sin(flyP * Math.PI * 3.0) * 0.16;
      const lookZ = lerp(-0.52, 0.18, flyP);
      applyCameraPreset(camera, 'aerial_erratic', camPos, new THREE.Vector3(lookX, lookY, lookZ), { fov: 78 });

      const bank = Math.sin(flyP * Math.PI * 2.6 + 0.4) * 0.44;
      applyDutchTilt(camera, bank);
      applyMicroShake(camera, t, 0.014, 16, 9);

      updateCockroachPovRig(povRig, {
        visible: true,
        t,
        antennaStiff: 0.9,
        showLegs: false,
        wingSpread: 1.0,
        wingBuzzFreq: 68,
      });
    }
  }

  /* =========================================================================
   * SHOT 06 (35.40–41.28s) — Fix #4: Screaming TERROR + Dropping SandalIjo + Raised 5-Finger Hands
   * ========================================================================= */
  else {
    const isHardBlack = t >= 41.15;
    _lastAuditState = {
      shot: 'S06',
      propMode: 'sandal_drop',
      checkFaceGoldenZone: !isHardBlack,
      expectBlack: isHardBlack,
    };

    placeGelasOnCounter();

    const diveP = invLerp(35.40, 41.12, t);
    masDimas.root.position.set(0.28, 0.0, 0.22);
    masDimas.root.rotation.set(0, 0.0, 0);
    setMasDimasExpression(masDimas, 'terror', false);

    // Wide-splayed terrified 5-finger hands flying up reflexively near head & shoulders!
    const handsUp = easeOutBack(invLerp(37.20, 38.45, t));
    const panicJitter = Math.sin(t * 28) * 0.03 * smoothstep(37.0, 40.5, t);

    setMasDimasPose(masDimas, {
      torsoX: lerp(-0.14, -0.18, easeOutCubic(diveP)),
      headX: lerp(-0.60, -0.48, easeOutCubic(diveP)) + panicJitter,
      headZ: Math.sin(t * 24) * 0.035,
      // Both arms bent sharply up so wide-splayed 5-finger palms clearly frame his panicked head!
      lShoulderX: lerp(-0.75, -1.52, handsUp),
      lShoulderZ: lerp(-0.22, -0.32, handsUp),
      lElbowX: lerp(-0.75, -1.85, handsUp),
      lGrip: 0.0, // wide-open terrified fingers!
      rShoulderX: lerp(-1.10, -1.58, handsUp),
      rShoulderZ: lerp(0.22, 0.34, handsUp),
      rElbowX: lerp(-0.60, -1.85, handsUp),
      rGrip: t < 37.65 ? 0.90 : 0.0, // fingers release green sandal in pure panic!
      lHipZ: -0.10,
      rHipZ: 0.10,
    });

    // Bright green SandalIjo visibly slips right out of his raised right hand & tumbles clearly inside #17 frame!
    if (t < 37.65) {
      attachSandalToRightHand(0.25, -0.25, 0.15);
    } else {
      scene.add(sandalHero);
      const dropDt = t - 37.65;
      // Drops right in front-right of his torso/chest so it is 100% unmistakably falling mid-air at #17 (t=38.45s)!
      const startX = 0.44;
      const startY = 1.48;
      const startZ = 0.46;
      const curY = Math.max(0.02, startY - 0.72 * dropDt * dropDt);
      sandalHero.position.set(startX - dropDt * 0.05, curY, startZ + dropDt * 0.02);
      if (curY > 0.025) {
        sandalHero.rotation.set(-0.85 + dropDt * 2.8, dropDt * 2.0, 0.45 + dropDt * 2.4);
      } else {
        sandalHero.rotation.set(-Math.PI / 2, 0, 0.65);
      }
    }

    const diveEase = easeInOutCubic(diveP);
    const camPos = new THREE.Vector3(
      0.28,
      lerp(2.28, 1.90, diveEase),
      lerp(0.68, 0.86, diveEase)
    );
    const camLook = new THREE.Vector3(
      0.28,
      lerp(1.22, 1.48, diveEase),
      lerp(0.22, 0.22, diveEase)
    );
    applyCameraPreset(camera, 'aerial_erratic', camPos, camLook, { fov: lerp(72, 56, diveEase) });
    applyDutchTilt(camera, Math.sin(t * 7.5) * 0.09 * (1 - diveEase * 0.75));
    applyMicroShake(camera, t, 0.007 * (1 - diveEase * 0.5), 22, 10);

    updateCockroachPovRig(povRig, {
      visible: !isHardBlack,
      t,
      antennaStiff: 1.0,
      showLegs: false,
      wingSpread: lerp(1.0, 0.62, diveEase),
      wingBuzzFreq: 72,
    });

    if (isHardBlack) {
      blackoutMesh.visible = true;
    }
  }
}

/* ======================== PUBLIC DETERMINISTIC CONTRACT ======================== */

window.renderFrame = function renderFrame(t) {
  updateSceneAtTime(t);
  scene.updateMatrixWorld(true);
  composer.render();
};

window.auditFrame = function auditFrame(t) {
  updateSceneAtTime(t);
  scene.updateMatrixWorld(true);

  const cam = camera.position;
  const wallClearance = Math.min(
    Math.abs(cam.x - (-1.55)),
    Math.abs(1.55 - cam.x),
    Math.abs(cam.z - (-1.145)),
    Math.abs(1.85 - cam.z),
    Math.abs(cam.y - 0.0),
    Math.abs(2.55 - cam.y)
  );

  const facePos = new THREE.Vector3();
  masDimas.faceCenterAnchor.getWorldPosition(facePos);
  const chinPos = facePos.clone().add(new THREE.Vector3(0, -0.15, 0));
  const faceScreen = worldToScreen(facePos, camera, 1080, 1920);
  const chinScreen = worldToScreen(chinPos, camera, 1080, 1920);

  let propClipping = null;
  if (sandalHero.parent === masDimas.rightHandSocket) {
    const sw = new THREE.Vector3();
    const tw = new THREE.Vector3();
    sandalHero.getWorldPosition(sw);
    masDimas.chestAnchor.getWorldPosition(tw);
    const dist = sw.distanceTo(tw);
    if (dist < 0.14) {
      propClipping = `Sandal too close to chest (${dist.toFixed(3)}m)`;
    }
  }

  return {
    shot: _lastAuditState.shot,
    cameraPos: [Number(cam.x.toFixed(3)), Number(cam.y.toFixed(3)), Number(cam.z.toFixed(3))],
    cameraWallClearance: Number(wallClearance.toFixed(3)),
    faceScreenX: Number(faceScreen.x.toFixed(1)),
    faceScreenY: Number(faceScreen.y.toFixed(1)),
    faceBottomY: Number(chinScreen.y.toFixed(1)),
    faceInGoldenHeroZone:
      faceScreen.inFront &&
      faceScreen.x >= 100 && faceScreen.x <= 900 &&
      faceScreen.y >= 260 && faceScreen.y <= 1250,
    propClipping,
  };
};

window.getEvents = function getEvents() {
  return [
    { t: 1.60, type: 'switch_click', gain: 0.95, pan: 0.25 },
    { t: 1.62, type: 'neon_hum', dur: 4.8, gain: 0.22, pan: 0.0 },
    { t: 8.95, type: 'sandal_whoosh', dur: 0.35, gain: 0.65, pan: 0.3 },
    { t: 12.10, type: 'sandal_whoosh_slow', dur: 1.9, gain: 0.78, pan: 0.0 },
    { t: 14.70, type: 'wet_smack', gain: 1.0, pan: -0.1 },
    { t: 15.10, type: 'skitter', dur: 5.5, gain: 0.75, pan: 0.0 },
    { t: 22.80, type: 'oil_slip', dur: 2.3, gain: 0.82, pan: 0.0 },
    { t: 25.80, type: 'sandal_whoosh', dur: 0.55, gain: 0.75, pan: 0.0 },
    { t: 30.65, type: 'wing_buzz', dur: 4.7, gain: 0.85, pan: 0.0 },
    { t: 35.45, type: 'wing_buzz', dur: 5.4, gain: 0.92, pan: 0.0 },
    { t: 37.90, type: 'sandal_drop', gain: 0.72, pan: 0.2 },
    { t: 41.12, type: 'hard_cut_hit', gain: 0.9, pan: 0.0 },
  ];
};

window.renderFrame(0.0);
studioTimer.update();
window.READY = true;
