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
      action: 'Dapur biru malam 02:00 gelap. Mas Dimas baru masuk dari pintu kayu menghadap sisi dinding saklar Broco; gelas kosong sudah tergeletak di pinggir meja wastafel. Sisa mi keriting & kuah kuning terlihat jelas di dalam mangkok.',
      camera: 'insect_ground (True FPV) dari dalam mangkok sisa mi mendongak ke Mas Dimas, saklar Broco & jam 02:00 | FOV 68°',
      audio: 'SFX: room_tone_night.wav (dengung kulkas + jangkrik) | BGM: sneaky_night (-22 dB)',
    },
    {
      panel: 2, t: 1.68, shot: 'SCENE 01',
      vo: '"...lampu dapur nyala."',
      action: 'Mas Dimas masih menghadap dinding saklar dan menekan saklar Broco secara natural dengan tangan kanan -> lampu plafon MENYALA seketika! Antena kecoak langsung menegang di atas sisa mi.',
      camera: 'insect_ground (True FPV) micro-jolt kaget dari dalam mangkok sisa mi ke saklar & Mas Dimas | FOV 67°',
      audio: 'SFX: light_switch.wav (klik @1.60s) + dengung lampu ON | BGM: sneaky_night (-22 dB)',
    },
    {
      panel: 3, t: 4.25, shot: 'SCENE 01',
      vo: '"Apesnya, kamu kecoak yang kepergok..."',
      action: 'Mas Dimas baru berbalik badan menghadap wastafel dengan ekspresi ARKit SHOCK — kepala, leher & kedua bola mata menunduk menatap lurus tepat ke kecoak di dasar mangkok sisa mi.',
      camera: 'insect_ground (True FPV) dari dalam mangkok sisa mi (antena & 2 kaki depan beruas di Safe-Zone) | FOV 64°',
      audio: 'SFX: stinger kaget lembut + room_tone_night | BGM: sneaky_night (-22 dB)',
      subtitleSim: 'KAMU KECOAK YANG KEPERGOK',
      showSafeZoneUI: true,
    },
    {
      panel: 4, t: 6.20, shot: 'SCENE 01',
      vo: '"...jilatin sisa mi di wastafel."',
      action: 'Tatapan mata & kepala Mas Dimas terkunci tajam menunduk ke kecoak di dasar mangkok wastafel; antena & 2 kaki depan beruas kecoak menegang waspada di atas sisa mi tipis.',
      camera: 'insect_ground (True FPV) push-in tipis ke Mas Dimas yang mulai melangkah mendekati wastafel | FOV 62°',
      audio: 'SFX: scurry_ticks.wav halus (antena/kaki tegang) | BGM: ritme naik tipis',
    },
    {
      panel: 5, t: 7.80, shot: 'SCENE 02',
      vo: '"Mas kosan niatnya ambil minum..."',
      action: 'Cutaway makro bersih di Safe Hero Zone: KecoakClay di dasar mangkok sisa mi & gelas kosong di meja terlihat jelas; Mas Dimas menunduk menatap kecoak sambil tangan kirinya berhenti menjangkau gelas.',
      camera: 'Macro Cutaway tinggi di belakang mangkok (bebas keran/objek melayang, subjek di Safe Hero Zone) | FOV 62°',
      audio: 'SFX: langkah kaki berhenti + dengus kesal | BGM: sneaky_night (-22 dB)',
      subtitleSim: 'NIATNYA AMBIL MINUM...',
      showSafeZoneUI: true,
    },
    {
      panel: 6, t: 9.35, shot: 'SCENE 02',
      vo: '"...eh malah nyamber sandal ijo!"',
      action: 'Mas Dimas menghadap langsung ke rak sandal kayu 2 susun (setinggi pinggul) di sebelah pintu, menyambar SandalIjo dari rak atas secara natural dengan tangan kanan (hand_socket_R).',
      camera: 'Macro Cutaway pan kanan mengikuti Mas Dimas menghadap rak sandal 2 susun & menyambar SandalIjo | FOV 62°',
      audio: 'SFX: foley seretan karet sandal + whoosh ambil cepat | BGM: tegang naik',
    },

    // SHEET 2 — SCENE 02 WIND CERCI & SCENE 03 SLAM + 90° VERTICAL SPRINT
    {
      panel: 7, t: 11.20, shot: 'SCENE 02',
      vo: '"Tapi santai, dua sensor angin..."',
      action: 'Macro Cutaway Safe Hero Zone: badan belakang KecoakClay + 2 duri cerci di dasar mangkok sisa mi DAN Mas Dimas mengangkat tinggi SandalIjo keduanya aman di atas subtitle MarginV=420 & UI 22% bawah!',
      camera: 'Macro Cutaway ditarik mundur-tinggi di belakang mangkok (cerci & Mas Dimas di Safe Hero Zone) | FOV 62°',
      audio: 'SFX: tension riser halus + room_tone_night | BGM: tegang (-22 dB)',
      subtitleSim: 'DUA SENSOR ANGIN',
      showSafeZoneUI: true,
    },
    {
      panel: 8, t: 13.60, shot: 'SCENE 02',
      vo: '"...di pantatmu udah nangkep ayunannya."',
      action: 'Bullet-time slow-mo! Mas Dimas mulai mengayun SandalIjo turun; pita angin cyan semi-transparan tipis menyapu dari sandal langsung mengenai & membengkokkan 2 duri cerci di dasar mangkok tanpa menutupinya.',
      camera: 'Macro ECU Cutaway fokus tajam pada badan belakang & 2 cerci KecoakClay yang melengkung kena angin | FOV 52°',
      audio: 'SFX: sandal_whoosh.wav (slow-mo swoosh angin) | BGM: ducking dramatis',
    },
    {
      panel: 9, t: 14.92, shot: 'SCENE 03',
      vo: '"Lebih cepat dari kedipan mata..."',
      action: 'True FPV! SandalIjo raksasa menghantam keras mangkok mi di wastafel — tetesan kuah kuning glossy semi-transparan memanjang & potongan mi keriting berhamburan saat kecoak melompat kabur!',
      camera: 'insect_ground (True FPV) evasive leap keluar dari bibir mangkok menjauhi hantaman sandal | FOV 72°',
      audio: 'SFX: sandal_slap.wav (PLAK! keras) + splash kuah mi | BGM: chase tempo cepat!',
    },
    {
      panel: 10, t: 16.55, shot: 'SCENE 03',
      vo: '"...kakimu ngebut manjat tembok."',
      action: 'Transisi 90° vertikal (0% clipping dinding)! Dua kaki depan beruas kecoak mengayuh cepat di sisi kiri-kanan lensa menjejak dinding keramik putih bernat meninggalkan wastafel.',
      camera: 'insect_ground (True FPV) pitch-up 90° dengan wall clearance aman + micro-shake tinggi | FOV 74°',
      audio: 'SFX: scurry_ticks.wav cepat intens | BGM: chase penuh (-22 dB)',
    },
    {
      panel: 11, t: 18.60, shot: 'SCENE 03',
      vo: '"Buat ukuranmu, setara..."',
      action: 'Sprint vertikal kencang! Garis speed streaks radial aktif, 2 kaki depan beruas mengayuh cepat di Safe-Zone, lapisan noda minyak goreng amber semi-transparan mengilap & rak piring mendekat.',
      camera: 'insect_ground (True FPV) high-speed vertical climb (0% clipping dinding) | FOV 78° warp speed',
      audio: 'SFX: scurry_ticks.wav + wind rush cepat | BGM: chase intens',
    },
    {
      panel: 12, t: 20.15, shot: 'SCENE 03',
      vo: '"...tiga ratus kilometer per jam!"',
      action: 'Puncak kecepatan sprint 90°! Speed streaks maksimal, 2 kaki depan beruas & antena terbaca aman di atas UI 22% bawah & subtitle MarginV=420, celah gelap rak piring sudah di ujung atas.',
      camera: 'insect_ground (True FPV) puncak sprint vertikal 90° (0% wall clipping) | FOV 80° dinamis',
      audio: 'SFX: high-speed whoosh + scurry_ticks.wav | BGM: klimaks tempo',
      subtitleSim: '300 KILOMETER PER JAM!',
      showSafeZoneUI: true,
    },

    // SHEET 3 — SCENE 04 OIL SLIP + WHIP-TILT & SCENE 05 WING UNFURL
    {
      panel: 13, t: 21.60, shot: 'SCENE 04',
      vo: '"Celah rak tinggal sejengkal..."',
      action: 'Celah gelap tipis 2.4 cm di bawah rel rak piring gantung logam sudah tepat sejengkal di atas; 2 kaki depan beruas kecoak hampir meraihnya di atas lapisan minyak tipis mengilap (0% clipping).',
      camera: 'insect_ground (True FPV) perlambatan dramatis menatap celah tipis rak piring di atas | FOV 68°',
      audio: 'SFX: heartbeat tension + scurry melambat | BGM: menegang',
    },
    {
      panel: 14, t: 23.60, shot: 'SCENE 04',
      vo: '"...sialnya keramiknya licin minyak!"',
      action: 'Noda minyak goreng kuning-amber rata semi-transparan super mengilap melapisi keramik putih bernat! 2 kaki depan beruas kecoak kehilangan traksi dan mulai meronta terpeleset miring.',
      camera: 'insect_ground (True FPV) slip-tilt miring (Dutch tilt +18°) di atas lapisan minyak licin | FOV 70°',
      audio: 'SFX: selip licin + record-scratch ringan | BGM: drop tegang',
    },
    {
      panel: 15, t: 25.15, shot: 'SCENE 04',
      vo: '"Kakimu selip..."',
      action: 'Dua kaki depan beruas kecoak meronta-ronta panik (flailing) di kiri-kanan lensa sambil melorot mundur di keramik licin minyak (0% clipping dinding); antena bergetar tak terkendali.',
      camera: 'insect_ground (True FPV) oleng kiri-kanan (Dutch tilt -22°) melorot turun | FOV 72°',
      audio: 'SFX: scurry_ticks.wav panik tak beraturan | BGM: tegang naik',
    },
    {
      panel: 16, t: 26.45, shot: 'SCENE 04',
      vo: '"...sandalnya udah nyusul naik."',
      action: 'WHIP-TILT KE BAWAH! Mas Dimas mulai melangkah maju mendekati wastafel dengan ekspresi ANGRY, tangan kanan baru menarik ancang-ancang mengangkat SandalIjo mengejar ke atas dinding.',
      camera: 'Whip-Tilt Down cepat dari keramik berminyak menatap Mas Dimas & SandalIjo di bawah | FOV 74°',
      audio: 'SFX: sandal_whoosh.wav keras naik + sub-bass boom | BGM: menanjak',
    },
    {
      panel: 17, t: 28.20, shot: 'SCENE 05',
      vo: '"Kepepet. Sisa satu jurus terlarang..."',
      action: 'Ketegangan memuncak! Badan Mas Dimas makin condong maju mendekati dinding keramik & tangan sandal makin terayun tinggi ke depan — kecoak terpojok bersiap mengambil keputusan nekat.',
      camera: 'insect_ground (True FPV) tension menatap Mas Dimas yang makin condong maju | FOV 68°',
      audio: 'SFX: silence beat dramatis + low sub-hum | BGM: pause 0.6s',
    },
    {
      panel: 18, t: 30.95, shot: 'SCENE 05',
      vo: '"...buka sayap."',
      action: 'JURUS TERLARANG! Saat sandal Mas Dimas sudah hampir menyambar dinding, dua sayap dalam kecoak amber berurat terbuka lebar di tepi lensa — ekspresi Mas Dimas seketika kaget (SHOCK)!',
      camera: 'Transisi insect_ground -> aerial_erratic push-out lepas landas dari dinding | FOV 74°',
      audio: 'SFX: wing_buzz.wav (BZZZZT! ledakan dengung sayap!) | BGM: meledak!',
      subtitleSim: 'BUKA SAYAP.',
    },

    // SHEET 4 — SCENE 05 CHAOTIC FLIGHT & SCENE 06 NOSEDIVE + COMEDIC PANIC PAYOFF + CUT TO BLACK
    {
      panel: 19, t: 32.60, shot: 'SCENE 05',
      vo: '"Aslinya kamu juga panik, nggak bisa nyetir..."',
      action: 'Terbang zig-zag kacau lepas kendali! Kepala & badan Mas Dimas menoleh panik ke kiri mengikuti arah terbang kecoak (kursi di dinding belakang tampak konsisten), sandal terangkat refleks.',
      camera: 'aerial_erratic (True FPV) banking kiri tajam (Dutch tilt -28°) | FOV 78°',
      audio: 'SFX: wing_buzz.wav Doppler bergetar cepat | BGM: chaos cepat!',
    },
    {
      panel: 20, t: 34.65, shot: 'SCENE 05',
      vo: '"...cuma meluncur ngawur."',
      action: 'Meluncur ngawur ke kanan-atas! Mas Dimas menoleh panik komedi ke kanan sambil mengayun sandal serampangan sebelum kecoak berbelok menukik tajam ke arahnya.',
      camera: 'aerial_erratic (True FPV) banking kanan liar (Dutch tilt +30°) | FOV 80°',
      audio: 'SFX: wing_buzz.wav keras melesat + whoosh udara | BGM: chaos puncak!',
    },
    {
      panel: 21, t: 36.40, shot: 'SCENE 06',
      vo: '"Masalahnya, di bawah persis..."',
      action: 'BIRD\'S-EYE NOSEDIVE! Kamera menukik lurus dari atas ke arah Mas Dimas yang mendongak panik komedi (alis panik asimetris, mulut teriak natural — bukan topeng horor) sambil mundur.',
      camera: 'aerial_erratic Bird\'s-Eye Nosedive menukik lurus ke bawah menuju Mas Dimas | FOV 72°',
      audio: 'SFX: wing_buzz.wav makin nyaring + gasp_terror.wav mulai | BGM: riser tajam',
    },
    {
      panel: 22, t: 38.05, shot: 'SCENE 06',
      vo: '"...ada muka dia."',
      action: 'Mid-nosedive! SandalIjo terlepas & jatuh melayang dari tangan kanan Mas Dimas! Kepalanya refleks ditarik mundur, bahu naik melindungi diri, mata mulai memicing (flinch) panik komedi.',
      camera: 'aerial_erratic Fast Nosedive mendekat cepat ke dada & wajah panik Mas Dimas | FOV 68°',
      audio: 'SFX: wing_buzz.wav maks + sandal jatuh + gasp_terror.wav | BGM: cut!',
    },
    {
      panel: 23, t: 39.75, shot: 'SCENE 06',
      vo: '"Maaf ya, bang."',
      action: 'KLIMAX ECU PANIK KOMEDI! Kepala Mas Dimas refleks mundur-miring + bahu naik, mata flinch memicing panik & mulut menganga wajar manusiawi tepat di Safe Hero Zone, 100% aman di atas subtitle MarginV=420 & UI 22%!',
      camera: 'aerial_erratic ECU Nosedive impact tepat di depan wajah panik Mas Dimas | FOV 64°',
      audio: 'SFX: wing_buzz.wav puncak -> perfectly cut gasp! | BGM: OFF',
      subtitleSim: 'MAAF YA, BANG.',
      showSafeZoneUI: true,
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

// 3. Empty Glass (`GelasKosong`) — sits neatly on right edge of sink counter from t=0.00s (never carried from bedroom, never blocks Broco switch!)
const gelasCounter = boostGlassReadability(buildGelasKosong());
gelasCounter.scale.setScalar(0.94);
gelasCounter.position.set(0.68, kitchen.counterY, -0.96);
gelasCounter.visible = true;
scene.add(gelasCounter);

// 4. Stylized KecoakClay (standing right on the sparse bottom leftover noodles & oily puddle inside sink bowl!)
const kecoak = buildKecoakClay();
unifyMaterial(kecoak.root, { minRoughness: 0.52, maxRoughness: 0.68, maxMetalness: 0.08 });
kecoak.root.scale.setScalar(1.06);
// Emphasize the 2 rear wind-sensor cerci slightly so they silhouette sharply in Macro Cutaway #07-#08!
kecoak.leftCercus.pivot.scale.setScalar(1.42);
kecoak.rightCercus.pivot.scale.setScalar(1.42);
kecoak.root.position.set(kitchen.bowlPos.x + 0.008, kitchen.bowlPos.y + 0.032, kitchen.bowlPos.z + 0.010);
kecoak.root.rotation.set(-0.04, 0.58, 0);
kecoak.root.visible = false;
scene.add(kecoak.root);

// Canonical 3D world target of KecoakClay inside the sink bowl (used for exact eye + head + neck gaze lock in #03-#05!)
const KECOAK_WORLD_TARGET = new THREE.Vector3(
  kitchen.bowlPos.x + 0.008,
  kitchen.bowlPos.y + 0.056,
  kitchen.bowlPos.z + 0.010
);

// 5. True First-Person Cockroach Foreground Rig (antennae, articulated 3-segment front legs, veined amber wings!)
const povRig = buildCockroachPovRig();
povRig.rig.visible = false;
camera.add(povRig.rig);

// 6. VFX: Sleek Translucent Thin Cyan Wind Ribbons (Shot 02 Cerci Wind Detection — bends cerci WITHOUT covering them!)
const windGroup = new THREE.Group();
windGroup.name = 'CerciWindRibbons';
const windTex = createWindRibbonTexture();
const windMat = new THREE.MeshBasicMaterial({
  map: windTex,
  color: '#38F0FF',
  transparent: true,
  opacity: 0.50,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const windCoreMat = new THREE.MeshBasicMaterial({
  color: '#E0FCFF',
  transparent: true,
  opacity: 0.36,
  depthWrite: false,
});
const windRibbons = [];
// Sweeping gracefully DOWN from Mas Dimas's downswinging sandal directly onto KecoakClay's 2 rear cerci tips in bottom of bowl!
const cerciWorldApprox = new THREE.Vector3(kitchen.bowlPos.x - 0.022, kitchen.bowlPos.y + 0.060, kitchen.bowlPos.z - 0.024);
for (let i = 0; i < 5; i++) {
  const spreadX = (i - 2) * 0.026;
  const spreadY = (i % 2 === 0 ? 0.015 : -0.009);
  const pts = [
    new THREE.Vector3(cerciWorldApprox.x + 0.24 + spreadX * 1.4, cerciWorldApprox.y + 0.44 + spreadY, cerciWorldApprox.z + 0.42),
    new THREE.Vector3(cerciWorldApprox.x + 0.14 + spreadX * 0.9, cerciWorldApprox.y + 0.25 + spreadY, cerciWorldApprox.z + 0.22),
    new THREE.Vector3(cerciWorldApprox.x + 0.04 + spreadX * 0.45, cerciWorldApprox.y + 0.09 + spreadY * 0.4, cerciWorldApprox.z + 0.08),
    new THREE.Vector3(cerciWorldApprox.x + spreadX * 0.26, cerciWorldApprox.y + 0.014, cerciWorldApprox.z - 0.01),
    new THREE.Vector3(cerciWorldApprox.x - 0.04 + spreadX * 0.30, cerciWorldApprox.y - 0.010, cerciWorldApprox.z - 0.06),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const outer = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.0032 + (i % 2) * 0.0008, 6, false), windMat);
  const core = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.0012, 5, false), windCoreMat);
  windGroup.add(outer, core);
  windRibbons.push(outer, core);
}
// Delicate translucent cyan sensory ripple ring right around the 2 bent cerci tips!
const cerciRingMat = new THREE.MeshBasicMaterial({
  color: '#38F0FF',
  transparent: true,
  opacity: 0.54,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const cerciRing = new THREE.Mesh(new THREE.RingGeometry(0.018, 0.022, 24), cerciRingMat);
cerciRing.position.copy(cerciWorldApprox);
cerciRing.rotation.set(0.32, 0.58, 0);
windGroup.add(cerciRing);
windGroup.visible = false;
scene.add(windGroup);

// 7. VFX: Glossy Semi-Transparent Elongated Broth Droplets & Curly Noodle Splash (Shot 03 Sandal Slam @14.54–15.80s)
const splashGroup = new THREE.Group();
const splashBrothMat = new THREE.MeshPhysicalMaterial({
  color: '#F5B81E',
  roughness: 0.05,
  metalness: 0.0,
  clearcoat: 1.0,
  clearcoatRoughness: 0.03,
  reflectivity: 1.0,
  ior: 1.38,
  transparent: true,
  opacity: 0.72,
});
const splashNoodleMat = createNoodleMaterial();
const splashRand = mulberry32(9901);
const splashDrops = [];
const _upVec = new THREE.Vector3(0, 1, 0);
const _velVec = new THREE.Vector3();
for (let i = 0; i < 38; i++) {
  const isNoodle = i < 11;
  let mesh;
  if (isNoodle) {
    mesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.022 + splashRand() * 0.010, 0.0044, 7, 14, Math.PI * (1.1 + splashRand() * 0.5)),
      splashNoodleMat
    );
  } else {
    const r = 0.006 + splashRand() * 0.012;
    mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 10), splashBrothMat);
    const stretch = 1.65 + splashRand() * 1.45;
    const flat = 0.55 + splashRand() * 0.35;
    mesh.scale.set(flat, stretch, flat * (0.85 + splashRand() * 0.3));
  }
  const ang = splashRand() * Math.PI * 2;
  const spd = 0.52 + splashRand() * 1.05;
  const vy = 0.95 + splashRand() * 1.30;
  splashDrops.push({
    mesh,
    isNoodle,
    vx: Math.cos(ang) * spd,
    vy,
    vz: Math.sin(ang) * spd,
    rx: splashRand() * 9,
    ry: splashRand() * 9,
  });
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

const B = kitchen.bowlPos;       // Instant noodle bowl inside stainless sink: (0.14, 0.733, -1.09)
const OIL = kitchen.oilPatchPos; // Slick glossy yellow oil splatter on ceramic wall: (0.16, 1.54, -1.439)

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
  gelasCounter.visible = true;
  kitchen.floorSandals[0].visible = true;
  kitchen.floorSandals[1].visible = true;
  updateCockroachPovRig(povRig, { visible: false });

  camera.up.set(0, 1, 0);

  // -------------------------------------------------------------------------
  // LIGHTING STATE: Deep Midnight 02:00 (0.00-1.59s) -> Crisp Neon ON (>=1.60s)
  // -------------------------------------------------------------------------
  const lightOn = time < 1.60 ? 0.0 : smoothstep(1.60, 1.66, time);
  kitchen.setLightState(lightOn);

  // -------------------------------------------------------------------------
  // SCENE 01 (0.00 - 6.83s): True FPV Inside Bottom Leftover Noodle Bowl in Stainless Sink
  //   #01-#02: Mas Dimas faces right wall/Broco switch -> presses switch naturally with right hand!
  //   #03-#04: Smoothly turns left to face sink -> HEAD, NECK & BOTH EYEBALLS lock straight down onto KecoakClay!
  // -------------------------------------------------------------------------
  if (time < 6.83) {
    const pTurn = smoothstep(2.05, 4.10, time);
    const pStep = smoothstep(4.60, 6.60, time);

    // IN-ACTION SWITCH PRESS (#02 @1.60s): small step toward the Broco wall so the RIGHT INDEX
    // FINGERTIP physically lands on the rocker (IK-solved vs kitchen.brocoSwitchPos, err < 1 mm).
    // Offsets fade to zero by 2.60s so the approved #03-#04 blocking is untouched.
    const approach = smoothstep(0.15, 1.20, time) * (1 - smoothstep(1.85, 2.60, time));
    const reach = time < 2.35 ? smoothstep(0.30, 1.50, time) * (1 - smoothstep(1.74, 2.30, time)) : 0;
    const pressPush = smoothstep(1.50, 1.60, time) * (1 - smoothstep(1.62, 1.74, time));

    const mdX = lerp(1.26, 0.94, easeInOutCubic(pTurn) * 0.65 + pStep * 0.35) + approach * (1.2185 - 1.26);
    const mdZ = lerp(-0.34, -0.06, easeInOutCubic(pTurn) * 0.70 + pStep * 0.30) + approach * (-0.4339 + 0.34);
    const mdYaw = lerp(1.72, 3.90, easeInOutCubic(pTurn)) + approach * (1.7999 - 1.72);
    masDimas.root.position.set(mdX, 0.0, mdZ);
    masDimas.root.rotation.set(0, mdYaw, 0);

    masDimas.setExpression(time < 2.65 ? 'calm' : 'shock');

    const shockArm = smoothstep(2.75, 4.10, time);
    masDimas.setPose({
      torsoX: lerp(lerp(0.02, 0.12, pStep), 0.04, reach),
      torsoY: lerp(lerp(0.06, -0.08, pTurn), 0.04, reach),
      headX: lerp(lerp(0.02, 0.20, pTurn), 0.04, reach),
      headY: lerp(lerp(0.04, -0.06, pTurn), 0.06, reach),
      rShoulderX: lerp(-0.28, -0.9736, reach) + shockArm * -0.26,
      rShoulderY: lerp(0.04, 0.4870, reach),
      rShoulderZ: lerp(0.30, 0.3147, reach) + shockArm * 0.08,
      rElbowX: lerp(-0.32, -0.1445 + pressPush * 0.012, reach) - shockArm * 0.42,
      rElbowY: lerp(0.0, 0.0135, reach),
      rWristX: lerp(0.0, 0.4465, reach),
      rWristZ: lerp(0.0, -0.2555, reach),
      pointRight: smoothstep(0.6, 1.3, time) * (1 - smoothstep(1.9, 2.4, time)),
      gripRight: 0.0,
      lShoulderX: lerp(-0.14, -0.34, shockArm),
      lShoulderZ: lerp(-0.38, -0.26, shockArm),
      lElbowX: lerp(-0.24, -0.68, shockArm),
      gripLeft: 0.0,
    });

    // Lock head, neck, AND BOTH eyeballs (`eye.L`, `eye.R`) dead-on onto KecoakClay in the sink bowl (#03 & #04)!
    if (time >= 3.20) {
      masDimas.lookAtWorld(KECOAK_WORLD_TARGET, { neckShare: 0.26, headShare: 0.46, eyeShare: 1.0 });
    }

    kitchen.faceBounce.position.set(0.50, 1.30, -0.52);

    // True FPV inside bowl showing sparse bottom leftover noodles + Mas Dimas cleanly in Safe Hero Zone!
    const shockZoom = smoothstep(2.6, 6.5, time);
    const camPos = new THREE.Vector3(B.x - 0.044, B.y + 0.094, B.z - 0.044);
    const lookTgt = new THREE.Vector3(
      lerp(1.24, 1.02, shockZoom),
      lerp(1.24, 1.20, shockZoom),
      lerp(-0.28, -0.06, shockZoom)
    );
    camera.fov = lerp(68, 62, shockZoom);
    camera.updateProjectionMatrix();
    camera.position.copy(camPos);
    camera.lookAt(lookTgt);
    applyMicroShake(camera, time, time >= 1.60 && time < 1.95 ? 0.012 : 0.0025, 18);

    // Grounded True FPV: antennae + 2 thin articulated front legs (subtle idle/twitch in Safe-Zone above 22% UI!)
    updateCockroachPovRig(povRig, {
      visible: true,
      t: time,
      antennaStiff: smoothstep(1.58, 1.85, time),
      showLegs: true,
      legMode: 'idle',
      wingSpread: 0.0,
    });
  }

  // -------------------------------------------------------------------------
  // SCENE 02 (6.83 - 14.54s): Macro Cutaway Behind KecoakClay Rear & 2 Cerci (Strictly inside Safe Hero Zone!)
  //   #05: Zero floating/photobombing props; Mas Dimas locks eyes DOWN on KecoakClay while left hand stops near glass!
  //   #06: Faces 2-tier waist-height sandal rack & snatches SandalIjo naturally!
  //   #07-#08: KecoakClay rear body + 2 cerci cleanly inside Safe Hero Zone (ABOVE MarginV=420 & 22% UI!) -> cyan wind!
  // -------------------------------------------------------------------------
  else if (time < 14.54) {
    kecoak.root.visible = true;
    const isWindBeat = time >= 12.20;
    const windAmt = smoothstep(12.20, 13.75, time);

    updateKecoakClay(kecoak, {
      t: time,
      alert: 0.95,
      cerciBend: windAmt,
      wingSpread: 0.0,
    });

    if (time < 8.45) {
      // #05: "Mas kosan niatnya ambil minum..." — Left hand reaches almost touching glass on counter, gaze locked onto KecoakClay!
      const pReach = smoothstep(6.83, 7.65, time);
      masDimas.root.position.set(lerp(0.92, 0.86, pReach), 0.0, lerp(-0.08, -0.20, pReach));
      masDimas.root.rotation.set(0, lerp(-2.38, -2.62, pReach), 0);
      masDimas.setExpression(time < 7.35 ? 'shock' : 'angry');
      masDimas.setPose({
        torsoX: lerp(0.10, 0.18, pReach),
        torsoY: 0.04,
        headX: 0.24,
        headY: -0.14,
        lShoulderX: lerp(-0.32, -0.82, pReach),
        lShoulderY: 0.16,
        lShoulderZ: -0.12,
        lElbowX: lerp(-0.55, -0.24, pReach),
        gripLeft: 0.15,
        rShoulderX: -0.20,
        rShoulderZ: 0.34,
        rElbowX: -0.32,
      });
      // Exact 3D head + neck + BOTH eyeballs gaze lock straight down at KecoakClay in the bowl!
      masDimas.lookAtWorld(KECOAK_WORLD_TARGET, { neckShare: 0.26, headShare: 0.46, eyeShare: 1.0 });
    } else if (time < 10.15) {
      // #06: "...eh malah nyamber sandal ijo!" — Turns body & head directly toward 2-tier sandal rack (1.58, 0.65, 0.90)!
      const pTurnRack = smoothstep(8.45, 9.18, time);
      const pGrab = smoothstep(8.65, 9.35, time);
      const pLift = smoothstep(9.35, 10.15, time);
      const reachRack = pGrab * (1 - pLift * 0.65);

      masDimas.root.position.set(lerp(0.86, 1.04, pTurnRack), 0.0, lerp(-0.20, 0.68, pTurnRack));
      masDimas.root.rotation.set(0, lerp(-2.62, 1.30, easeInOutCubic(pTurnRack)), 0);
      masDimas.setExpression('angry');
      masDimas.setPose({
        torsoX: reachRack * 0.24,
        torsoY: 0.04,
        headX: 0.26,
        headY: 0.0,
        rShoulderX: lerp(-0.25, -0.84, reachRack) - pLift * 0.42,
        rShoulderY: 0.16,
        rShoulderZ: 0.16,
        rElbowX: lerp(-0.28, -0.24, reachRack) - pLift * 0.38,
        gripRight: time >= 9.20 ? 0.95 : 0.25,
        lShoulderX: -0.18,
        lShoulderZ: -0.34,
        lElbowX: -0.30,
      });
      const snatched = time >= 9.20;
      sandalHandHolder.visible = snatched;
      kitchen.floorSandals[0].visible = !snatched;
    } else {
      // #07 (Hero Raise) -> #08 (Slow-Mo Downswing + Thin Translucent Cyan Wind Ribbons onto 2 Cerci!)
      const pStepBack = smoothstep(10.15, 11.10, time);
      const pRaise = smoothstep(10.20, 11.20, time);
      const pSwing = smoothstep(12.25, 14.35, time);

      // Stand at (0.86, 0, 0.36) in #07 so BOTH full Mas Dimas + raised sandal AND foreground KecoakClay fit cleanly inside Safe Hero Zone!
      masDimas.root.position.set(
        lerp(1.04, lerp(0.86, 0.64, pSwing), pStepBack),
        0.0,
        lerp(0.68, lerp(0.36, 0.08, pSwing), pStepBack)
      );
      masDimas.root.rotation.set(0, lerp(1.30, 3.82, easeInOutCubic(pStepBack)), 0);
      masDimas.setExpression('angry');
      masDimas.setPose({
        torsoX: lerp(0.06, 0.22, pSwing),
        torsoY: lerp(-0.18, 0.16, pSwing),
        headX: lerp(0.18, 0.26, pSwing),
        headY: -0.06,
        rShoulderX: lerp(-0.85, -1.48, easeOutCubic(pRaise)) + pSwing * 0.64,
        rShoulderY: lerp(0.45, 0.72, easeOutCubic(pRaise)) + pSwing * 0.12,
        rShoulderZ: lerp(-0.08, -0.40, easeOutCubic(pRaise)) + pSwing * 0.26,
        rElbowX: lerp(-0.55, -0.78, pRaise) + pSwing * 0.36,
        rWristZ: -0.14,
        gripRight: 0.95,
        lShoulderX: -0.25,
        lShoulderZ: -0.34,
        lElbowX: -0.48,
      });
      if (time >= 10.90) {
        masDimas.lookAtWorld(KECOAK_WORLD_TARGET, { neckShare: 0.22, headShare: 0.42, eyeShare: 0.95 });
      }
      sandalHandHolder.visible = true;
      kitchen.floorSandals[0].visible = false;

      if (isWindBeat) {
        windGroup.visible = true;
        windTex.offset.x = -(time * 2.4) % 1;
        const pulse = 0.74 + 0.26 * Math.sin(clamp(invLerp(12.20, 14.50, time), 0, 1) * Math.PI);
        windMat.opacity = 0.50 * pulse;
        windCoreMat.opacity = 0.36 * pulse;
        cerciRing.scale.setScalar(0.85 + 0.35 * ((time * 3.0) % 1));
      }
    }

    kitchen.faceBounce.position.set(0.22, 1.32, -0.68);

    // Macro Cutaway Cameras — mathematically tuned so BOTH KecoakClay + full Mas Dimas sit INSIDE Safe Hero Zone (y: 13.5%..67.7%, ABOVE MarginV=420 & 22% UI!)
    if (time < 8.45) {
      // #05: Clean unobstructed view (faucet clear!) -> KecoakClay sits at y~55%, Mas Dimas face at y~16%, BOTH strictly inside Safe Hero Zone ABOVE MarginV=420!
      camera.fov = 72;
      camera.updateProjectionMatrix();
      camera.position.set(-0.28, 1.12, -1.38);
      camera.lookAt(0.38, 0.72, -0.58);
    } else if (time < 10.15) {
      // #06: Pans right cleanly showing Mas Dimas facing 2-tier sandal rack & grabbing SandalIjo off top shelf!
      const pPan = smoothstep(8.45, 9.25, time);
      camera.fov = lerp(72, 62, pPan);
      camera.updateProjectionMatrix();
      camera.position.set(lerp(-0.28, 0.04, pPan), lerp(1.12, 1.14, pPan), lerp(-1.38, -1.06, pPan));
      camera.lookAt(lerp(0.38, 1.22, pPan), lerp(0.72, 0.94, pPan), lerp(-0.58, 0.72, pPan));
    } else if (time < 12.25) {
      // #07: Unobstructed view -> KecoakClay rear+2 cerci at y~58%, full Mas Dimas + raised sandal uncropped at y~6%..48% — BOTH strictly inside Safe Hero Zone ABOVE MarginV=420!
      camera.fov = 72;
      camera.updateProjectionMatrix();
      camera.position.set(-0.28, 1.10, -1.40);
      camera.lookAt(0.32, 0.75, -0.60);
    } else {
      // #08: Macro ECU focused squarely on KecoakClay rear abdomen + 2 bent cerci in bottom leftover puddle + thin cyan wind ribbons!
      const pEcu = smoothstep(12.25, 13.60, time);
      camera.fov = lerp(72, 50, pEcu);
      camera.updateProjectionMatrix();
      camera.position.set(lerp(-0.28, -0.05, pEcu), lerp(1.10, 1.00, pEcu), lerp(-1.40, -1.28, pEcu));
      camera.lookAt(lerp(0.32, 0.14, pEcu), lerp(0.75, 0.78, pEcu), lerp(-0.60, -1.06, pEcu));
    }
  }

  // -------------------------------------------------------------------------
  // SCENE 03 (14.54 - 20.82s): True FPV — SandalIjo Slams Bowl + Glossy Splash -> 90° Vertical Ceramic Sprint (0% wall clipping!)
  // -------------------------------------------------------------------------
  else if (time < 20.82) {
    kitchen.floorSandals[0].visible = false;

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
      const pSlam = smoothstep(14.54, 14.84, time);
      const pLeap = smoothstep(14.88, 15.85, time);

      sandalWorld.visible = true;
      sandalWorld.scale.setScalar(1.04);
      sandalWorld.position.set(
        B.x + 0.04,
        lerp(B.y + 0.34, B.y + 0.105, easeInCubic(pSlam)),
        B.z + 0.04
      );
      sandalWorld.rotation.set(-Math.PI / 2 + lerp(0.45, 0.24, pSlam), 0.28, 0.16);

      if (time >= 14.68) {
        const dt = time - 14.68;
        splashGroup.visible = true;
        for (const d of splashDrops) {
          d.mesh.position.set(
            B.x + d.vx * dt * 0.52,
            B.y + 0.11 + d.vy * dt * 0.58 - 1.75 * dt * dt,
            B.z + d.vz * dt * 0.52
          );
          if (d.isNoodle) {
            d.mesh.rotation.set(d.rx * dt, d.ry * dt, 0);
          } else {
            _velVec.set(d.vx * 0.52, d.vy * 0.58 - 3.5 * dt, d.vz * 0.52).normalize();
            d.mesh.quaternion.setFromUnitVectors(_upVec, _velVec);
          }
        }
      }

      const camPos = new THREE.Vector3(
        lerp(B.x - 0.08, OIL.x, easeOutCubic(pLeap)),
        lerp(B.y + 0.16, 0.96, easeOutCubic(pLeap)),
        lerp(B.z + 0.16, kitchen.backWallZ + 0.148, easeOutCubic(pLeap))
      );
      const lookTgt = new THREE.Vector3(
        lerp(B.x + 0.02, OIL.x, pLeap),
        lerp(B.y + 0.18, 1.54, pLeap),
        lerp(B.z + 0.01, kitchen.backWallZ + 0.025, pLeap)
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
        legMode: 'sprint',
        legSpeed: 36,
        wingSpread: 0.0,
      });
    } else {
      // Sub-beat 3B (#10-#12): 90° Vertical Ceramic Sprint with generous wall clearance (`zOff = backWallZ + 0.148`, ZERO head dome clipping!)
      const pClimb = smoothstep(15.85, 20.82, time);
      const wallY = lerp(0.96, 1.45, pClimb);
      const zOff = kitchen.backWallZ + 0.148;

      camera.fov = lerp(74, 80, pClimb);
      camera.updateProjectionMatrix();
      camera.position.set(OIL.x + Math.sin(time * 28) * 0.008, wallY, zOff);
      camera.lookAt(OIL.x, wallY + 0.62, kitchen.backWallZ + 0.040);
      applyMicroShake(camera, time, 0.012, 42);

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
        legMode: 'sprint',
        legSpeed: 52,
        wingSpread: 0.0,
      });
    }
  }

  // -------------------------------------------------------------------------
  // SCENE 04 (20.82 - 26.96s): Slim Dish-Rack Gap + Slick Translucent Oil Slip (#13-#15 0% wall clipping!) + Whip-Tilt Down (#16 UNCHANGED!)
  // -------------------------------------------------------------------------
  else if (time < 26.96) {
    kitchen.floorSandals[0].visible = false;

    const pSlip = smoothstep(22.40, 25.60, time);
    const pWhip = smoothstep(25.60, 26.65, time);

    // #16 pose & position — LOCKED/APPROVED (DO NOT CHANGE!)
    masDimas.root.position.set(lerp(0.52, 0.48, pWhip), 0.0, lerp(-0.12, -0.20, pWhip));
    masDimas.root.rotation.set(0, -2.66, 0);
    masDimas.setExpression('angry');
    masDimas.setPose({
      torsoX: lerp(-0.04, 0.02, pWhip),
      torsoY: -0.10,
      headX: -0.34,
      headY: -0.08,
      rShoulderX: lerp(-1.05, -1.32, pWhip),
      rShoulderY: 0.56,
      rShoulderZ: -0.22,
      rElbowX: -0.85,
      rWristZ: -0.10,
      gripRight: 0.95,
      lShoulderX: -0.20,
      lShoulderZ: -0.36,
      lElbowX: -0.38,
    });
    sandalHandHolder.visible = true;
    sandalWorld.visible = false;

    const wallY = time < 22.8
      ? lerp(1.46, 1.56, smoothstep(20.82, 22.6, time))
      : lerp(1.56, 1.49, pSlip);
    const slideX = OIL.x + Math.sin(pSlip * Math.PI * 3.0) * 0.055;
    // Generous wall clearance (`0.155m`) during #13-#15 so head dome & articulated front legs NEVER clip ceramic wall!
    const zOff = kitchen.backWallZ + lerp(0.155, 0.135, pWhip);

    camera.fov = lerp(68, 74, pWhip);
    camera.updateProjectionMatrix();
    camera.position.set(slideX, wallY, zOff);

    const lookUp = new THREE.Vector3(OIL.x, 1.96, kitchen.backWallZ + 0.04);
    const lookOil = new THREE.Vector3(OIL.x, 1.62, kitchen.backWallZ + 0.02);
    const lookDown = new THREE.Vector3(0.42, 1.24, -0.28);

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
      legMode: time < 22.8 ? 'sprint' : 'flail',
      legSpeed: 58,
      legFlail: pSlip * (1 - pWhip),
      wingSpread: 0.0,
    });
  }

  // -------------------------------------------------------------------------
  // SCENE 05 (26.96 - 35.40s):
  //   #17-#18: Progressive forward lunge + sandal closing toward wall -> startled SHOCK when wings burst open!
  //   #19-#20: Chaotic erratic zig-zag flight -> dynamic head/torso tracking & comedic panic!
  // -------------------------------------------------------------------------
  else if (time < 35.40) {
    kitchen.floorSandals[0].visible = false;

    const pLunge = smoothstep(26.96, 30.85, time); // Continuous living lunge across #17 -> #18!
    const pStrike = smoothstep(29.80, 31.10, time);
    const pUnfurl = smoothstep(30.20, 31.30, time);
    const pFly = smoothstep(31.25, 35.40, time);

    if (time < 31.25) {
      // Progressive living motion from #16 -> #17 (lunging forward, arm rising high) -> #18 (swinging forward + sudden SHOCK as wings pop!)
      masDimas.root.position.set(lerp(0.48, 0.38, pLunge), 0.0, lerp(-0.20, -0.38, pLunge));
      masDimas.root.rotation.set(0, lerp(-2.66, -2.84, pLunge), 0);

      if (time < 30.55) {
        masDimas.setExpression('angry');
      } else {
        // Caught off-guard right as the cockroach unfurls its wings!
        masDimas.setExpression('shock', {
          morphs: { jawOpen: 0.38, eyeWideLeft: 0.68, eyeWideRight: 0.68, browInnerUp: 0.78 },
          jawPitch: 0.12,
        });
      }

      masDimas.setPose({
        // Progressively leans forward toward the ceramic wall (#16: 0.02 -> #17: 0.16 -> #18: 0.25!)
        torsoX: lerp(0.04, 0.26, pLunge),
        torsoY: lerp(-0.10, 0.14, pStrike),
        headX: lerp(-0.32, -0.18, pLunge),
        headY: lerp(-0.08, 0.06, pStrike),
        // Sandal climbs higher in #17 then drives FORWARD closer to the wall in #18!
        rShoulderX: lerp(-1.38, -1.62, smoothstep(26.96, 29.2, time)) + pStrike * 0.44,
        rShoulderY: lerp(0.62, 0.86, pLunge),
        rShoulderZ: lerp(-0.28, -0.46, smoothstep(26.96, 29.2, time)) + pStrike * 0.22,
        rElbowX: lerp(-0.80, -0.52, pLunge) + pStrike * 0.24,
        rWristZ: -0.16,
        gripRight: 0.95,
        lShoulderX: lerp(-0.22, -0.58, pLunge),
        lShoulderZ: -0.30,
        lElbowX: lerp(-0.42, -0.78, pLunge),
      });
      sandalHandHolder.visible = true;

      camera.fov = lerp(68, 74, pUnfurl);
      camera.updateProjectionMatrix();
      camera.position.set(OIL.x, 1.50 + pUnfurl * 0.05, kitchen.backWallZ + 0.14 + pUnfurl * 0.10);
      camera.lookAt(lerp(0.42, 0.38, pLunge), 1.34, lerp(-0.26, -0.36, pLunge));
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
      // #19-#20: Chaotic zig-zag banking flight -> Mas Dimas steps back, dynamically tracking left (#19) then right (#20) in comedic panic!
      const mdBack = smoothstep(31.25, 35.20, time);
      const trackPhase = Math.sin(pFly * Math.PI * 2.0); // +1 near #19 (tracking left), -1 near #20 (tracking right)!

      masDimas.root.position.set(lerp(0.38, 0.40, mdBack), 0.0, lerp(-0.34, 0.18, mdBack));
      masDimas.root.rotation.set(0, lerp(-2.84, -2.98, mdBack) + trackPhase * 0.18, 0);

      if (time < 33.40) {
        // #19: Startled comedic shock tracking the flying bug!
        masDimas.setExpression('shock', {
          morphs: {
            jawOpen: 0.38,
            eyeWideLeft: 0.62,
            eyeWideRight: 0.58,
            eyeSquintLeft: 0.14,
            eyeSquintRight: 0.10,
            browInnerUp: 0.80,
            browOuterUpLeft: 0.45,
            browOuterUpRight: 0.28,
          },
          jawPitch: 0.11,
        });
      } else {
        // #20: Comedic panic turning right & waving sandal wildly!
        masDimas.setExpression('terror', {
          morphs: {
            jawOpen: 0.46,
            eyeWideLeft: 0.60,
            eyeWideRight: 0.54,
            eyeSquintLeft: 0.24,
            eyeSquintRight: 0.18,
            browInnerUp: 0.86,
            browOuterUpLeft: 0.46,
            browDownRight: 0.22,
          },
          jawPitch: 0.14,
        });
      }

      masDimas.setPose({
        torsoX: lerp(-0.04, -0.14, mdBack),
        torsoY: trackPhase * 0.22,
        headX: lerp(-0.32, -0.44, mdBack),
        headY: trackPhase * 0.36,
        headZ: -trackPhase * 0.10,
        rShoulderX: lerp(-1.38, -1.52, mdBack) + trackPhase * 0.18,
        rShoulderY: lerp(-0.08, 0.22, mdBack),
        rShoulderZ: lerp(-0.56, -0.44, mdBack),
        rElbowX: lerp(-0.48, -0.38, mdBack),
        gripRight: 0.95,
        lShoulderX: lerp(-0.48, -1.02, mdBack),
        lShoulderZ: -0.24 + mdBack * 0.20,
        lElbowX: -0.68,
      });
      sandalHandHolder.visible = true;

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
  // SCENE 06 (35.40 - 41.28s): Bird's-Eye Nosedive -> Sandal Drops -> Comedic Flinch-Panic ECU -> Hard Cut to Black!
  //   Dynamic movement across #21 -> #22 -> #23 (head recoils back, shoulders hunch up, comedic flinch/squint!)
  // -------------------------------------------------------------------------
  else {
    kitchen.floorSandals[0].visible = false;

    if (time >= 40.45) {
      masDimas.root.visible = false;
      if (kitchen.root) kitchen.root.visible = false;
      gelasCounter.visible = false;
      blackScreen.visible = true;
      scene.background = new THREE.Color('#000000');
      return;
    }

    const pDive = smoothstep(35.40, 40.20, time);
    const pDrop = smoothstep(37.20, 39.20, time);
    const pFlinch = smoothstep(37.40, 39.85, time); // Progressive defensive recoil & comedic flinch toward #23!

    // Mas Dimas steps backward slightly & recoils away from the diving cockroach!
    masDimas.root.position.set(0.32, 0.0, lerp(0.18, 0.28, pDive));
    masDimas.root.rotation.set(0, -3.02 + pFlinch * 0.10, 0);

    // Dynamic human comedic panic morph progression across #21 -> #22 -> #23 (NOT stiff horror mask!):
    //   #21 (pFlinch=0.0): Wide-eyed comedic panic looking up (`jawOpen=0.46, eyeWide=0.60, eyeSquint=0.14`)
    //   #22 (pFlinch=0.30): Startled gasp as sandal drops (`jawOpen=0.50, eyeSquint=0.28, asymmetric brows`)
    //   #23 (pFlinch=0.95): Peak comedic flinch grimace (`jawOpen=0.44, eyeWide=0.54, eyeSquint=0.46/0.34, cheekSquint=0.34`)!
    masDimas.setExpression('terror', {
      morphs: {
        jawOpen: lerp(0.46, 0.44, pFlinch) + Math.sin(pDive * Math.PI) * 0.06,
        eyeWideLeft: lerp(0.62, 0.54, pFlinch),
        eyeWideRight: lerp(0.58, 0.48, pFlinch),
        eyeSquintLeft: lerp(0.14, 0.46, pFlinch),
        eyeSquintRight: lerp(0.10, 0.34, pFlinch),
        browInnerUp: lerp(0.82, 0.92, pFlinch),
        browOuterUpLeft: lerp(0.42, 0.48, pFlinch),
        browOuterUpRight: lerp(0.24, 0.14, pFlinch),
        browDownRight: lerp(0.12, 0.28, pFlinch),
        mouthStretchLeft: lerp(0.44, 0.54, pFlinch),
        mouthStretchRight: lerp(0.38, 0.46, pFlinch),
        mouthFrownLeft: lerp(0.42, 0.48, pFlinch),
        mouthFrownRight: lerp(0.38, 0.44, pFlinch),
        cheekSquintLeft: lerp(0.14, 0.36, pFlinch),
        cheekSquintRight: lerp(0.10, 0.28, pFlinch),
      },
      jawPitch: lerp(0.14, 0.12, pFlinch),
      tongueRetract: 0.90,
    });

    masDimas.setPose({
      // Dynamic defensive recoil: torso pulls back, shoulders hunch up protecting face, head flinches/tilts!
      torsoX: lerp(-0.08, -0.26, pDive),
      torsoY: lerp(0.04, -0.10, pFlinch),
      headX: lerp(-0.46, -0.14, pDive),
      headY: lerp(0.06, -0.14, pFlinch),
      headZ: lerp(-0.04, 0.15, pFlinch) + Math.sin(time * 18) * 0.03 * pFlinch,
      // Arms shoot up & inward defensively as shoulders hunch up!
      rShoulderX: lerp(-1.26, -1.48, pFlinch),
      rShoulderY: lerp(0.12, 0.34, pFlinch),
      rShoulderZ: lerp(-0.42, -0.58, pFlinch),
      rElbowX: lerp(-0.74, -1.08, pFlinch),
      gripRight: pDrop < 0.08 ? 0.90 : 0.0,
      lShoulderX: lerp(-1.20, -1.44, pFlinch),
      lShoulderY: lerp(-0.10, -0.32, pFlinch),
      lShoulderZ: lerp(0.42, 0.58, pFlinch),
      lElbowX: lerp(-0.78, -1.08, pFlinch),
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
    const ecuPos = new THREE.Vector3(0.32, 1.52, -0.22);

    const camPos = new THREE.Vector3();
    if (pDive < 0.55) {
      camPos.lerpVectors(startPos, midPos, easeInOutCubic(pDive / 0.55));
    } else {
      camPos.lerpVectors(midPos, ecuPos, easeInCubic((pDive - 0.55) / 0.45));
    }

    camera.fov = lerp(72, 62, pDive);
    camera.updateProjectionMatrix();
    camera.position.copy(camPos);
    camera.lookAt(0.32, lerp(1.12, 1.38, pDive), 0.24);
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
