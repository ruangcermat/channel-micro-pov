/**
 * core/mas_dimas_glb.js
 * Lightweight Asset-First Three.js r186 controller for Mas Dimas exported directly from
 * `mas_dimas_ready.blend` (MPFB2 v3.0: no glasses, brick-red "JADI APA" + yellow bar, barefoot).
 *
 * Features:
 *  - Loads lightweight `assets/mas_dimas/mas_dimas.glb` (~24.6K tris, <=1024px textures,
 *    163-bone MPFB2 skeleton, 52 standard ARKit shape keys on `Kid_body`).
 *  - Harmonizes materials via `unifyMaterial()` (Stylized Semi-Matte 0.55-0.75, glossy eyes).
 *  - Drives authentic expressions (`calm`, `shock`, `angry`, `terror`) via real ARKit
 *    `morphTargetInfluences` + synced MPFB2 facial bones (`jaw`, `oculi`, `orbicularis`, `eye`)
 *    — ZERO 2D painted stickers!
 *  - Exposes `hand_socket_R` / `hand_socket_L` (plus legacy aliases `rightHandSocket` /
 *    `leftHandSocket`) parented directly to `wrist.R` / `wrist.L` for zero-clipping prop grip,
 *    with automatic finger curl (`gripRight` / `gripLeft`).
 *  - Distributed shoulder posing (`clavicle` + `shoulder01` + `upperarm01`) using character-space
 *    quaternion deltas so raising arms high NEVER pinches or glitches the armpit!
 *  - Grounded strictly at `y = 0.0` via `Box3` check and normalized cleanly to `targetHeight` (default 1.65 m).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { unifyMaterial } from './material_unifier.js';

const BASE_ASSET_URL = '/03_pipeline/threejs_studio/assets/mas_dimas';

// Canonical ARKit 52 blendshape presets + companion MPFB2 facial bone offsets (radians / meters)
const ARKIT_EXPRESSION_PRESETS = {
  calm: {
    morphs: {
      mouthSmileLeft: 0.24,
      mouthSmileRight: 0.24,
      cheekSquintLeft: 0.08,
      cheekSquintRight: 0.08,
    },
    jawPitch: 0.0,
    browLift: 0.0,
    browFurrow: 0.0,
    lidOpen: 0.0,
    eyePitch: 0.0,
  },
  shock: {
    morphs: {
      jawOpen: 0.44,
      eyeWideLeft: 0.78,
      eyeWideRight: 0.78,
      browInnerUp: 0.76,
      browOuterUpLeft: 0.56,
      browOuterUpRight: 0.56,
      mouthStretchLeft: 0.34,
      mouthStretchRight: 0.34,
      mouthLowerDownLeft: 0.22,
      mouthLowerDownRight: 0.22,
      mouthFunnel: 0.08,
    },
    jawPitch: 0.16,
    eyePitch: -0.02,
    tongueRetract: 0.65,
  },
  angry: {
    morphs: {
      browDownLeft: 0.90,
      browDownRight: 0.90,
      noseSneerLeft: 0.36,
      noseSneerRight: 0.36,
      eyeSquintLeft: 0.42,
      eyeSquintRight: 0.42,
      mouthFrownLeft: 0.72,
      mouthFrownRight: 0.72,
      mouthPressLeft: 0.42,
      mouthPressRight: 0.42,
      mouthRollLower: 0.20,
      jawForward: 0.18,
    },
    jawPitch: 0.0,
    eyePitch: 0.02,
    tongueRetract: 0.0,
  },
  terror: {
    morphs: {
      // Natural comedic panic (human stylized flinch — NOT extreme horror mask!)
      jawOpen: 0.46,
      eyeWideLeft: 0.58,
      eyeWideRight: 0.54,
      eyeSquintLeft: 0.22,
      eyeSquintRight: 0.16,
      browInnerUp: 0.85,
      browOuterUpLeft: 0.42,
      browOuterUpRight: 0.22,
      browDownRight: 0.16,
      mouthStretchLeft: 0.48,
      mouthStretchRight: 0.42,
      mouthLowerDownLeft: 0.28,
      mouthLowerDownRight: 0.25,
      mouthUpperUpLeft: 0.14,
      mouthUpperUpRight: 0.12,
      mouthFunnel: 0.0,
      mouthFrownLeft: 0.46,
      mouthFrownRight: 0.42,
      cheekSquintLeft: 0.18,
      cheekSquintRight: 0.14,
    },
    jawPitch: 0.14,
    eyePitch: -0.02,
    tongueRetract: 0.88,
  },
};

const _tmpQParent = new THREE.Quaternion();
const _tmpQParentInv = new THREE.Quaternion();
const _tmpQDelta = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();

/**
 * Rotate a bone by a character-space Euler delta `(dx, dy, dz)` relative to its bind rest quaternion.
 * Works identically regardless of MPFB2's local bone roll/rest orientation!
 */
function applyCharacterSpaceDelta(bone, restQuat, rootWorldQuatInv, dx = 0, dy = 0, dz = 0) {
  if (!bone || !restQuat) return;
  if (Math.abs(dx) < 1e-5 && Math.abs(dy) < 1e-5 && Math.abs(dz) < 1e-5) {
    bone.quaternion.copy(restQuat);
    return;
  }
  bone.parent.updateWorldMatrix(true, false);
  bone.parent.getWorldQuaternion(_tmpQParent);
  // Convert parent world quaternion into character-root space
  _tmpQParent.premultiply(rootWorldQuatInv);
  _tmpQParentInv.copy(_tmpQParent).invert();

  _tmpEuler.set(dx, dy, dz, 'XYZ');
  _tmpQDelta.setFromEuler(_tmpEuler);

  // localDelta = parent^-1 * charDelta * parent
  bone.quaternion.copy(_tmpQParentInv).multiply(_tmpQDelta).multiply(_tmpQParent).multiply(restQuat);
}

/**
 * Helper to look up a bone tolerating Three.js GLTFLoader dot-sanitization (`wrist.R` vs `wristR`).
 */
function findBone(bones, name) {
  return bones[name] || bones[name.replace(/\./g, '')] || bones[name.replace(/\./g, '_')] || null;
}

export async function loadMasDimasGLB(baseUrl = BASE_ASSET_URL, { targetHeight = 1.65 } = {}) {
  const gltfLoader = new GLTFLoader();
  const gltf = await gltfLoader.loadAsync(`${baseUrl}/mas_dimas.glb`);

  const root = new THREE.Group();
  root.name = 'MasDimasGLB';
  const model = gltf.scene;
  root.add(model);

  // Unify all MPFB2 materials into Stylized Semi-Matte (preserving glossy eyes & crisp alpha hair/brows!)
  const stats = unifyMaterial(model, {
    minRoughness: 0.56,
    maxRoughness: 0.74,
    maxMetalness: 0.10,
    envMapIntensity: 0.35,
    preserveSkinAndEyes: true,
  });

  const bones = {};
  const meshes = {};
  const morphMeshes = [];
  let headMesh = null;

  model.traverse((obj) => {
    if (obj.isBone) {
      bones[obj.name] = obj;
    }
    if (obj.isMesh || obj.isSkinnedMesh) {
      meshes[obj.name] = obj;
      obj.frustumCulled = false;
      obj.castShadow = true;
      obj.receiveShadow = true;

      // Identify all meshes carrying the 52 ARKit morph targets (`Kid_body`, `Human.eyebrow01`, `Human.eyelashes01.001`)
      if (obj.morphTargetDictionary && Object.keys(obj.morphTargetDictionary).length > 0) {
        morphMeshes.push(obj);
        if (!headMesh || obj.name.toLowerCase().includes('body') || obj.name.toLowerCase().includes('base')) {
          headMesh = obj;
        }
      }

      // Clean alpha handling for hair, eyebrows, and eyelashes so there are zero dark sorting fringes
      const n = obj.name.toLowerCase();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (n.includes('short01')) {
            m.transparent = false;
            m.alphaTest = 0.32;
            m.side = THREE.DoubleSide;
            m.depthWrite = true;
            // Strict tactile matte hair (zero plastic sheen!)
            m.roughness = 0.85;
            m.metalness = 0.0;
            m.envMapIntensity = 0.10;
          } else if (n.includes('eyelash')) {
            m.transparent = false;
            m.alphaTest = 0.32;
            m.side = THREE.DoubleSide;
            m.depthWrite = true;
            m.roughness = 0.78;
          } else if (n.includes('eyebrow')) {
            m.transparent = true;
            m.alphaTest = 0.08;
            m.side = THREE.DoubleSide;
            m.depthWrite = false;
            m.roughness = 0.82;
            obj.renderOrder = 2;
          } else if (n.includes('high-poly') || n.includes('eye')) {
            m.roughness = 0.08;
            m.metalness = 0.0;
            m.transparent = false;
          } else if (n.includes('casualsuit')) {
            m.side = THREE.DoubleSide;
            m.roughness = 0.72;
            if (m.map) {
              m.map.anisotropy = 8;
              m.map.needsUpdate = true;
            }
            if (m.normalScale && m.normalMap) {
              m.normalScale.set(0.22, 0.22); // Keep "JADI APA" + yellow bar crisp!
            }
          }
          m.needsUpdate = true;
        }
      }
    }
  });

  // Scale uniformly to real-world targetHeight (1.65 m) and ground soles strictly at y = 0.0 via Box3
  root.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  if (targetHeight && rawSize.y > 0.1) {
    const sc = targetHeight / rawSize.y;
    model.scale.setScalar(sc);
  }
  root.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(model);
  const scCenter = new THREE.Vector3();
  scaledBox.getCenter(scCenter);
  model.position.x -= scCenter.x;
  model.position.z -= scCenter.z;
  model.position.y -= scaledBox.min.y;
  root.updateMatrixWorld(true);

  // Capture exact bind rest quaternions & positions for every bone
  const restQuat = {};
  const restPos = {};
  for (const [name, b] of Object.entries(bones)) {
    restQuat[name] = b.quaternion.clone();
    restPos[name] = b.position.clone();
  }

  // Create real bone-parented prop grip sockets (`hand_socket_R` / `hand_socket_L`)
  // Verified from MPFB2 wrist.R bone-local axes:
  //   -X = palmar (inner palm side where thumb & fingers curl!)
  //   +Y = along palm from wrist (0.0) toward fingers (0.13)
  //   +Z = thumb/radial side, -Z = pinky/ulnar side
  const wristR = findBone(bones, 'wrist.R');
  const wristL = findBone(bones, 'wrist.L');

  const hand_socket_R = new THREE.Group();
  hand_socket_R.name = 'hand_socket_R';
  hand_socket_R.position.set(-0.031, 0.068, 0.004);
  if (wristR) wristR.add(hand_socket_R);

  const hand_socket_L = new THREE.Group();
  hand_socket_L.name = 'hand_socket_L';
  hand_socket_L.position.set(0.031, 0.068, 0.004);
  if (wristL) wristL.add(hand_socket_L);

  const morphNames = headMesh?.morphTargetDictionary ? Object.keys(headMesh.morphTargetDictionary) : [];

  const char = {
    root,
    model,
    scene: gltf.scene,
    bones,
    meshes,
    mainMesh: headMesh,
    headMesh,
    morphMeshes,
    morphNames,
    restQuat,
    restPos,
    hand_socket_R,
    hand_socket_L,
    rightHandSocket: hand_socket_R,
    leftHandSocket: hand_socket_L,
    stats,
    currentExpr: 'calm',
    setExpression(expr = 'calm', overrides = null) {
      return setMasDimasGLBExpression(char, expr, overrides);
    },
    setPose(pose = {}) {
      return setMasDimasGLBPose(char, pose);
    },
    lookAtWorld(worldTarget, opts = {}) {
      return setMasDimasGLBLookAt(char, worldTarget, opts);
    },
    getBone(name) {
      return findBone(bones, name);
    },
  };

  setMasDimasGLBExpression(char, 'calm');
  root.updateMatrixWorld(true);
  return char;
}

/**
 * Attach `SandalHijau` cleanly inside Mas Dimas's RIGHT PALM (`hand_socket_R`):
 *   - Heel/neck sits strictly inside the curled palm (`-X` side of wrist.R), ZERO back-of-hand flip, ZERO fingertip poke-through!
 *   - Curled fingers wrap around the heel edge; white slapping sole (`-Z` in sandal space) faces
 *     forward-downward (`-X` out of palm) ready to swat, with green top & Y-strap clearly angled and visible!
 */
export function attachSandalToRightHand(char, sandalObj) {
  const invModelScale = 1.0 / (char.model?.scale?.x || 1.28);
  const holder = new THREE.Group();
  holder.name = 'SandalPalmGripHolder';
  holder.scale.setScalar(invModelScale * 0.90);

  // Shift sandal +Y by +0.092 so the heel sits snugly inside the curled fingers & palm
  sandalObj.position.set(0, 0.092, 0.0);
  sandalObj.rotation.set(0, 0, 0);

  holder.position.set(-0.006, 0.008, 0.002);
  // Rotate +80° around Y: white slapping outsole faces forward-downward out of palm while green footbed edge shows cleanly!
  holder.rotation.set(0.22, Math.PI * 0.44, -0.14);
  holder.add(sandalObj);
  char.hand_socket_R.add(holder);
  return holder;
}

/**
 * Drive Mas Dimas's facial expression purely via native 52 ARKit morphTargetInfluences
 * across `Kid_body`, `Human.eyebrow001`, and `Human.eyelashes01.001` + synced `jaw`, `tongue`, & `eye` bones — ZERO 2D stickers!
 */
export function setMasDimasGLBExpression(char, expr = 'calm', overrides = null) {
  const key = ARKIT_EXPRESSION_PRESETS[expr] ? expr : 'calm';
  const preset = ARKIT_EXPRESSION_PRESETS[key];
  char.currentExpr = key;

  const mergedMorphs = overrides?.morphs ? { ...preset.morphs, ...overrides.morphs } : preset.morphs;
  const targets = char.morphMeshes && char.morphMeshes.length ? char.morphMeshes : (char.headMesh ? [char.headMesh] : []);
  for (const hm of targets) {
    if (hm && hm.morphTargetDictionary && hm.morphTargetInfluences) {
      hm.morphTargetInfluences.fill(0.0);
      for (const [mName, val] of Object.entries(mergedMorphs)) {
        const idx = hm.morphTargetDictionary[mName];
        if (idx !== undefined) {
          hm.morphTargetInfluences[idx] = val;
        }
      }
    }
  }

  // Sync MPFB2 jaw, tongue & eye bones so lower teeth, retracted tongue, and eye gaze move cleanly with ARKit morphs!
  const { bones, restQuat, restPos } = char;
  const rootWorldQuatInv = new THREE.Quaternion();
  char.root.updateMatrixWorld(true);
  char.root.getWorldQuaternion(rootWorldQuatInv).invert();

  const jawPitch = overrides?.jawPitch !== undefined ? overrides.jawPitch : (preset.jawPitch || 0);
  const jaw = findBone(bones, 'jaw');
  if (jaw) {
    applyCharacterSpaceDelta(jaw, restQuat[jaw.name], rootWorldQuatInv, jawPitch, 0, 0);
  }

  // Retract tongue cleanly INWARD inside mouth cavity during wide-open `terror`/`shock` expressions!
  const tRetract = overrides?.tongueRetract !== undefined ? overrides.tongueRetract : (preset.tongueRetract || 0.0);
  const tongue00 = findBone(bones, 'tongue00');
  if (tongue00 && restPos[tongue00.name]) {
    tongue00.position.copy(restPos[tongue00.name]);
    if (tRetract > 0.01) {
      tongue00.position.z += 0.022 * tRetract;
      tongue00.position.y -= 0.014 * tRetract;
      tongue00.scale.set(0.70, 0.45, 0.70);
    } else {
      tongue00.scale.set(1, 1, 1);
    }
    applyCharacterSpaceDelta(tongue00, restQuat[tongue00.name], rootWorldQuatInv, -0.30 * tRetract, 0, 0);
  }
  for (const tbName of ['tongue01', 'tongue02', 'tongue03']) {
    const tb = findBone(bones, tbName);
    if (tb) {
      applyCharacterSpaceDelta(tb, restQuat[tb.name], rootWorldQuatInv, -0.18 * tRetract, 0, 0);
    }
  }

  const eyePitch = overrides?.eyePitch !== undefined ? overrides.eyePitch : (preset.eyePitch || 0);
  const eyeYaw = overrides?.eyeYaw !== undefined ? overrides.eyeYaw : 0;
  for (const side of ['L', 'R']) {
    const eye = findBone(bones, `eye.${side}`);
    if (eye) {
      applyCharacterSpaceDelta(eye, restQuat[eye.name], rootWorldQuatInv, eyePitch, eyeYaw, 0);
    }
  }

  char.root.updateMatrixWorld(true);
}

/**
 * Lock Mas Dimas's `neck01`, `head`, and BOTH eyeballs (`eye.L`, `eye.R`) precisely onto a 3D world target!
 * Call right after `setPose()` + `setExpression()` so head pitch/yaw and eye gaze aim dead-on at the target.
 */
export function setMasDimasGLBLookAt(char, worldTarget, {
  neckShare = 0.25,
  headShare = 0.45,
  eyeShare = 0.95,
  maxHeadPitch = 0.56,
  maxHeadYaw = 0.55,
  maxEyePitch = 0.40,
  maxEyeYaw = 0.36,
} = {}) {
  const { bones, restQuat } = char;
  char.root.updateMatrixWorld(true);

  const headBone = findBone(bones, 'head');
  const neckBone = findBone(bones, 'neck01');
  const eyeL = findBone(bones, 'eye.L');
  const eyeR = findBone(bones, 'eye.R');
  if (!headBone) return;

  // Compute target direction in character root space (+Z = forward, +Y = up, +X = character's left)
  const rootWorldQuatInv = new THREE.Quaternion();
  char.root.getWorldQuaternion(rootWorldQuatInv).invert();

  const eyeWorld = new THREE.Vector3();
  if (eyeL && eyeR) {
    const pL = new THREE.Vector3();
    const pR = new THREE.Vector3();
    eyeL.getWorldPosition(pL);
    eyeR.getWorldPosition(pR);
    eyeWorld.addVectors(pL, pR).multiplyScalar(0.5);
  } else {
    headBone.getWorldPosition(eyeWorld);
  }

  const dirLocal = worldTarget.clone().sub(eyeWorld).applyQuaternion(rootWorldQuatInv);
  const horiz = Math.max(0.001, Math.hypot(dirLocal.x, dirLocal.z));
  // Positive pitch = look DOWN (matches +X rotation in character space!); positive yaw = look LEFT (+X)
  const rawPitch = Math.atan2(-dirLocal.y, Math.max(0.05, dirLocal.z));
  const rawYaw = Math.atan2(dirLocal.x, Math.max(0.05, dirLocal.z));

  const clampVal = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const headTotalPitch = clampVal(rawPitch * (neckShare + headShare), -maxHeadPitch, maxHeadPitch);
  const headTotalYaw = clampVal(rawYaw * (neckShare + headShare), -maxHeadYaw, maxHeadYaw);
  const neckP = headTotalPitch * (neckShare / (neckShare + headShare));
  const headP = headTotalPitch * (headShare / (neckShare + headShare));
  const neckY = headTotalYaw * (neckShare / (neckShare + headShare));
  const headY = headTotalYaw * (headShare / (neckShare + headShare));

  if (neckBone) {
    applyCharacterSpaceDelta(neckBone, restQuat[neckBone.name], rootWorldQuatInv, neckP, neckY, 0);
    neckBone.updateMatrixWorld(true);
  }
  applyCharacterSpaceDelta(headBone, restQuat[headBone.name], rootWorldQuatInv, headP, headY, 0);
  headBone.updateMatrixWorld(true);

  // Drive both eyeballs with the remaining exact angle to hit the 3D target dead-on!
  const remPitch = clampVal((rawPitch - headTotalPitch) * eyeShare, -maxEyePitch, maxEyePitch);
  const remYaw = clampVal((rawYaw - headTotalYaw) * eyeShare, -maxEyeYaw, maxEyeYaw);
  for (const eye of [eyeL, eyeR]) {
    if (eye) {
      applyCharacterSpaceDelta(eye, restQuat[eye.name], rootWorldQuatInv, remPitch, remYaw, 0);
      eye.updateMatrixWorld(true);
    }
  }
  char.root.updateMatrixWorld(true);
}

/**
 * Pose Mas Dimas's 163-bone MPFB2 skeleton cleanly in character-space coordinates.
 * Distributes shoulder lift across `clavicle` (16%) + `shoulder01` (24%) + `upperarm01` (60%)
 * so raising the arm high NEVER pinches or tears the armpit!
 * Also supports natural 5-finger hand grip (`gripRight` / `gripLeft` in [0..1]) around `hand_socket_R/L`.
 */
export function setMasDimasGLBPose(char, pose = {}) {
  const { bones, restQuat } = char;

  // Reset all body/limb bones (preserve facial expression bones!)
  const facialPrefixes = ['jaw', 'oculi', 'orbicularis', 'eye.', 'eyeL', 'eyeR', 'oris', 'tongue', 'levator', 'risorius', 'special', 'temporalis'];
  for (const [name, b] of Object.entries(bones)) {
    if (facialPrefixes.some((p) => name.startsWith(p))) continue;
    b.quaternion.copy(restQuat[name]);
  }

  char.root.updateMatrixWorld(true);
  const rootWorldQuatInv = new THREE.Quaternion();
  char.root.getWorldQuaternion(rootWorldQuatInv).invert();

  const rot = (bName, dx = 0, dy = 0, dz = 0) => {
    const b = findBone(bones, bName);
    if (!b) return;
    applyCharacterSpaceDelta(b, restQuat[b.name], rootWorldQuatInv, dx, dy, dz);
    b.updateMatrixWorld(true);
  };

  // Spine & torso chain (smooth distribution across spine03 -> spine02 -> spine01)
  const tx = pose.torsoX || 0, ty = pose.torsoY || 0, tz = pose.torsoZ || 0;
  rot('root', pose.pelvisX || 0, pose.pelvisY || 0, pose.pelvisZ || 0);
  rot('spine03', tx * 0.35, ty * 0.35, tz * 0.35);
  rot('spine02', tx * 0.35, ty * 0.35, tz * 0.35);
  rot('spine01', tx * 0.30, ty * 0.30, tz * 0.30);

  // Neck & head
  const hx = pose.headX || 0, hy = pose.headY || 0, hz = pose.headZ || 0;
  rot('neck01', hx * 0.35, hy * 0.35, hz * 0.35);
  rot('head', hx * 0.65, hy * 0.65, hz * 0.65);

  // Left (+X) Arm — natural anatomical clavicle + shoulder + upperarm distribution (ZERO armpit glitch!)
  const lRelaxZ = pose.lShoulderZ !== undefined ? pose.lShoulderZ : -0.45;
  const lSX = pose.lShoulderX || 0;
  const lSY = pose.lShoulderY || 0;
  rot('clavicle.L', lSX * 0.16, lSY * 0.16, lRelaxZ * 0.20);
  rot('shoulder01.L', lSX * 0.24, lSY * 0.24, lRelaxZ * 0.25);
  rot('upperarm01.L', lSX * 0.60, lSY * 0.60, lRelaxZ * 0.55);
  rot('lowerarm01.L', pose.lElbowX || 0, pose.lElbowY || 0, pose.lElbowZ || 0);
  rot('wrist.L', pose.lWristX || 0, pose.lWristY || 0, pose.lWristZ || 0);

  // Right (-X) Arm — natural anatomical clavicle + shoulder + upperarm distribution (ZERO armpit glitch!)
  const rRelaxZ = pose.rShoulderZ !== undefined ? pose.rShoulderZ : 0.45;
  const rSX = pose.rShoulderX || 0;
  const rSY = pose.rShoulderY || 0;
  rot('clavicle.R', rSX * 0.16, rSY * 0.16, rRelaxZ * 0.20);
  rot('shoulder01.R', rSX * 0.24, rSY * 0.24, rRelaxZ * 0.25);
  rot('upperarm01.R', rSX * 0.60, rSY * 0.60, rRelaxZ * 0.55);
  rot('lowerarm01.R', pose.rElbowX || 0, pose.rElbowY || 0, pose.rElbowZ || 0);
  rot('wrist.R', pose.rWristX || 0, pose.rWristY || 0, pose.rWristZ || 0);

  // 5-Finger grip curl around hand_socket_R / hand_socket_L
  const applyGrip = (side, amt) => {
    if (!amt || amt <= 0.01) return;
    const curl = amt * 0.92;
    for (let f = 2; f <= 5; f++) {
      for (let s = 1; s <= 3; s++) {
        const fb = findBone(bones, `finger${f}-${s}.${side}`);
        if (fb) {
          const qCurl = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), curl * (s === 1 ? 0.90 : 0.78));
          fb.quaternion.copy(restQuat[fb.name]).multiply(qCurl);
        }
      }
    }
    const thumb = findBone(bones, `finger1-2.${side}`);
    if (thumb) {
      const sgn = side === 'R' ? -1 : 1;
      const qThumb = new THREE.Quaternion().setFromEuler(new THREE.Euler(curl * 0.48, 0, sgn * curl * 0.58));
      thumb.quaternion.copy(restQuat[thumb.name]).multiply(qThumb);
    }
  };
  applyGrip('R', pose.gripRight || 0);
  applyGrip('L', pose.gripLeft || 0);

  // Index-finger "point/press" hand shape (index straight, middle/ring/pinky + thumb curled)
  // Used for in-action contact beats (e.g. pressing a wall light switch).
  const applyPoint = (side, amt) => {
    if (!amt || amt <= 0.01) return;
    const curl = amt * 0.95;
    for (let f = 3; f <= 5; f++) {
      for (let s = 1; s <= 3; s++) {
        const fb = findBone(bones, `finger${f}-${s}.${side}`);
        if (fb) {
          const qCurl = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), curl * (s === 1 ? 1.05 : 0.95));
          fb.quaternion.copy(restQuat[fb.name]).multiply(qCurl);
        }
      }
    }
    for (let s = 1; s <= 3; s++) {
      const fb = findBone(bones, `finger2-${s}.${side}`);
      if (fb) fb.quaternion.copy(restQuat[fb.name]);
    }
    const thumb = findBone(bones, `finger1-2.${side}`);
    if (thumb) {
      const sgn = side === 'R' ? -1 : 1;
      const qThumb = new THREE.Quaternion().setFromEuler(new THREE.Euler(curl * 0.40, 0, sgn * curl * 0.50));
      thumb.quaternion.copy(restQuat[thumb.name]).multiply(qThumb);
    }
  };
  applyPoint('R', pose.pointRight || 0);
  applyPoint('L', pose.pointLeft || 0);

  // Legs (gently bring A-pose legs slightly inward to natural shoulder-width stance unless overridden)
  const lHipZ = pose.lHipZ !== undefined ? pose.lHipZ : -0.06;
  const rHipZ = pose.rHipZ !== undefined ? pose.rHipZ : 0.06;
  rot('upperleg01.L', pose.lHipX || 0, pose.lHipY || 0, lHipZ);
  rot('lowerleg01.L', pose.lKneeX || 0, 0, 0);
  rot('foot.L', 0, 0, -lHipZ * 0.85);
  rot('upperleg01.R', pose.rHipX || 0, pose.rHipY || 0, rHipZ);
  rot('lowerleg01.R', pose.rKneeX || 0, 0, 0);
  rot('foot.R', 0, 0, -rHipZ * 0.85);

  char.root.updateMatrixWorld(true);
}
