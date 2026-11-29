/**
 * core/camera_presets.js
 * 5 Micro-POV camera archetypes + deterministic PRNG, easing, micro-shake, whip-pan, Dutch tilt,
 * and world-to-screen projection helper for Golden Hero Zone auditing.
 */
import * as THREE from 'three';

/* ======================== DETERMINISTIC MATH & EASING ======================== */

export function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function invLerp(a, b, v) {
  if (a === b) return 0;
  return clamp((v - a) / (b - a), 0, 1);
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeInOutCubic(t) {
  t = clamp(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutCubic(t) {
  t = clamp(t);
  return 1 - Math.pow(1 - t, 3);
}

export function easeInCubic(t) {
  t = clamp(t);
  return t * t * t;
}

export function easeOutQuad(t) {
  t = clamp(t);
  return 1 - (1 - t) * (1 - t);
}

export function easeInExpo(t) {
  t = clamp(t);
  return t === 0 ? 0 : Math.pow(2, 10 * t - 10);
}

export function easeOutBack(t, c1 = 1.70158) {
  t = clamp(t);
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** Deterministic PRNG (Mulberry32) — zero Math.random() drift */
export function mulberry32(seed = 1337) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth deterministic 1D pseudo-noise in [-1, 1] */
export function hash1D(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2 - 1;
}

export function noise1D(x) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash1D(i), hash1D(i + 1), u);
}

export function fbm1D(x, octaves = 3) {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise1D(x * freq + o * 19.37);
    freq *= 2.07;
    amp *= 0.48;
  }
  return sum;
}

/* ======================== 5 POV CAMERA ARCHETYPES ======================== */

export const CAMERA_ARCHETYPES = {
  insect_ground: {
    name: 'insect_ground',
    defaultFov: 68,
    near: 0.012,
    far: 30,
    shakeAmp: 0.008,
    shakeFreq: 18,
    rollAmp: 0.035,
    description: 'Low macro ground/wall POV with tactile high-frequency footstep micro-shake',
  },
  aerial_erratic: {
    name: 'aerial_erratic',
    defaultFov: 76,
    near: 0.012,
    far: 35,
    shakeAmp: 0.018,
    shakeFreq: 11,
    rollAmp: 0.32,
    description: 'Chaotic gliding/flying POV with aggressive Dutch tilt banking & turbulence',
  },
  fluid_float: {
    name: 'fluid_float',
    defaultFov: 58,
    near: 0.01,
    far: 30,
    shakeAmp: 0.012,
    shakeFreq: 2.2,
    rollAmp: 0.08,
    description: 'Zero-G organic drifting POV for inside-body / liquid micro-environments',
  },
  static_object_pov: {
    name: 'static_object_pov',
    defaultFov: 54,
    near: 0.015,
    far: 30,
    shakeAmp: 0.002,
    shakeFreq: 3.5,
    rollAmp: 0.01,
    description: 'Anchored object POV (charger, clock, bowl) with subtle breathing & reaction jolts',
  },
  human_first_person: {
    name: 'human_first_person',
    defaultFov: 60,
    near: 0.02,
    far: 50,
    shakeAmp: 0.006,
    shakeFreq: 4.5,
    rollAmp: 0.018,
    description: 'Eye-level human POV with natural handheld sway and walk bob',
  },
};

/* ======================== CAMERA MODIFIERS ======================== */

const _tmpForward = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpUp = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();

/**
 * Configure camera base pose + FOV cleanly from an archetype preset.
 */
export function applyCameraPreset(camera, archetypeName, pos, target, opts = {}) {
  const preset = CAMERA_ARCHETYPES[archetypeName] || CAMERA_ARCHETYPES.insect_ground;
  const fov = opts.fov ?? preset.defaultFov;
  camera.fov = fov;
  camera.near = opts.near ?? preset.near;
  camera.far = opts.far ?? preset.far;
  camera.updateProjectionMatrix();

  camera.up.copy(opts.up || new THREE.Vector3(0, 1, 0));
  camera.position.copy(pos);
  camera.lookAt(target);
}

/**
 * Deterministic handheld / footstep / impact micro-shake in camera local axes.
 */
export function applyMicroShake(camera, t, intensity = 1.0, freq = 18.0, seed = 1) {
  if (intensity <= 0) return;
  const sx = fbm1D(t * freq + seed * 7.1) * intensity;
  const sy = fbm1D(t * freq + seed * 13.7 + 100) * intensity;
  const sr = fbm1D(t * freq * 0.6 + seed * 23.3 + 200) * intensity * 1.4;

  _tmpRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
  _tmpUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
  camera.position.addScaledVector(_tmpRight, sx);
  camera.position.addScaledVector(_tmpUp, sy);
  applyDutchTilt(camera, sr);
}

/**
 * Smooth whip-pan or whip-tilt rotation between two lookAt targets with dramatic S-curve acceleration.
 */
export function applyWhipPan(camera, pos, fromTarget, toTarget, progress, opts = {}) {
  const p = clamp(progress, 0, 1);
  // Crisp fast whip curve (slow start -> explosive middle -> crisp settle with tiny overshoot)
  const w = p < 0.82
    ? easeInOutCubic(p / 0.82) * 1.03
    : lerp(1.03, 1.0, smoothstep(0.82, 1.0, p));

  const look = new THREE.Vector3().lerpVectors(fromTarget, toTarget, w);
  camera.up.copy(opts.up || new THREE.Vector3(0, 1, 0));
  camera.position.copy(pos);
  camera.lookAt(look);

  // Subtle FOV punch at peak whip velocity
  const vel = Math.sin(p * Math.PI);
  if (opts.fovPunch) {
    camera.fov += opts.fovPunch * vel;
    camera.updateProjectionMatrix();
  }
  if (opts.rollKick) {
    applyDutchTilt(camera, opts.rollKick * vel);
  }
}

/**
 * Roll the camera around its local viewing axis (Dutch tilt in radians).
 */
export function applyDutchTilt(camera, rollRadians) {
  if (!rollRadians) return;
  _tmpForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
  _tmpQuat.setFromAxisAngle(_tmpForward, rollRadians);
  camera.quaternion.premultiply(_tmpQuat);
}

/**
 * Project a 3D world point to 1080x1920 pixel coordinates for Golden Hero Zone auditing.
 */
export function worldToScreen(worldPos, camera, width = 1080, height = 1920) {
  camera.updateMatrixWorld();
  const v = worldPos.clone().project(camera);
  return {
    x: (v.x * 0.5 + 0.5) * width,
    y: (-v.y * 0.5 + 0.5) * height,
    ndcZ: v.z,
    inFront: v.z >= -1 && v.z <= 1,
  };
}
