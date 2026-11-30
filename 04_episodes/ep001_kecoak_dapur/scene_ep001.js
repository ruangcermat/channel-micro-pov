/**
 * 04_episodes/ep001_kecoak_dapur/scene_ep001.js
 * EP001 — "Tragedi Wastafel Jam 2 Pagi" (Pipeline v5.1 — Lightweight Asset-First Three.js Studio)
 *
 * Built 100% on ACC'd reusable studio assets:
 *   - Reusable Lived-In Kosan Kitchen Set (`core/sets/kitchen_kosan.js`)
 *   - Lightweight MPFB2 Mas Dimas GLB (`assets/mas_dimas/mas_dimas.glb` + `core/mas_dimas_glb.js`,
 *     23.4K tris, 163 bones, 52 ARKit morphTargets, palmar `hand_socket_R` sandal grip)
 *   - Procedural Hero Creatures/Props (`core/characters.js`: KecoakClay, CockroachPovRig, SandalIjo, GelasKosong)
 *
 * Synced millisecond-for-millisecond to cached Senandika 1-Take VO (`vo_timing_manifest.json`, 41.28s).
 * Purely deterministic `window.renderFrame(t)` (zero frame-to-frame state drift).
 */
import * as THREE from 'three';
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
  applyDutchTilt,
  worldToScreen,
} from '/03_pipeline/threejs_studio/core/camera_presets.js';
import { buildKosanKitchenSet } from '/03_pipeline/threejs_studio/core/sets/kitchen_kosan.js';
import { loadMasDimasGLB, attachSandalToRightHand } from '/03_pipeline/threejs_studio/core/mas_dimas_glb.js';
import {
  buildSandalHijau,
  buildGelasKosong,
  buildKecoakClay,
  updateKecoakClay,
  buildCockroachPovRig,
  updateCockroachPovRig,
} from '/03_pipeline/threejs_studio/core/characters.js';
import { unifyMaterial } from '/03_pipeline/threejs_studio/core/material_unifier.js';
import {
  createWindRibbonTexture,
  createNoodleBrothMaterial,
  createNoodleMaterial,
} from '/03_pipeline/threejs_studio/core/materials_clay.js';

/* ======================== ADAPTIVE PRO STORYBOARD METADATA (24 PANELS = 4 SHEETS x 6) ======================== */

window.EPISODE_META = {
  id: 'ep001',
  title: 'Tragedi Wastafel Jam 2 Pagi',
  pipelineVersion: '5.1',
  duration: 41.28,
  fps: 30,
  panelsPerSheet: 6,
  styleFrameTime: 11.20,
  storyboardKeyframes: [
    // SHEET 1 — SCENE 01 (HOOK WASTAFEL) & SCENE 02 OPENING
    {
      panel: 1, t: 0.45, shot: 'SCENE 01',
      vo: '"Jam dua pagi..."',
      action: 'Dapur biru malam 02:00 gelap. Mas Dimas baru masuk dari pintu kayu tertutup sambil bawa gelas kosong di tangan kiri; tangan kanan menjangkau saklar Broco. Antena kecoak rileks di mangkok mi wastafel.',
      camera: 'insect_ground (True FPV) dari dalam mangkok mi wastafel mendongak ke pintu, saklar Broco & jam 02:00 | FOV 68°',
      audio: 'SFX: room_tone_night.wav (dengung kulkas + jangkrik) | BGM: sneaky_night (-22 dB)',
    },
    {
      panel: 2, t: 1.68, shot: 'SCENE 01',
      vo: '"...lampu dapur nyala."',
      action: 'Jari kanan Mas Dimas klik saklar Broco -> lampu plafon MENYALA seketika! Cahaya hangat menyinari dapur & jam 02:00; kedua antena kecoak langsung menegang kaku.',
      camera: 'insect_ground (True FPV) micro-jolt kaget dari mangkok mi ke arah saklar & Mas Dimas | FOV 67°',
      audio: 'SFX: light_switch.wav (klik @1.60s) + dengung lampu ON | BGM: sneaky_night (-22 dB)',
    },
    {
      panel: 3, t: 4.25, shot: 'SCENE 01',
      vo: '"Apesnya, kamu kecoak yang kepergok..."',
      action: 'Mas Dimas menoleh penuh ke wastafel dengan ekspresi ARKit SHOCK (mata melotot, mulut kaget, kaus "JADI APA" tajam di Golden Hero Zone), tangan kiri pegang gelas kosong.',
      camera: 'insect_ground (True FPV) dari bibir mangkok mi mendongak ke wajah shock Mas Dimas + jam 02:00 | FOV 64°',
      audio: 'SFX: stinger kaget lembut + room_tone_night | BGM: sneaky_night (-22 dB)',
      subtitleSim: 'KAMU KECOAK YANG KEPERGOK',
    },
    {
      panel: 4, t: 6.20, shot: 'SCENE 01',
      vo: '"...jilatin sisa mi di wastafel."',
      action: 'Tatapan Mas Dimas terkunci tajam ke mangkok mi di wastafel, bahu condong maju bersiap bertindak; antena kecoak bergetar waspada di atas mi keriting.',
      camera: 'insect_ground (True FPV) push-in tipis ke Mas Dimas yang mulai melangkah mendekat | FOV 62°',
      audio: 'SFX: scurry_ticks.wav halus (antena/kaki tegang) | BGM: ritme naik tipis',
    },
    {
      panel: 5, t: 7.80, shot: 'SCENE 02',
      vo: '"Mas kosan niatnya ambil minum..."',
      action: 'Cutaway makro di belakang KecoakClay (dalam mangkok mi wastafel). Mas Dimas menaruh gelas kosong dari tangan kiri ke meja dapur dekat wastafel, mata mulai kesal.',
      camera: 'Macro Cutaway di belakang cerci KecoakClay memandang meja dapur & Mas Dimas | FOV 56°',
      audio: 'SFX: clink gelas ditaruh di meja keramik | BGM: sneaky_night (-22 dB)',
    },
    {
      panel: 6, t: 9.35, shot: 'SCENE 02',
      vo: '"...eh malah nyamber sandal ijo!"',
      action: 'Mas Dimas membungkuk cepat ke rak sandal rendah di kanan dekat pintu kayu, menyambar SandalIjo masuk ke telapak tangan kanan (hand_socket_R); ekspresi ARKit ANGRY.',
      camera: 'Macro Cutaway pan kanan mengikuti Mas Dimas menyambar SandalIjo di lantai y=0 | FOV 58°',
      audio: 'SFX: foley seretan karet sandal + whoosh ambil cepat | BGM: tegang naik',
    },

    // SHEET 2 — SCENE 02 WIND CERCI & SCENE 03 SLAM + 90° VERTICAL SPRINT
    {
      panel: 7, t: 11.20, shot: 'SCENE 02',
      vo: '"Tapi santai, dua sensor angin..."',
      action: 'Hero pose! Mas Dimas kembali di depan wastafel, tangan kanan terangkat tinggi memegang SandalIjo di sisi dalam telapak (palm, sol putih menghadap depan-bawah siap mengeplak), wajah ANGRY tajam.',
      camera: 'Macro Cutaway low-angle di belakang cerci KecoakClay mendongak dramatis ke sandal terangkat | FOV 58°',
      audio: 'SFX: tension riser halus + room_tone_night | BGM: tegang (-22 dB)',
      subtitleSim: 'DUA SENSOR ANGIN',
    },
    {
      panel: 8, t: 13.60, shot: 'SCENE 02',
      vo: '"...di pantatmu udah nangkep ayunannya."',
      action: 'Bullet-time slow-mo! Mas Dimas mulai mengayun SandalIjo turun; pita angin cyan melengkung semi-transparan menyapu deras dari sandal langsung membengkokkan 2 sensor cerci belakang KecoakClay.',
      camera: 'Macro ECU Cutaway fokus pada 2 cerci KecoakClay & sapuan pita angin cyan | FOV 52°',
      audio: 'SFX: sandal_whoosh.wav (slow-mo swoosh angin) | BGM: ducking dramatis',
    },
    {
      panel: 9, t: 14.92, shot: 'SCENE 03',
      vo: '"Lebih cepat dari kedipan mata..."',
      action: 'True FPV! SandalIjo raksasa menghantam keras mangkok mi di dalam wastafel stainless — cipratan kuah kuning & potongan mi keriting berhamburan di udara saat kecoak melompat kabur!',
      camera: 'insect_ground (True FPV) evasive leap keluar dari bibir mangkok menjauhi hantaman sandal | FOV 72°',
      audio: 'SFX: sandal_slap.wav (PLAK! keras) + splash kuah mi | BGM: chase tempo cepat!',
    },
    {
      panel: 10, t: 16.55, shot: 'SCENE 03',
      vo: '"...kakimu ngebut manjat tembok."',
      action: 'Transisi 90° vertikal! Kaki depan kecoak menjejak dinding keramik putih bernat di atas wastafel, mulai ngebut manjat vertikal lurus meninggalkan wastafel & keran.',
      camera: 'insect_ground (True FPV) pitch-up 90° menempel dinding keramik putih + micro-shake tinggi | FOV 74°',
      audio: 'SFX: scurry_ticks.wav cepat intens | BGM: chase penuh (-22 dB)',
    },
    {
      panel: 11, t: 18.60, shot: 'SCENE 03',
      vo: '"Buat ukuranmu, setara..."',
      action: 'Sprint vertikal kencang! Garis speed streaks radial aktif di tepi layar, kaki POV mengayuh ngebut, bercak minyak kuning glossy & rak piring gantung mulai mendekat di atas.',
      camera: 'insect_ground (True FPV) high-speed vertical climb | FOV 78° warp speed',
      audio: 'SFX: scurry_ticks.wav + wind rush cepat | BGM: chase intens',
    },
    {
      panel: 12, t: 20.15, shot: 'SCENE 03',
      vo: '"...tiga ratus kilometer per jam!"',
      action: 'Puncak kecepatan sprint 90°! Speed streaks maksimal, dinding keramik bernat melesat di sisi lensa, celah gelap rak piring logam & deretan piring warna-warni sudah tepat di ujung atas.',
      camera: 'insect_ground (True FPV) puncak sprint vertikal 90° | FOV 80° dinamis',
      audio: 'SFX: high-speed whoosh + scurry_ticks.wav | BGM: klimaks tempo',
      subtitleSim: '300 KILOMETER PER JAM!',
    },

    // SHEET 3 — SCENE 04 OIL SLIP + WHIP-TILT & SCENE 05 WING UNFURL
    {
      panel: 13, t: 21.60, shot: 'SCENE 04',
      vo: '"Celah rak tinggal sejengkal..."',
      action: 'Celah gelap tipis 2.4 cm di bawah rel rak piring gantung logam sudah tepat sejengkal di tepi atas frame; kaki depan kecoak hampir meraihnya.',
      camera: 'insect_ground (True FPV) perlambatan dramatis menatap celah tipis rak piring di atas | FOV 68°',
      audio: 'SFX: heartbeat tension + scurry melambat | BGM: menegang',
    },
    {
      panel: 14, t: 23.60, shot: 'SCENE 04',
      vo: '"...sialnya keramiknya licin minyak!"',
      action: 'Bercak minyak goreng kuning glossy + tetesan minyak 3D mendominasi tengah keramik! Kaki kecoak kehilangan traksi dan mulai terpeleset miring di atas genangan minyak.',
      camera: 'insect_ground (True FPV) slip-tilt miring (Dutch tilt +18°) di tengah noda minyak | FOV 70°',
      audio: 'SFX: selip licin + record-scratch ringan | BGM: drop tegang',
    },
    {
      panel: 15, t: 25.15, shot: 'SCENE 04',
      vo: '"Kakimu selip..."',
      action: 'Kaki depan kecoak meronta-ronta (flailing) di tepi lensa sambil melorot mundur di keramik licin minyak; antena bergetar panik tak terkendali.',
      camera: 'insect_ground (True FPV) oleng kiri-kanan (Dutch tilt -22°) melorot turun | FOV 72°',
      audio: 'SFX: scurry_ticks.wav panik tak beraturan | BGM: tegang naik',
    },
    {
      panel: 16, t: 26.45, shot: 'SCENE 04',
      vo: '"...sandalnya udah nyusul naik."',
      action: 'WHIP-TILT KE BAWAH! Kamera menoleh cepat menatap ke bawah — Mas Dimas (ARKit ANGRY ekstrem) mengayunkan SandalIjo melesat naik mendekati dinding keramik!',
      camera: 'Whip-Tilt Down cepat dari keramik berminyak menatap Mas Dimas & SandalIjo dari bawah | FOV 74°',
      audio: 'SFX: sandal_whoosh.wav keras naik + sub-bass boom | BGM: menanjak',
    },
    {
      panel: 17, t: 28.20, shot: 'SCENE 05',
      vo: '"Kepepet. Sisa satu jurus terlarang..."',
      action: 'Terpojok di dinding keramik saat SandalIjo makin dekat — momen hening tegang, antena merapat ke belakang bersiap mengambil keputusan nekat.',
      camera: 'insect_ground (True FPV) freeze tension menatap bayangan sandal & Mas Dimas di bawah | FOV 66°',
      audio: 'SFX: silence beat dramatis + low sub-hum | BGM: pause 0.6s',
    },
    {
      panel: 18, t: 30.95, shot: 'SCENE 05',
      vo: '"...buka sayap."',
      action: 'JURUS TERLARANG! Dua sayap dalam kecoak amber semi-transparan berurat terbuka lebar dramatis di kiri-kanan foreground lensa dan mulai bergetar kencang!',
      camera: 'Transisi insect_ground -> aerial_erratic push-out lepas landas dari dinding | FOV 74°',
      audio: 'SFX: wing_buzz.wav (BZZZZT! ledakan dengung sayap!) | BGM: meledak!',
      subtitleSim: 'BUKA SAYAP.',
    },

    // SHEET 4 — SCENE 05 CHAOTIC FLIGHT & SCENE 06 NOSEDIVE + TERROR PAYOFF + CUT TO BLACK
    {
      panel: 19, t: 32.60, shot: 'SCENE 05',
      vo: '"Aslinya kamu juga panik, nggak bisa nyetir..."',
      action: 'Terbang zig-zag kacau lepas kendali! Sayap bergetar cepat di tepi layar, kamera melesat miring melintasi atas dapur dekat lampu plafon & rak piring; Mas Dimas di bawah mulai panik.',
      camera: 'aerial_erratic (True FPV) banking kiri tajam (Dutch tilt -28°) | FOV 78°',
      audio: 'SFX: wing_buzz.wav Doppler bergetar cepat | BGM: chaos cepat!',
    },
    {
      panel: 20, t: 34.65, shot: 'SCENE 05',
      vo: '"...cuma meluncur ngawur."',
      action: 'Meluncur miring ngawur ke sisi kanan-atas ruangan dekat pintu kayu/jam 02:00 sebelum berbelok tajam menukik ke arah Mas Dimas yang mundur ketakutan.',
      camera: 'aerial_erratic (True FPV) banking kanan liar (Dutch tilt +30°) | FOV 80°',
      audio: 'SFX: wing_buzz.wav keras melesat + whoosh udara | BGM: chaos puncak!',
    },
    {
      panel: 21, t: 36.40, shot: 'SCENE 06',
      vo: '"Masalahnya, di bawah persis..."',
      action: 'BIRD\'S-EYE NOSEDIVE! Kamera menukik tajam dari atas lurus mengarah ke tubuh Mas Dimas yang nyeker di keramik — wajah Mas Dimas meledak jadi ARKit TERROR ekstrem!',
      camera: 'aerial_erratic Bird\'s-Eye Nosedive menukik lurus ke bawah menuju Mas Dimas | FOV 72°',
      audio: 'SFX: wing_buzz.wav makin nyaring + gasp_terror.wav mulai | BGM: riser tajam',
    },
    {
      panel: 22, t: 38.05, shot: 'SCENE 06',
      vo: '"...ada muka dia."',
      action: 'Mid-nosedive! SandalIjo terlepas & jatuh jelas dari genggaman tangan kanan Mas Dimas (melayang turun di udara!), kedua tangannya terangkat panik membela diri, mulut teriak lebar (TERROR).',
      camera: 'aerial_erratic Fast Nosedive mendekat cepat ke dada & wajah terror Mas Dimas | FOV 68°',
      audio: 'SFX: wing_buzz.wav maks + sandal jatuh + gasp_terror.wav | BGM: cut!',
    },
    {
      panel: 23, t: 39.75, shot: 'SCENE 06',
      vo: '"Maaf ya, bang."',
      action: 'KLIMAX ECU TERROR! Wajah panik ekstrem Mas Dimas (ARKit TERROR: mata melotot, alis naik panik, mulut teriak lebar, lidah tertarik masuk) tepat di Golden Hero Zone, aman di atas subtitle MarginV=380!',
      camera: 'aerial_erratic ECU Nosedive impact tepat di depan wajah Mas Dimas | FOV 64°',
      audio: 'SFX: wing_buzz.wav puncak -> perfectly cut gasp! | BGM: OFF',
      subtitleSim: 'MAAF YA, BANG.',
    },
    {
      panel: 24, t: 41.20, shot: 'SCENE 06',
      vo: '[HARD CUT TO BLACK — PAYOFF]',
      action: 'HARD CUT TO BLACK tepat saat kecoak menabrak layar (40.45s–41.28s) untuk efek komedi perfectly cut ending.',
      camera: 'Hard Cut to Black (sengaja hitam penuh sebagai punchline penutup)',
      audio: 'SFX: impact thud pendek @40.45s -> cut silence hingga 41.28s | BGM: OFF',
      isCutToBlack: true,
    },
  ],
};

/* ======================== RENDERER & SCENE SETUP (THREE.JS r186) ======================== */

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
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, WIDTH / HEIGHT, 0.015, 30);
scene.add(camera);

/* ======================== LOAD ACC'D REUSABLE ASSETS ======================== */

const kitchen = await buildKosanKitchenSet(scene, renderer);
const masDimas = await loadMasDimasGLB('/03_pipeline/threejs_studio/assets/mas_dimas', { targetHeight: 1.65 });
scene.add(masDimas.root);

// 1. Handheld SandalIjo (strictly parented inside Mas Dimas's RIGHT PALM `hand_socket_R`!)
const sandalInHand = buildSandalHijau();
unifyMaterial(sandalInHand, { minRoughness: 0.58, maxRoughness: 0.72, maxMetalness: 0.05 });
const sandalHandHolder = attachSandalToRightHand(masDimas, sandalInHand);
sandalHandHolder.visible = false;

// 2. Dynamic World SandalIjo (for Shot 03 bowl slam close-up, Shot 04 rising threat, Shot 06 dropped sandal falling!)
const sandalWorld = buildSandalHijau();
unifyMaterial(sandalWorld, { minRoughness: 0.58, maxRoughness: 0.72, maxMetalness: 0.05 });
sandalWorld.visible = false;
scene.add(sandalWorld);

// 3. Empty Glass (`GelasKosong`) — crisp translucent rim highlight so it reads clearly at 270x480!
function boostGlassReadability(g) {
  g.traverse((o) => {
    if (o.isMesh && o.material) {
      o.material = o.material.clone();
      o.material.color = new THREE.Color('#DDF4FF');
      o.material.opacity = 0.68;
      o.material.roughness = 0.14;
      o.material.emissive = new THREE.Color('#60A5FA');
      o.material.emissiveIntensity = 0.14;
    }
  });
  // Crisp frosted rim ring + water shimmer disk inside base so glass silhouette pops!
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.0032, 8, 24),
    new THREE.MeshStandardMaterial({ color: '#F0F9FF', roughness: 0.15, emissive: '#BAE6FD', emissiveIntensity: 0.25 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.105;
  g.add(rim);
  return g;
}

const gelasInHand = boostGlassReadability(buildGelasKosong());
const invScale = 1.0 / masDimas.model.scale.x;
gelasInHand.scale.setScalar(invScale * 1.24);
gelasInHand.position.set(0.020, 0.055, 0.010);
gelasInHand.rotation.set(0.18, 0, -0.18);
masDimas.hand_socket_L.add(gelasInHand);

const gelasCounter = boostGlassReadability(buildGelasKosong());
gelasCounter.scale.setScalar(1.24);
gelasCounter.position.set(0.56, kitchen.counterY, -0.78);
gelasCounter.visible = false;
scene.add(gelasCounter);

// 4. Stylized KecoakClay (for Shot 02 Macro Cerci Cutaway inside stainless sink noodle bowl)
const kecoak = buildKecoakClay();
unifyMaterial(kecoak.root, { minRoughness: 0.52, maxRoughness: 0.68, maxMetalness: 0.08 });
kecoak.root.scale.setScalar(0.88);
kecoak.root.position.set(kitchen.bowlPos.x + 0.008, kitchen.bowlPos.y + 0.074, kitchen.bowlPos.z + 0.014);
kecoak.root.rotation.set(-0.14, 0.62, 0);
kecoak.root.visible = false;
scene.add(kecoak.root);

// 5. True First-Person Cockroach Foreground Rig (antennae, scrambling front legs, veined amber wings!)
const povRig = buildCockroachPovRig();
povRig.rig.visible = false;
camera.add(povRig.rig);

// 6. VFX: Bold Stylized Curved Translucent Cyan Wind Ribbons (Shot 02 Cerci Wind Detection!)
const windGroup = new THREE.Group();
windGroup.name = 'CerciWindRibbons';
const windTex = createWindRibbonTexture();
const windMat = new THREE.MeshBasicMaterial({
  map: windTex,
  color: '#00E5FF',
  transparent: true,
  opacity: 0.88,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const windCoreMat = new THREE.MeshBasicMaterial({
  color: '#E0FCFF',
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
});
const windRibbons = [];
for (let i = 0; i < 6; i++) {
  const spreadX = (i - 2.5) * 0.044;
  const spreadY = (i % 2 === 0 ? 0.028 : -0.020);
  // Sweeping gracefully DOWN from the raised green SandalIjo toward KecoakClay's rear cerci inside the bowl!
  const pts = [
    new THREE.Vector3(kitchen.bowlPos.x + 0.16 + spreadX * 1.4, kitchen.bowlPos.y + 0.52 + spreadY, kitchen.bowlPos.z + 0.48),
    new THREE.Vector3(kitchen.bowlPos.x + 0.12 + spreadX * 1.0, kitchen.bowlPos.y + 0.34 + spreadY, kitchen.bowlPos.z + 0.28),
    new THREE.Vector3(kitchen.bowlPos.x + 0.05 + spreadX * 0.5, kitchen.bowlPos.y + 0.17 + spreadY * 0.5, kitchen.bowlPos.z + 0.10),
    new THREE.Vector3(kitchen.bowlPos.x - 0.02 + spreadX * 0.18, kitchen.bowlPos.y + 0.095, kitchen.bowlPos.z + 0.00),
    new THREE.Vector3(kitchen.bowlPos.x - 0.09 + spreadX * 0.15, kitchen.bowlPos.y + 0.075, kitchen.bowlPos.z - 0.07),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const outer = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.010 + (i % 2) * 0.003, 8, false), windMat);
  const core = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.0038, 6, false), windCoreMat);
  windGroup.add(outer, core);
  windRibbons.push(outer, core);
}
// Subtle cyan radar-ring pulse right at KecoakClay's rear cerci sensors!
const cerciRingMat = new THREE.MeshBasicMaterial({
  color: '#22D3EE',
  transparent: true,
  opacity: 0.78,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const cerciRing = new THREE.Mesh(new THREE.RingGeometry(0.022, 0.030, 24), cerciRingMat);
cerciRing.position.set(kitchen.bowlPos.x - 0.032, kitchen.bowlPos.y + 0.096, kitchen.bowlPos.z - 0.022);
cerciRing.rotation.set(0.35, 0.55, 0);
windGroup.add(cerciRing);
windGroup.visible = false;
scene.add(windGroup);

// 7. VFX: Bold Broth & Curly Noodle Splash Particles (Shot 03 Sandal Slam @14.54–15.80s)
const splashGroup = new THREE.Group();
const splashBrothMat = createNoodleBrothMaterial();
const splashNoodleMat = createNoodleMaterial();
const splashRand = mulberry32(9901);
const splashDrops = [];
for (let i = 0; i < 34; i++) {
  const isNoodle = i < 12;
  const mesh = isNoodle
    ? new THREE.Mesh(new THREE.TorusGeometry(0.024 + splashRand() * 0.010, 0.0052, 7, 14, Math.PI * 1.35), splashNoodleMat)
    : new THREE.Mesh(new THREE.SphereGeometry(0.012 + splashRand() * 0.016, 10, 10), splashBrothMat);
  const ang = splashRand() * Math.PI * 2;
  const spd = 0.55 + splashRand() * 0.95;
  const vy = 0.95 + splashRand() * 1.25;
  splashDrops.push({ mesh, vx: Math.cos(ang) * spd, vy, vz: Math.sin(ang) * spd, rx: splashRand() * 9, ry: splashRand() * 9 });
  splashGroup.add(mesh);
}
splashGroup.visible = false;
scene.add(splashGroup);

// 8. VFX: Crisp Radial Speed Streaks (Shot 03 300 km/h Vertical Ceramic Sprint!)
const speedGroup = new THREE.Group();
const streakMat = new THREE.MeshBasicMaterial({
  color: '#E0F7FF',
  transparent: true,
  opacity: 0.78,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const speedStreaks = [];
const sr = mulberry32(7712);
for (let i = 0; i < 30; i++) {
  const ang = (i / 30) * Math.PI * 2 + (sr() - 0.5) * 0.12;
  const rad = 0.115 + sr() * 0.095;
  const len = 0.14 + sr() * 0.14;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.0055, len), streakMat);
  m.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, -0.32);
  m.rotation.z = ang + Math.PI / 2;
  speedGroup.add(m);
  speedStreaks.push({ m, ang, rad, phase: sr() });
}
speedGroup.visible = false;
camera.add(speedGroup);

// 9. Cut-To-Black Fullscreen Occluder Plane (Shot 06 Hard-Cut Payoff @40.45–41.28s)
const blackScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(4, 4),
  new THREE.MeshBasicMaterial({ color: '#000000', depthTest: false, depthWrite: false })
);
blackScreen.position.set(0, 0, -0.10);
blackScreen.renderOrder = 9999;
blackScreen.visible = false;
camera.add(blackScreen);

/* ======================== DETERMINISTIC FULL-EPISODE CHOREOGRAPHY (`window.renderFrame(t)`) ======================== */

const B = kitchen.bowlPos;     // Instant noodle bowl inside stainless sink: (0.14, 0.733, -1.09)
const OIL = kitchen.oilPatchPos; // Glossy yellow oil splatter on ceramic wall: (0.16, 1.54, -1.439)

function updateSceneAt(t) {
  const time = clamp(t, 0, 41.28);

  // Reset dynamic flags cleanly every frame (100% deterministic!)
  blackScreen.visible = false;
  masDimas.root.visible = true;
  if (kitchen.root) kitchen.root.visible = true;
  kecoak.root.visible = false;
  windGroup.visible = false;
  splashGroup.visible = false;
  speedGroup.visible = false;
  sandalHandHolder.visible = false;
  sandalWorld.visible = false;
  gelasInHand.visible = false;
  gelasCounter.visible = false;
  kitchen.floorSandals[0].visible = true;
  kitchen.floorSandals[1].visible = true;
  updateCockroachPovRig(povRig, { visible: false });

  // Reset camera up vector cleanly
  camera.up.set(0, 1, 0);

  // -------------------------------------------------------------------------
  // LIGHTING STATE: Deep Midnight 02:00 (0.00-1.59s) -> Crisp Neon ON (>=1.60s)
  // -------------------------------------------------------------------------
  const lightOn = time < 1.60 ? 0.0 : smoothstep(1.60, 1.66, time);
  kitchen.setLightState(lightOn);

  // -------------------------------------------------------------------------
  // SCENE 01 (0.00 - 6.83s): True FPV Inside Noodle Bowl in Stainless Sink
  // -------------------------------------------------------------------------
  if (time < 6.83) {
    const pTurn = smoothstep(2.05, 4.10, time);
    const pStep = smoothstep(4.60, 6.60, time);

    // Mas Dimas stands right by the Broco switch (1.78, 1.24, -0.44), clicks it @1.60s, then turns in SHOCK!
    const mdX = lerp(1.36, 0.96, easeInOutCubic(pTurn) * 0.65 + pStep * 0.35);
    const mdZ = lerp(-0.08, -0.02, pStep);
    const mdYaw = lerp(-2.22, -2.38, easeInOutCubic(pTurn));
    masDimas.root.position.set(mdX, 0.0, mdZ);
    masDimas.root.rotation.set(0, mdYaw, 0);

    // Expression transition: calm sleepy (0..1.75s) -> shock (1.75..6.83s)
    masDimas.setExpression(time < 1.78 ? 'calm' : 'shock');

    // Right arm extends cleanly sideways-forward onto Broco switch plate (1.78, 1.24, -0.44) @1.60s!
    const reach = time < 2.35 ? smoothstep(0.25, 1.56, time) * (1 - smoothstep(1.75, 2.35, time)) : 0;
    const shockArm = smoothstep(2.3, 3.8, time);
    masDimas.setPose({
      torsoX: lerp(0.02, 0.08, pStep),
      torsoY: lerp(-0.14, -0.10, pTurn),
      headX: lerp(0.04, 0.14, pTurn) + pStep * 0.06,
      headY: lerp(-0.22, -0.14, pTurn),
      rShoulderX: lerp(-0.20, -0.26, reach) + shockArm * -0.24,
      rShoulderY: lerp(0.05, -0.12, reach),
      rShoulderZ: lerp(0.32, -0.32, reach) + shockArm * 0.08,
      rElbowX: lerp(-0.30, -0.20, reach) - shockArm * 0.38,
      gripRight: 0.0,
      // Left hand clearly holds empty glass (`GelasKosong`) in front of chest!
      lShoulderX: -0.58,
      lShoulderY: -0.22,
      lShoulderZ: -0.22,
      lElbowX: -0.82,
      gripLeft: 0.85,
    });
    gelasInHand.visible = true;

    // Face bounce illuminated cleanly from sink side
    kitchen.faceBounce.position.set(0.50, 1.30, -0.52);

    // True FPV inside instant noodle bowl looking up at Mas Dimas + Broco switch + closed door + 02:00 clock!
    const shockZoom = smoothstep(2.4, 6.5, time);
    const camPos = new THREE.Vector3(B.x - 0.02, B.y + 0.118, B.z - 0.02);
    const lookTgt = new THREE.Vector3(
      lerp(1.30, 1.06, shockZoom),
      lerp(1.34, 1.32, shockZoom),
      lerp(-0.24, -0.06, shockZoom)
    );
    camera.fov = lerp(68, 62, shockZoom);
    camera.updateProjectionMatrix();
    camera.position.copy(camPos);
    camera.lookAt(lookTgt);
    applyMicroShake(camera, time, time >= 1.60 && time < 1.95 ? 0.012 : 0.0025, 18);

    updateCockroachPovRig(povRig, {
      visible: true,
      t: time,
      antennaStiff: smoothstep(1.58, 1.85, time),
      showLegs: false,
      wingSpread: 0.0,
    });
  }

  // -------------------------------------------------------------------------
  // SCENE 02 (6.83 - 14.54s): Macro Cutaway Behind KecoakClay Cerci
  //   Sets glass on counter -> snatches SandalIjo near door -> angry raise -> curved cyan wind to cerci!
  // -------------------------------------------------------------------------
  else if (time < 14.54) {
    kecoak.root.visible = true;
    const isWindBeat = time >= 12.20;
    const windAmt = smoothstep(12.20, 13.80, time);

    updateKecoakClay(kecoak, {
      t: time,
      alert: 0.95,
      cerciBend: windAmt,
      wingSpread: 0.0,
    });

    // Sub-beats inside Shot 02:
    //   6.83-8.45s: Mas Dimas sets drinking glass down onto counter (`0.56, 0.85, -0.78`)
    //   8.45-10.15s: Steps right & bends to snatch SandalIjo from low sandal rack near door
    //   10.15-12.20s: Returns near sink & raises SandalIjo HIGH inside frame in right palm (ANGRY!)
    //   12.20-14.54s: Slow-mo downswing with bold curved cyan wind ribbons hitting cerci!
    if (time < 8.45) {
      const pSet = smoothstep(6.83, 7.95, time);
      masDimas.root.position.set(lerp(0.86, 0.72, pSet), 0.0, lerp(-0.02, -0.14, pSet));
      masDimas.root.rotation.set(0, lerp(-2.38, -2.62, pSet), 0);
      masDimas.setExpression(time < 7.5 ? 'shock' : 'angry');
      masDimas.setPose({
        torsoX: lerp(0.08, 0.18, pSet),
        headX: 0.18,
        headY: -0.12,
        // Left arm reaches forward-down placing the bright glass right onto the counter!
        lShoulderX: lerp(-0.55, -0.88, pSet),
        lShoulderY: -0.28,
        lShoulderZ: -0.12,
        lElbowX: lerp(-0.78, -0.22, pSet),
        gripLeft: pSet < 0.86 ? 0.85 : 0.0,
        rShoulderX: -0.22,
        rShoulderZ: 0.30,
        rElbowX: -0.35,
      });
      // At Panel #05 (t=7.80s, pSet~0.88), glass sits gleaming right on the counter under his left hand!
      gelasInHand.visible = pSet < 0.78;
      gelasCounter.visible = pSet >= 0.78;
    } else if (time < 10.15) {
      // Snatches green sandal from low sandal rack near door (`X ~ 1.18, Z ~ 0.68`)
      const pGrab = smoothstep(8.45, 9.35, time);
      const pRise = smoothstep(9.35, 10.15, time);
      const bend = pGrab * (1 - pRise * 0.80);
      masDimas.root.position.set(lerp(0.72, 0.94, pGrab), 0.0, lerp(-0.14, 0.34, pGrab));
      // Angled 3/4 toward camera so his right hand snatching SandalIjo is clearly visible on camera side!
      masDimas.root.rotation.set(0, lerp(-2.62, -1.78, pGrab), 0);
      masDimas.setExpression('angry');
      masDimas.setPose({
        torsoX: bend * 0.56,
        torsoY: -0.14,
        headX: 0.24,
        rShoulderX: lerp(-0.25, -0.92, bend) - pRise * 0.45,
        rShoulderY: 0.48,
        rShoulderZ: 0.06,
        rElbowX: lerp(-0.30, -0.28, bend) - pRise * 0.40,
        gripRight: time >= 9.20 ? 0.95 : 0.25,
        lShoulderX: -0.18,
        lShoulderZ: -0.32,
        lElbowX: -0.35,
        lHipX: -bend * 0.22,
        lKneeX: bend * 0.38,
        rHipX: -bend * 0.22,
        rKneeX: bend * 0.38,
      });
      gelasCounter.visible = true;
      const snatched = time >= 9.20;
      sandalHandHolder.visible = snatched;
      kitchen.floorSandals[0].visible = !snatched;
    } else {
      // Hero Angry Raise (10.15-12.20s) -> Slow-Mo Downswing + Curved Cyan Wind Ribbons (12.20-14.54s)
      const pStepBack = smoothstep(10.15, 11.10, time);
      const pRaise = smoothstep(10.20, 11.20, time);
      const pSwing = smoothstep(12.25, 14.35, time);

      masDimas.root.position.set(lerp(0.94, 0.60, pStepBack), 0.0, lerp(0.34, 0.02, pStepBack));
      masDimas.root.rotation.set(0, lerp(-1.78, -2.42, pStepBack), 0);
      masDimas.setExpression('angry');
      masDimas.setPose({
        torsoX: lerp(0.04, 0.22, pSwing),
        torsoY: lerp(-0.18, 0.16, pSwing),
        headX: lerp(0.14, 0.24, pSwing),
        headY: -0.06,
        // `rShoulderY: +0.72` swings right arm FORWARD-INWARD so green SandalIjo stays 100% INSIDE the 9:16 portrait frame!
        rShoulderX: lerp(-0.85, -1.52, easeOutCubic(pRaise)) + pSwing * 0.68,
        rShoulderY: lerp(0.45, 0.78, easeOutCubic(pRaise)) + pSwing * 0.12,
        rShoulderZ: lerp(-0.08, -0.44, easeOutCubic(pRaise)) + pSwing * 0.28,
        rElbowX: lerp(-0.55, -0.78, pRaise) + pSwing * 0.36,
        rWristZ: -0.14,
        gripRight: 0.95,
        lShoulderX: -0.25,
        lShoulderZ: -0.34,
        lElbowX: -0.48,
      });
      gelasCounter.visible = true;
      sandalHandHolder.visible = true;
      kitchen.floorSandals[0].visible = false;

      if (isWindBeat) {
        windGroup.visible = true;
        windTex.offset.x = -(time * 2.4) % 1;
        const pulse = 0.72 + 0.28 * Math.sin(clamp(invLerp(12.20, 14.50, time), 0, 1) * Math.PI);
        windMat.opacity = 0.86 * pulse;
        windCoreMat.opacity = 0.75 * pulse;
        cerciRing.scale.setScalar(0.85 + 0.35 * ((time * 3.0) % 1));
      }
    }

    kitchen.faceBounce.position.set(0.22, 1.32, -0.68);

    // Macro Cutaway camera behind KecoakClay in sink
    if (time < 8.45) {
      // Panel #05: Clearly shows KecoakClay in sink bowl (bottom-left) + glass placed on counter + Mas Dimas!
      camera.fov = 60;
      camera.updateProjectionMatrix();
      camera.position.set(-0.06, 1.00, -1.26);
      camera.lookAt(0.56, 1.06, -0.42);
    } else if (time < 10.15) {
      // Panel #06: Pan right tracking Mas Dimas snatching green SandalIjo from sandal rack!
      const pPan = smoothstep(8.45, 9.35, time);
      camera.fov = lerp(60, 62, pPan);
      camera.updateProjectionMatrix();
      camera.position.set(lerp(-0.06, 0.02, pPan), lerp(1.00, 1.08, pPan), lerp(-1.26, -1.14, pPan));
      camera.lookAt(lerp(0.56, 0.98, pPan), lerp(1.06, 0.74, pPan), lerp(-0.42, 0.30, pPan));
    } else if (time < 12.25) {
      // Panel #07: Hero low-angle behind KecoakClay looking up at Mas Dimas + HIGH-RAISED GREEN SANDAL inside frame!
      camera.fov = 62;
      camera.updateProjectionMatrix();
      camera.position.set(-0.06, 0.96, -1.26);
      camera.lookAt(0.46, 1.24, -0.14);
    } else {
      // Panel #08: Macro ECU behind KecoakClay's cerci with bold curved cyan wind ribbons + swinging sandal visible above!
      const pEcu = smoothstep(12.25, 13.60, time);
      camera.fov = lerp(62, 56, pEcu);
      camera.updateProjectionMatrix();
      camera.position.set(lerp(-0.06, -0.05, pEcu), lerp(0.96, 0.94, pEcu), lerp(-1.26, -1.28, pEcu));
      camera.lookAt(lerp(0.42, 0.28, pEcu), lerp(1.18, 1.00, pEcu), lerp(-0.34, -0.74, pEcu));
    }
  }

  // -------------------------------------------------------------------------
  // SCENE 03 (14.54 - 20.82s): True FPV — SandalIjo Slams Bowl + Splash -> 90° Vertical Ceramic Sprint
  // -------------------------------------------------------------------------
  else if (time < 20.82) {
    gelasCounter.visible = true;
    kitchen.floorSandals[0].visible = false;

    // Keep Mas Dimas standing angrily at the sink watching the cockroach sprint up the wall!
    masDimas.root.position.set(0.56, 0.0, -0.18);
    masDimas.root.rotation.set(0, -2.55, 0);
    masDimas.setExpression('angry');
    masDimas.setPose({
      torsoX: 0.20,
      headX: lerp(0.24, -0.25, smoothstep(16.0, 20.0, time)),
      rShoulderX: -0.72,
      rShoulderZ: 0.06,
      rElbowX: -0.32,
      gripRight: 0.95,
    });

    if (time < 15.85) {
      // Sub-beat 3A (14.54-15.85s): Giant green SandalIjo SLAMS bowl -> bold yellow broth & curly noodles splash!
      const pSlam = smoothstep(14.54, 14.84, time);
      const pLeap = smoothstep(14.88, 15.85, time);

      sandalWorld.visible = true;
      sandalWorld.scale.setScalar(1.04);
      // Giant green SandalIjo slams down onto noodle bowl angled slightly so bowl rim & yellow splash burst past it!
      sandalWorld.position.set(
        B.x + 0.04,
        lerp(B.y + 0.34, B.y + 0.105, easeInCubic(pSlam)),
        B.z + 0.04
      );
      sandalWorld.rotation.set(-Math.PI / 2 + lerp(0.45, 0.24, pSlam), 0.28, 0.16);

      // Bold broth & curly noodle splash bursts UP and OUT on impact @14.68s!
      if (time >= 14.68) {
        const dt = time - 14.68;
        splashGroup.visible = true;
        for (const d of splashDrops) {
          d.mesh.position.set(
            B.x + d.vx * dt * 0.52,
            B.y + 0.11 + d.vy * dt * 0.58 - 1.75 * dt * dt,
            B.z + d.vz * dt * 0.52
          );
          d.mesh.rotation.set(d.rx * dt, d.ry * dt, 0);
        }
      }

      // True FPV leaps backward-upward out of bowl toward the white ceramic wall!
      const camPos = new THREE.Vector3(
        lerp(B.x - 0.08, OIL.x, easeOutCubic(pLeap)),
        lerp(B.y + 0.16, 0.94, easeOutCubic(pLeap)),
        lerp(B.z + 0.16, kitchen.backWallZ + 0.06, easeOutCubic(pLeap))
      );
      const lookTgt = new THREE.Vector3(
        lerp(B.x + 0.02, OIL.x, pLeap),
        lerp(B.y + 0.18, 1.48, pLeap),
        lerp(B.z + 0.01, kitchen.backWallZ + 0.01, pLeap)
      );
      camera.fov = lerp(72, 74, pLeap);
      camera.updateProjectionMatrix();
      camera.position.copy(camPos);
      camera.lookAt(lookTgt);
      applyMicroShake(camera, time, 0.014, 34);

      updateCockroachPovRig(povRig, {
        visible: true,
        t: time,
        antennaStiff: 0.95,
        showLegs: true,
        legSpeed: 36,
        wingSpread: 0.0,
      });
    } else {
      // Sub-beat 3B (15.85-20.82s): 90° Vertical Ceramic Wall Sprint ("300 km/jam!") + Crisp Speed Streaks!
      const pClimb = smoothstep(15.85, 20.82, time);
      const wallY = lerp(0.94, 1.44, pClimb);
      const zOff = kitchen.backWallZ + 0.068;

      camera.fov = lerp(74, 80, pClimb);
      camera.updateProjectionMatrix();
      camera.position.set(OIL.x + Math.sin(time * 28) * 0.008, wallY, zOff);
      // Look steeply UP along the white grouted ceramic tiles toward the oil patch & hanging metal dish rack!
      camera.lookAt(OIL.x, wallY + 0.56, kitchen.backWallZ + 0.012);
      applyMicroShake(camera, time, 0.012, 42);

      // Radial speed streaks intensify as cockroach hits "300 km/jam"
      speedGroup.visible = pClimb > 0.20;
      streakMat.opacity = clamp(invLerp(0.20, 0.65, pClimb), 0, 1) * 0.78;
      for (const s of speedStreaks) {
        const zCycle = ((time * 4.5 + s.phase) % 1);
        s.m.position.z = -0.22 - (1 - zCycle) * 0.22;
      }

      updateCockroachPovRig(povRig, {
        visible: true,
        t: time,
        antennaStiff: 0.85,
        showLegs: true,
        legSpeed: 52,
        wingSpread: 0.0,
      });
    }
  }

  // -------------------------------------------------------------------------
  // SCENE 04 (20.82 - 26.96s): Slim Dish-Rack Gap + Glossy Yellow Oil Slip + Whip-Tilt Down to Rising Sandal
  // -------------------------------------------------------------------------
  else if (time < 26.96) {
    gelasCounter.visible = true;
    kitchen.floorSandals[0].visible = false;

    const pSlip = smoothstep(22.40, 25.60, time);
    const pWhip = smoothstep(25.60, 26.65, time);

    // Mas Dimas standing at sink raising SandalIjo UP toward the ceramic wall (clearly framed beside sandal!)
    masDimas.root.position.set(0.46, 0.0, -0.24);
    masDimas.root.rotation.set(0, -2.75, 0);
    masDimas.setExpression('angry');
    masDimas.setPose({
      torsoX: -0.05,
      headX: -0.34,
      rShoulderX: lerp(-1.25, -1.62, pWhip),
      rShoulderY: 0.62,
      rShoulderZ: -0.30,
      rElbowX: lerp(-0.62, -0.45, pWhip),
      gripRight: 0.95,
      lShoulderX: -0.24,
      lShoulderZ: -0.32,
    });
    sandalHandHolder.visible = true;

    // Mas Dimas already holds SandalIjo high in `hand_socket_R` (`sandalHandHolder`), so zero duplicate sandal!
    sandalWorld.visible = false;

    // Cockroach position on ceramic wall: reaches near dish-rack gap -> hits glossy yellow oil -> slides down!
    const wallY = time < 22.8
      ? lerp(1.46, 1.56, smoothstep(20.82, 22.6, time))
      : lerp(1.56, 1.49, pSlip);
    const slideX = OIL.x + Math.sin(pSlip * Math.PI * 3.0) * 0.055;
    const zOff = kitchen.backWallZ + 0.11;

    camera.fov = lerp(68, 74, pWhip);
    camera.updateProjectionMatrix();
    camera.position.set(slideX, wallY, zOff);

    const lookUp = new THREE.Vector3(OIL.x, 1.94, kitchen.backWallZ + 0.02);
    const lookOil = new THREE.Vector3(OIL.x, 1.60, kitchen.backWallZ + 0.01);
    const lookDown = new THREE.Vector3(0.40, 1.26, -0.34);

    const tgt = new THREE.Vector3();
    if (time < 22.8) {
      tgt.lerpVectors(lookUp, lookOil, smoothstep(21.7, 22.8, time));
    } else if (time < 25.6) {
      tgt.copy(lookOil);
    } else {
      tgt.lerpVectors(lookOil, lookDown, easeInOutCubic(pWhip));
    }
    camera.lookAt(tgt);

    const tiltRad = time < 25.6
      ? Math.sin(pSlip * Math.PI * 2.5) * 0.36
      : lerp(-0.18, 0.05, pWhip);
    applyDutchTilt(camera, tiltRad);
    applyMicroShake(camera, time, 0.010, 32);

    updateCockroachPovRig(povRig, {
      visible: true,
      t: time,
      antennaStiff: 0.90,
      showLegs: time < 25.8,
      legSpeed: 58,
      legFlail: pSlip * (1 - pWhip),
      wingSpread: 0.0,
    });
  }

  // -------------------------------------------------------------------------
  // SCENE 05 (26.96 - 35.40s): Cornered -> Veined Wings Unfurl -> Chaotic Zig-Zag Flight
  // -------------------------------------------------------------------------
  else if (time < 35.40) {
    gelasCounter.visible = true;
    kitchen.floorSandals[0].visible = false;

    const pUnfurl = smoothstep(30.20, 31.30, time);
    const pFly = smoothstep(31.25, 35.40, time);

    // Mas Dimas shifts from angry (holding SandalIjo cocked high INSIDE frame!) -> shock -> terror as cockroach flies!
    const mdBack = smoothstep(31.50, 35.20, time);
    masDimas.root.position.set(lerp(0.46, 0.42, mdBack), 0.0, lerp(-0.20, 0.16, mdBack));
    masDimas.root.rotation.set(0, lerp(-2.72, -2.95, mdBack), 0);
    masDimas.setExpression(time < 31.10 ? 'angry' : (time < 33.0 ? 'shock' : 'terror'));
    masDimas.setPose({
      torsoX: lerp(-0.04, -0.14, mdBack),
      headX: lerp(-0.32, -0.45, mdBack),
      // `rShoulderY: +0.76` keeps the green SandalIjo looming right beside Mas Dimas's face INSIDE the 9:16 frame!
      rShoulderX: lerp(-1.50, -1.35, mdBack),
      rShoulderY: lerp(0.76, 0.35, mdBack),
      rShoulderZ: lerp(-0.42, -0.35, mdBack),
      rElbowX: lerp(-0.75, -0.55, mdBack),
      rWristZ: -0.14,
      gripRight: 0.95,
      lShoulderX: lerp(-0.25, -0.95, mdBack),
      lShoulderZ: -0.30,
      lElbowX: -0.65,
    });
    sandalHandHolder.visible = true;

    if (time < 31.25) {
      // Cornered on ceramic wall -> wings dramatically unfurl in foreground!
      camera.fov = lerp(68, 74, pUnfurl);
      camera.updateProjectionMatrix();
      camera.position.set(OIL.x, 1.50 + pUnfurl * 0.05, kitchen.backWallZ + 0.14 + pUnfurl * 0.10);
      camera.lookAt(0.44, 1.38, -0.22);
      applyMicroShake(camera, time, 0.004 + pUnfurl * 0.012, 48);

      updateCockroachPovRig(povRig, {
        visible: true,
        t: time,
        antennaStiff: 1.0,
        showLegs: false,
        wingSpread: easeOutBack(pUnfurl),
        wingBuzzFreq: 56,
      });
    } else {
      // Chaotic erratic zig-zag banking flight across the lived-in kosan kitchen!
      const fx = Math.sin(pFly * Math.PI * 2.2) * 0.65 + 0.12;
      const fy = 1.62 + Math.sin(pFly * Math.PI * 3.0) * 0.24 + pFly * 0.28;
      const fz = lerp(kitchen.backWallZ + 0.30, -0.35, pFly) + Math.cos(pFly * Math.PI * 2.4) * 0.28;

      camera.fov = lerp(76, 80, Math.sin(pFly * Math.PI));
      camera.updateProjectionMatrix();
      camera.position.set(fx, fy, fz);
      camera.lookAt(
        lerp(0.55, 0.42, pFly) + Math.cos(pFly * Math.PI * 2.5) * 0.45,
        lerp(1.42, 1.34, pFly) - pFly * 0.15,
        lerp(0.18, 0.14, pFly)
      );
      const bankRad = -Math.cos(pFly * Math.PI * 2.2) * 0.54;
      applyDutchTilt(camera, bankRad);
      applyMicroShake(camera, time, 0.018, 52);

      updateCockroachPovRig(povRig, {
        visible: true,
        t: time,
        antennaStiff: 1.0,
        showLegs: false,
        wingSpread: 1.0,
        wingBuzzFreq: 64,
      });
    }
  }

  // -------------------------------------------------------------------------
  // SCENE 06 (35.40 - 41.28s): Bird's-Eye Nosedive -> Sandal Drops -> Climax ECU TERROR -> Hard Cut to Black!
  // -------------------------------------------------------------------------
  else {
    gelasCounter.visible = true;
    kitchen.floorSandals[0].visible = false;

    if (time >= 40.45) {
      // HARD CUT TO BLACK @40.45s - 41.28s (strict zero-ghost pure #000000!)
      masDimas.root.visible = false;
      if (kitchen.root) kitchen.root.visible = false;
      gelasCounter.visible = false;
      blackScreen.visible = true;
      scene.background = new THREE.Color('#000000');
      return;
    }

    const pDive = smoothstep(35.40, 40.20, time);
    const pDrop = smoothstep(37.20, 39.20, time);

    // Mas Dimas standing barefoot in middle of kitchen ceramic floor screaming in pure ARKit TERROR!
    masDimas.root.position.set(0.32, 0.0, 0.22);
    masDimas.root.rotation.set(0, -3.02, 0);
    masDimas.setExpression('terror');
    masDimas.setPose({
      torsoX: lerp(-0.08, -0.18, pDive),
      headX: lerp(-0.36, -0.22, pDive),
      headY: 0.0,
      rShoulderX: -1.32,
      rShoulderZ: -0.45,
      rElbowX: -0.78,
      gripRight: pDrop < 0.08 ? 0.90 : 0.0,
      lShoulderX: -1.25,
      lShoulderZ: 0.45,
      lElbowX: -0.82,
      gripLeft: 0.0,
    });

    // SandalIjo slips cleanly out of Mas Dimas's raised right hand @37.20s and tumbles RIGHT INSIDE Panel #22 frame!
    const dropped = time >= 37.20;
    sandalHandHolder.visible = !dropped;
    if (dropped) {
      sandalWorld.visible = true;
      sandalWorld.scale.setScalar(1.02);
      const dropY = Math.max(0.03, 1.38 - 1.28 * pDrop * pDrop);
      sandalWorld.position.set(0.45 - pDrop * 0.04, dropY, -0.02 + pDrop * 0.02);
      sandalWorld.rotation.set(1.25 + pDrop * 2.2, 0.45 + pDrop * 1.4, -0.65 + pDrop * 2.6);
    }

    kitchen.faceBounce.position.set(0.32, 1.38, -0.45);
    kitchen.faceBounce.intensity = 2.4;

    const startPos = new THREE.Vector3(0.36, 2.22, -0.72);
    const midPos = new THREE.Vector3(0.40, 1.72, -0.60);
    const ecuPos = new THREE.Vector3(0.32, 1.52, -0.26);

    const camPos = new THREE.Vector3();
    if (pDive < 0.55) {
      camPos.lerpVectors(startPos, midPos, easeInOutCubic(pDive / 0.55));
    } else {
      camPos.lerpVectors(midPos, ecuPos, easeInCubic((pDive - 0.55) / 0.45));
    }

    camera.fov = lerp(72, 62, pDive);
    camera.updateProjectionMatrix();
    camera.position.copy(camPos);
    camera.lookAt(0.32, lerp(1.12, 1.38, pDive), 0.20);
    applyDutchTilt(camera, Math.sin(pDive * Math.PI) * 0.14);
    applyMicroShake(camera, time, 0.014, 58);

    updateCockroachPovRig(povRig, {
      visible: true,
      t: time,
      antennaStiff: 1.0,
      showLegs: false,
      wingSpread: 1.0,
      wingBuzzFreq: 68,
    });
  }

  scene.updateMatrixWorld(true);
}

/* ======================== STUDIO ENGINE CONTRACT (`window.renderFrame`, `window.auditFrame`) ======================== */

window.renderFrame = (t) => {
  updateSceneAt(t);
  const t0 = performance.now();
  renderer.render(scene, camera);
  return performance.now() - t0;
};

window.auditFrame = (t) => {
  updateSceneAt(t);
  const headBone = masDimas.getBone('head');
  const headWorld = new THREE.Vector3(0, 1.5, 0);
  if (headBone) headBone.getWorldPosition(headWorld);
  const headScr = worldToScreen(headWorld, camera, WIDTH, HEIGHT);
  const headInFrame = Boolean(
    masDimas.root.visible &&
    headScr.inFront &&
    headScr.x >= 0 && headScr.x <= WIDTH &&
    headScr.y >= 0 && headScr.y <= HEIGHT
  );
  const mdBox = new THREE.Box3().setFromObject(masDimas.root);
  return {
    t: Number(t.toFixed(2)),
    camPos: [Number(camera.position.x.toFixed(3)), Number(camera.position.y.toFixed(3)), Number(camera.position.z.toFixed(3))],
    fov: Number(camera.fov.toFixed(1)),
    masDimasExpr: masDimas.currentExpr,
    masDimasMinY: Number(mdBox.min.y.toFixed(4)),
    headScreenNormY: Number((headScr.y / HEIGHT).toFixed(3)),
    headInFrame,
    isCutToBlack: blackScreen.visible,
    sandalInPalm: sandalHandHolder.visible,
  };
};

window.renderFrame(0.45);
window.READY = true;
