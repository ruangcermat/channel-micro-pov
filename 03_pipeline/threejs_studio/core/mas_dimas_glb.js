/**
 * core/mas_dimas_glb.js
 * Three.js r186 loader & animation/expression controller for the
 * `tencent/Hunyuan3D-2mv` (multi-view 384^3 sculpt) + `plugin-character`
 * (18-bone geodesic rig) Tactile Matte Polymer Clay Mas Dimas GLB asset.
 *
 * Anti-Slop / Anti-Horror 3D Facial Architecture:
 *  - ZERO 2D painted white-circle eyes or flat 2D cartoon mouths on the texture!
 *  - Real 3D glossy spherical eyeballs (rich warm dark-brown iris + dual Pixar catchlights)
 *    nested flush inside sculpted 3D eye sockets, attached to `bones.head`.
 *  - Real 3D matte-clay upper & lower eyelids with subtle dark upper lash-rims that
 *    glide smoothly over the eyeballs for `calm`, `angry`, `shock`, `terror`, and blinking.
 *  - Real 3D sculpted tapered matte-charcoal clay eyebrows following the brow ridge.
 *  - Smooth 3D facial morph targets (`mouthFrown`, `mouthOpen`) paired with a clean
 *    recessed 3D inner mouth cavity (warm maroon interior, smooth rounded upper teeth bar,
 *    and sculpted clay tongue) revealed ONLY when the 3D lips open (`shock` / `terror`).
 *  - Exposes real bone-attached hand sockets (`rightHandSocket`, `leftHandSocket`) and
 *    `setMasDimasGLBPose()` / `setMasDimasGLBExpression()`.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE_ASSET_URL = '/03_pipeline/threejs_studio/assets/mas_dimas';

// Head bone world rest Y = 1.335 m; all facial offsets below are in head-local meters
const HEAD_BONE_Y = 1.335;
const EYE_X = 0.0535;
const EYE_Y_LOCAL = 1.466 - HEAD_BONE_Y; // +0.131 m
const EYE_Z_LOCAL = 0.1215;
const EYE_RADIUS = 0.0226;

/**
 * Generate a crisp 512x256 equirectangular Pixar-clay eyeball texture facing +Z.
 * In Three.js SphereGeometry, u=0.50 sits on +X; rotating eyeball by -Math.PI/2 around Y
 * maps +X straight onto +Z (forward)!
 */
function createGlossyEyeTexture() {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Warm natural ivory sclera (never harsh neon white!)
  ctx.fillStyle = '#efe8de';
  ctx.fillRect(0, 0, W, H);

  const cx = W * 0.5;
  const cy = H * 0.5;
  const sclGrad = ctx.createRadialGradient(cx, cy, 26, cx, cy, 130);
  sclGrad.addColorStop(0.0, '#faf7f2');
  sclGrad.addColorStop(0.55, '#f0e9df');
  sclGrad.addColorStop(1.0, '#d8cbbe');
  ctx.fillStyle = sclGrad;
  ctx.fillRect(0, 0, W, H);

  // Warm, generous, appealing Pixar/Aardman clay iris (~34 deg half-angle, matches mas_dimas_closeup.jpg 1:1!)
  const irisR = 52;

  // Soft outer limbal ring
  const limbGrad = ctx.createRadialGradient(cx, cy, irisR * 0.80, cx, cy, irisR * 1.10);
  limbGrad.addColorStop(0.0, 'rgba(24, 12, 5, 0.96)');
  limbGrad.addColorStop(0.75, 'rgba(24, 12, 5, 0.65)');
  limbGrad.addColorStop(1.0, 'rgba(24, 12, 5, 0.0)');
  ctx.fillStyle = limbGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 1.10, 0, Math.PI * 2);
  ctx.fill();

  // Rich warm dark espresso-brown iris
  const irisGrad = ctx.createRadialGradient(cx, cy + 8, 5, cx, cy, irisR);
  irisGrad.addColorStop(0.0, '#62381c');
  irisGrad.addColorStop(0.55, '#3e1f0e');
  irisGrad.addColorStop(0.86, '#241006');
  irisGrad.addColorStop(1.0, '#180a04');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle warm amber-chestnut lower iris bounce glow
  const bounceGrad = ctx.createRadialGradient(cx + 2, cy + 19, 3, cx + 2, cy + 19, 28);
  bounceGrad.addColorStop(0.0, 'rgba(150, 92, 46, 0.56)');
  bounceGrad.addColorStop(1.0, 'rgba(150, 92, 46, 0.0)');
  ctx.fillStyle = bounceGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // Deep velvety pupil (warm friendly proportion matching mas_dimas_closeup.jpg!)
  const pupilR = 26;
  const pupGrad = ctx.createRadialGradient(cx, cy, pupilR * 0.65, cx, cy, pupilR * 1.12);
  pupGrad.addColorStop(0.0, '#0a0502');
  pupGrad.addColorStop(0.82, '#0f0704');
  pupGrad.addColorStop(1.0, 'rgba(15, 7, 4, 0.0)');
  ctx.fillStyle = pupGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, pupilR * 1.12, 0, Math.PI * 2);
  ctx.fill();

  // Crisp primary upper-left catchlight + subtle secondary lower-right catchlight
  ctx.fillStyle = 'rgba(255, 253, 248, 0.96)';
  ctx.beginPath();
  ctx.ellipse(cx - 16, cy - 15, 9.2, 7.6, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 250, 242, 0.55)';
  ctx.beginPath();
  ctx.arc(cx + 15, cy + 14, 3.6, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create one complete 3D eye assembly (eyeball + upper clay eyelid w/ lash rim + lower clay eyelid)
 * positioned in head-local space.
 */
function buildSingleEyeRig(sign, eyeTex, claySkinMat, lashMat) {
  const socket = new THREE.Group();
  socket.name = sign > 0 ? 'eyeSocketL' : 'eyeSocketR';
  socket.position.set(sign * EYE_X, EYE_Y_LOCAL, EYE_Z_LOCAL);

  const ballGeo = new THREE.SphereGeometry(EYE_RADIUS, 32, 24);
  const ballMat = new THREE.MeshPhysicalMaterial({
    map: eyeTex,
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 0.90,
    clearcoatRoughness: 0.05,
  });
  const eyeball = new THREE.Mesh(ballGeo, ballMat);
  eyeball.rotation.y = -Math.PI * 0.5;
  eyeball.castShadow = false;
  eyeball.receiveShadow = true;
  const eyeGaze = new THREE.Group();
  eyeGaze.add(eyeball);
  socket.add(eyeGaze);

  // Sculpted 3D Clay Upper Eyelid hugging eyeball tightly (+0.9mm) with crisp dark upper lashline
  const lidR = EYE_RADIUS + 0.0009;
  const upperLidPivot = new THREE.Group();
  const upperCapGeo = new THREE.SphereGeometry(lidR, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.50);
  const upperCap = new THREE.Mesh(upperCapGeo, claySkinMat);
  upperCap.castShadow = false;
  upperCap.receiveShadow = true;
  upperLidPivot.add(upperCap);

  const lashGeo = new THREE.TorusGeometry(lidR + 0.0004, 0.00175, 10, 28, Math.PI * 0.86);
  const lashRim = new THREE.Mesh(lashGeo, lashMat);
  lashRim.rotation.x = Math.PI * 0.5;
  lashRim.rotation.z = Math.PI * 0.07;
  upperLidPivot.add(lashRim);

  upperLidPivot.rotation.y = -sign * 0.12;
  socket.add(upperLidPivot);

  // Subtle tucked 3D Clay Lower Eyelid (sits flush inside socket rim, no clunky ridge!)
  const lowerLidPivot = new THREE.Group();
  const lowerCapGeo = new THREE.SphereGeometry(lidR - 0.0002, 28, 14, 0, Math.PI * 2, Math.PI * 0.54, Math.PI * 0.46);
  const lowerCap = new THREE.Mesh(lowerCapGeo, claySkinMat);
  lowerCap.castShadow = false;
  lowerCap.receiveShadow = true;
  lowerLidPivot.add(lowerCap);
  lowerLidPivot.rotation.y = -sign * 0.12;
  socket.add(lowerLidPivot);

  return { socket, eyeGaze, upperLidPivot, lowerLidPivot };
}

/**
 * Create a clean, full tapered 3D sculpted matte-charcoal clay eyebrow matching mas_dimas_closeup.jpg.
 */
function buildSculptedBrow(sign, browMat) {
  const pivot = new THREE.Group();
  pivot.name = sign > 0 ? 'browL' : 'browR';
  pivot.position.set(sign * 0.054, 1.499 - HEAD_BONE_Y, 0.1485);

  const pts = [
    new THREE.Vector3(-sign * 0.028, -0.0020,  0.0005),
    new THREE.Vector3(-sign * 0.006,  0.0022,  0.0030),
    new THREE.Vector3( sign * 0.016,  0.0016, -0.0002),
    new THREE.Vector3( sign * 0.032, -0.0040, -0.0098),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const segs = 20;
  const radSegs = 12;
  const geo = new THREE.TubeGeometry(curve, segs, 0.0066, radSegs, false);

  const pos = geo.attributes.position;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const center = curve.getPointAt(t);
    const taper = 1.06 - 0.42 * (t * t);
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      const dx = (pos.getX(idx) - center.x) * taper;
      const dy = (pos.getY(idx) - center.y) * taper * 0.88;
      const dz = (pos.getZ(idx) - center.z) * taper * 0.58;
      pos.setXYZ(idx, center.x + dx, center.y + dy, center.z + dz);
    }
  }
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, browMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  pivot.add(mesh);

  const capInner = new THREE.Mesh(new THREE.SphereGeometry(0.0060, 12, 10), browMat);
  capInner.scale.set(1.0, 0.9, 0.60);
  capInner.position.copy(pts[0]);
  pivot.add(capInner);

  const capOuter = new THREE.Mesh(new THREE.SphereGeometry(0.0040, 10, 8), browMat);
  capOuter.scale.set(1.0, 0.85, 0.58);
  capOuter.position.copy(pts[pts.length - 1]);
  pivot.add(capOuter);

  return pivot;
}

/**
 * Create a clean recessed 3D inner mouth cavity (dark maroon dome + smooth rounded clay
 * upper teeth bar + cute coral-pink clay tongue) tucked strictly behind the sculpted lips.
 */
function buildInnerMouthRig() {
  const group = new THREE.Group();
  group.name = 'innerMouthRig';
  group.position.set(0.0, 1.357 - HEAD_BONE_Y, 0.133);
  group.visible = false;

  const cavityMat = new THREE.MeshStandardMaterial({
    color: '#42141c',
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.024, 24, 18), cavityMat);
  cavity.scale.set(1.18, 0.78, 0.72);
  group.add(cavity);

  const teethMat = new THREE.MeshStandardMaterial({
    color: '#f3eee4',
    roughness: 0.36,
    metalness: 0.0,
  });
  const teethGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.0075, 20, 1, false, -Math.PI * 0.36, Math.PI * 0.72);
  const teeth = new THREE.Mesh(teethGeo, teethMat);
  teeth.position.set(0.0, 0.0075, -0.001);
  group.add(teeth);

  const tongueMat = new THREE.MeshStandardMaterial({
    color: '#cb5b65',
    roughness: 0.58,
    metalness: 0.0,
  });
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 18, 14), tongueMat);
  tongue.scale.set(1.15, 0.48, 0.95);
  tongue.position.set(0.0, -0.0095, 0.004);
  group.add(tongue);

  return group;
}

export async function loadMasDimasGLB(baseUrl = BASE_ASSET_URL) {
  const gltfLoader = new GLTFLoader();
  const gltf = await gltfLoader.loadAsync(`${baseUrl}/mas_dimas.glb`);

  const root = new THREE.Group();
  root.name = 'MasDimasGLB';
  root.add(gltf.scene);

  const bones = {};
  const meshes = {};
  let mainMesh = null;

  gltf.scene.traverse((obj) => {
    if (obj.isBone) {
      bones[obj.name] = obj;
    }
    if (obj.isMesh || obj.isSkinnedMesh) {
      meshes[obj.name] = obj;
      if (!mainMesh) mainMesh = obj;
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;

      if (obj.material) {
        obj.material.metalness = 0.0;
        obj.material.roughness = 1.0;
        if (obj.material.map) {
          obj.material.map.colorSpace = THREE.SRGBColorSpace;
          obj.material.map.anisotropy = 4;
          obj.material.map.needsUpdate = true;
        }
        obj.material.needsUpdate = true;
      }
    }
  });

  const eyeTex = createGlossyEyeTexture();
  const claySkinMat = new THREE.MeshStandardMaterial({
    color: '#c9885c',
    roughness: 0.68,
    metalness: 0.0,
  });
  const lashMat = new THREE.MeshStandardMaterial({
    color: '#201611',
    roughness: 0.58,
    metalness: 0.0,
  });
  const browMat = new THREE.MeshStandardMaterial({
    color: '#1c1d20',
    roughness: 0.56,
    metalness: 0.0,
  });

  const faceRigGroup = new THREE.Group();
  faceRigGroup.name = 'MasDimas3DFaceRig';
  const eyeL = buildSingleEyeRig(+1, eyeTex, claySkinMat, lashMat);
  const eyeR = buildSingleEyeRig(-1, eyeTex, claySkinMat, lashMat);
  const browL = buildSculptedBrow(+1, browMat);
  const browR = buildSculptedBrow(-1, browMat);
  const innerMouth = buildInnerMouthRig();

  faceRigGroup.add(eyeL.socket, eyeR.socket, browL, browR, innerMouth);
  if (bones.head) {
    bones.head.add(faceRigGroup);
  } else {
    faceRigGroup.position.set(0, HEAD_BONE_Y, 0);
    root.add(faceRigGroup);
  }

  const restRot = {};
  for (const [name, bone] of Object.entries(bones)) {
    restRot[name] = bone.rotation.clone();
  }

  const rightHandSocket = new THREE.Group();
  rightHandSocket.name = 'rightHandSocket';
  rightHandSocket.position.set(0.015, -0.085, 0.028);
  if (bones.handR) bones.handR.add(rightHandSocket);

  const leftHandSocket = new THREE.Group();
  leftHandSocket.name = 'leftHandSocket';
  leftHandSocket.position.set(-0.015, -0.085, 0.028);
  if (bones.handL) bones.handL.add(leftHandSocket);

  const faceRig = {
    group: faceRigGroup,
    eyeL,
    eyeR,
    browL,
    browR,
    innerMouth,
    browBaseY: 1.499 - HEAD_BONE_Y,
  };

  const char = {
    root,
    scene: gltf.scene,
    bones,
    meshes,
    mainMesh,
    headMesh: mainMesh,
    faceRig,
    restRot,
    rightHandSocket,
    leftHandSocket,
    currentExpr: 'calm',
    setExpression(expr = 'calm') {
      return setMasDimasGLBExpression(char, expr);
    },
    setPose(pose = {}) {
      return setMasDimasGLBPose(char, pose);
    },
  };

  setMasDimasGLBExpression(char, 'calm');
  root.updateMatrixWorld(true);
  return char;
}

/**
 * Natural, appealing Pixar/Aardman 3D clay expression presets — ZERO 2D horror stickers!
 * Morph targets: [0] = mouthFrown, [1] = mouthOpen
 */
const EXPRESSION_PRESETS = {
  calm: {
    upperLidX: -0.44, // warm gentle upper eyelid hugging top edge of rich brown iris (1:1 reference!)
    upperLidZ:  0.00,
    lowerLidX:  0.48, // tucked smoothly into sculpted cheek socket
    gazeX:      0.00,
    gazeY:      0.00,
    browDY:     0.000,
    browRZ:    -0.03,
    mouthFrown: 0.0,
    mouthOpen:  0.0,
    mouthScaleY: 0.0,
  },
  angry: {
    upperLidX: -0.26, // determined brow-lowered gaze
    upperLidZ:  0.19, // crisp inward V-slant on upper eyelids
    lowerLidX:  0.30, // subtle determined lower-lid tense lift
    gazeX:      0.03,
    gazeY:      0.00,
    browDY:    -0.0065,
    browRZ:     0.25,
    mouthFrown: 1.0,
    mouthOpen:  0.0,
    mouthScaleY: 0.0,
  },
  shock: {
    upperLidX: -0.68,
    upperLidZ: -0.05,
    lowerLidX:  0.54,
    gazeX:     -0.02,
    gazeY:      0.00,
    browDY:     0.0085,
    browRZ:    -0.12,
    mouthFrown: 0.0,
    mouthOpen:  0.65,
    mouthScaleY: 0.65,
  },
  terror: {
    upperLidX: -0.76, // appealing wide startled eyes (warm large dark-brown iris + catchlights!)
    upperLidZ: -0.10,
    lowerLidX:  0.58,
    gazeX:     -0.04,
    gazeY:      0.00,
    browDY:     0.0105,
    browRZ:    -0.26,
    mouthFrown: 0.0,
    mouthOpen:  1.0,
    mouthScaleY: 1.0,
  },
};

export function setMasDimasGLBExpression(char, expr = 'calm') {
  const key = EXPRESSION_PRESETS[expr] ? expr : 'calm';
  const p = EXPRESSION_PRESETS[key];
  char.currentExpr = key;

  const targetMesh = char.mainMesh || char.headMesh;
  if (targetMesh && targetMesh.morphTargetInfluences) {
    if (targetMesh.morphTargetInfluences.length >= 1) {
      targetMesh.morphTargetInfluences[0] = p.mouthFrown;
    }
    if (targetMesh.morphTargetInfluences.length >= 2) {
      targetMesh.morphTargetInfluences[1] = p.mouthOpen;
    }
  }

  const fr = char.faceRig;
  if (fr) {
    // 3D Eyelids & Eyeballs
    fr.eyeL.upperLidPivot.rotation.set(p.upperLidX, -0.14,  p.upperLidZ);
    fr.eyeR.upperLidPivot.rotation.set(p.upperLidX,  0.14, -p.upperLidZ);
    fr.eyeL.lowerLidPivot.rotation.set(p.lowerLidX, -0.14,  0.0);
    fr.eyeR.lowerLidPivot.rotation.set(p.lowerLidX,  0.14,  0.0);
    fr.eyeL.eyeGaze.rotation.set(p.gazeX, p.gazeY, 0);
    fr.eyeR.eyeGaze.rotation.set(p.gazeX, p.gazeY, 0);

    // 3D Sculpted Clay Eyebrows (+sign = L (+X), so positive browRZ tilts inner (+X side closer to 0) DOWN!)
    // Wait: on L (+X), inner is -X, outer is +X. Rotating +Z moves +X UP and -X DOWN -> V-furrow (angry)!
    fr.browL.position.y = fr.browBaseY + p.browDY;
    fr.browR.position.y = fr.browBaseY + p.browDY;
    fr.browL.rotation.z =  p.browRZ;
    fr.browR.rotation.z = -p.browRZ;

    // 3D Recessed Inner Mouth Cavity (only visible when lips smoothly open!)
    const showMouth = p.mouthOpen > 0.12;
    fr.innerMouth.visible = showMouth;
    if (showMouth) {
      const sy = 0.55 + 0.50 * p.mouthScaleY;
      const sx = key === 'shock' ? 0.78 : 1.02;
      fr.innerMouth.scale.set(sx, sy, 1.0);
      fr.innerMouth.position.y = (1.356 - HEAD_BONE_Y) - 0.004 * p.mouthOpen;
    }
  }
}

export function setMasDimasGLBPose(char, pose = {}) {
  const { bones, restRot } = char;
  for (const [name, bone] of Object.entries(bones)) {
    bone.rotation.copy(restRot[name]);
  }

  const apply = (boneName, rx = 0, ry = 0, rz = 0) => {
    const b = bones[boneName];
    if (!b) return;
    b.rotation.set(rx, ry, rz);
  };

  apply('pelvis', pose.pelvisX || 0, pose.pelvisY || 0, pose.pelvisZ || 0);
  apply('spine', pose.torsoX || 0, pose.torsoY || 0, pose.torsoZ || 0);
  apply('chest', (pose.torsoX || 0) * 0.5, (pose.torsoY || 0) * 0.5, (pose.torsoZ || 0) * 0.5);
  apply('neck', (pose.headX || 0) * 0.35, (pose.headY || 0) * 0.35, (pose.headZ || 0) * 0.35);
  apply('head', (pose.headX || 0) * 0.65, (pose.headY || 0) * 0.65, (pose.headZ || 0) * 0.65);

  apply('upperArmL', pose.lShoulderX || 0, pose.lShoulderY || 0, pose.lShoulderZ || 0);
  apply('forearmL', pose.lElbowX || 0, pose.lElbowY || 0, pose.lElbowZ || 0);
  apply('handL', pose.lWristX || 0, pose.lWristY || 0, pose.lWristZ || 0);

  apply('upperArmR', pose.rShoulderX || 0, pose.rShoulderY || 0, pose.rShoulderZ || 0);
  apply('forearmR', pose.rElbowX || 0, pose.rElbowY || 0, pose.rElbowZ || 0);
  apply('handR', pose.rWristX || 0, pose.rWristY || 0, pose.rWristZ || 0);

  apply('thighL', pose.lHipX || 0, pose.lHipY || 0, pose.lHipZ || 0);
  apply('shinL', pose.lKneeX || 0, 0, 0);
  apply('thighR', pose.rHipX || 0, pose.rHipY || 0, pose.rHipZ || 0);
  apply('shinR', pose.rKneeX || 0, 0, 0);

  char.root.updateMatrixWorld(true);
}
