/**
 * core/characters.js
 * Rebuilt via img2threejs procedural sculpting methodology to match the 3 master references:
 *   1. Mas Dimas 4-View    : Sculpted head/jaw, layered tapered-lock textured black hair crop,
 *                            continuous lofted athletic t-shirt torso ("JADI APA" + yellow stripe, zero seams),
 *                            tapered clay limbs, COMPLETE 5-FINGER gripping hands (zero clipping),
 *                            charcoal shorts, and barefoot clay feet with 5 distinct toes.
 *   2. KecoakClay 4-View   : Rich caramel matte-clay cockroach with big glossy-white expressive eyes,
 *                            smoothly curving antennae, sculpted pronotum + 2 dorsal elytra wing-cover plates,
 *                            clean stepped abdominal segments, 6 jointed clay legs, 2 rear wind-sensor cerci,
 *                            and 2 unfurling semi-transparent veined amber inner wings.
 *   3. SandalIjo Reference : Matte emerald-green grooved top footbed + thick off-white rubber bottom sole
 *                            + 1 continuous seamless molded green Y-strap & toe-post (zero broken pieces).
 */
import * as THREE from 'three';
import {
  makeClayMaterial,
  getClayNormalMap,
  createMasDimasShirtTexture,
  createMasDimasFaceTextures,
  createCockroachWingMaterial,
  createSandalGreenFootbedMaterial,
  createSandalGreenStrapMaterial,
} from './materials_clay.js';
export {
  loadMasDimasGLB,
  setMasDimasGLBExpression,
  setMasDimasGLBPose,
} from './mas_dimas_glb.js';

function enableShadows(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

/* ======================== IMG2THREEJS SCULPTING HELPERS ======================== */

/**
 * Build a smooth continuous organic lofted BufferGeometry from horizontal elliptical rings.
 * UV wraps smoothly around Y with u = 0.5 facing straight along +Z (front chest/face!).
 */
function buildLoftedGeometry(rings, radialSegs = 32, capBottom = true, capTop = true) {
  const positions = [];
  const uvs = [];
  const indices = [];

  const nR = rings.length;
  for (let i = 0; i < nR; i++) {
    const r = rings[i];
    const v = i / (nR - 1);
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      // u = 0.5 => theta = 0 => sin=0, cos=1 => +Z front center!
      const theta = (u - 0.5) * Math.PI * 2;
      const x = Math.sin(theta) * r.rx + (r.xOff || 0);
      const z = Math.cos(theta) * r.rz + (r.zOff || 0);
      positions.push(x, r.y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < nR - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  if (capBottom) {
    const bot = rings[0];
    const centerIdx = positions.length / 3;
    positions.push(bot.xOff || 0, bot.y, bot.zOff || 0);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(centerIdx, j + 1, j);
    }
  }
  if (capTop) {
    const top = rings[nR - 1];
    const topStart = (nR - 1) * stride;
    const centerIdx = positions.length / 3;
    positions.push(top.xOff || 0, top.y, top.zOff || 0);
    uvs.push(0.5, 1);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(centerIdx, topStart + j, topStart + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a custom tapered volumetric clay hair lock along a 3D CatmullRomCurve3
 * (direct implementation of img2threejs grimoire/character/stylized_hair_threejs.md).
 */
function buildTaperedLockGeometry(controlPoints, maxWidth = 0.032, maxThick = 0.018, steps = 12) {
  const curve = new THREE.CatmullRomCurve3(controlPoints);
  const pts = curve.getPoints(steps);
  const tangents = pts.map((_, i) => curve.getTangent(i / steps).normalize());

  // Parallel-transport stable normal/binormal frame along curve
  const radialSegs = 6;
  const positions = [];
  const indices = [];

  let refUp = new THREE.Vector3(0, 1, 0);
  if (Math.abs(tangents[0].dot(refUp)) > 0.9) refUp.set(0, 0, 1);
  let B = new THREE.Vector3().crossVectors(tangents[0], refUp).normalize();
  let N = new THREE.Vector3().crossVectors(B, tangents[0]).normalize();

  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    if (i > 0) {
      const prevT = tangents[i - 1];
      const curT = tangents[i];
      const axis = new THREE.Vector3().crossVectors(prevT, curT);
      const sinA = axis.length();
      if (sinA > 1e-5) {
        axis.normalize();
        const angle = Math.asin(Math.min(1, sinA));
        const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
        B.applyQuaternion(q).normalize();
        N.crossVectors(B, curT).normalize();
      }
    }

    // Taper profile: root 0.72 -> swell 1.0 -> mid 0.65 -> crisp tapered tip 0.03
    const wScale = s < 0.25 ? (0.72 + (s / 0.25) * 0.28) : Math.pow(1 - (s - 0.25) / 0.75, 0.85) * 0.97 + 0.03;
    const tScale = s < 0.25 ? (0.75 + (s / 0.25) * 0.25) : Math.pow(1 - (s - 0.25) / 0.75, 1.05) * 0.96 + 0.04;
    const rx = maxWidth * 0.5 * wScale;
    const ry = maxThick * 0.5 * tScale;

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const cx = Math.cos(ang) * rx;
      const cy = Math.sin(ang) * ry;
      const p = pts[i].clone().addScaledVector(B, cx).addScaledVector(N, cy);
      positions.push(p.x, p.y, p.z);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, d, a, d, b);
    }
  }
  const tipCenter = positions.length / 3;
  const lastPt = pts[steps];
  positions.push(lastPt.x, lastPt.y, lastPt.z);
  const lastStart = steps * stride;
  for (let j = 0; j < radialSegs; j++) {
    indices.push(tipCenter, lastStart + j, lastStart + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a tapered smooth tube along a CatmullRomCurve3 (great for antennae, cerci, straps!).
 */
function buildTaperedTubeGeometry(points, rStart, rEnd, steps = 18, radialSegs = 10, bulgeMid = 0) {
  const curve = new THREE.CatmullRomCurve3(points);
  const pts = curve.getPoints(steps);
  const frames = curve.computeFrenetFrames(steps, false);

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const r = rStart + (rEnd - rStart) * s + Math.sin(s * Math.PI) * bulgeMid;
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const ang = u * Math.PI * 2;
      const p = pts[i]
        .clone()
        .addScaledVector(N, Math.cos(ang) * r)
        .addScaledVector(B, Math.sin(ang) * r);
      positions.push(p.x, p.y, p.z);
      uvs.push(s, u);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ======================== PROP 1: SANDAL IJO (MATCHING REFERENCE PHOTO!) ======================== */

/**
 * Rebuilt to match Polymer_clay_rubber_flip-flop_257e70c4.jpg:
 *   - Top footbed (+Z): Matte polymer-clay Swallow green (#2B8E5B) with concentric grip grooves
 *   - Bottom outsole (-Z): Thick off-white rubber sole (#EBE8DF)
 *   - Strap: 1 continuous smooth sculpted green Y-strap rising from left/right sole holes,
 *            merging smoothly into a rounded Y-junction bridge, and curving seamlessly down
 *            as a single toe-post into the footbed — ZERO broken/floating segments!
 * Local coordinates:
 *   - Length ~0.275m along +Y (heel at y = -0.135, toe at y = +0.140)
 *   - Width  ~0.112m along X
 *   - Top footbed faces +Z, white bottom outsole faces -Z
 */
export function buildSandalHijau() {
  const group = new THREE.Group();
  group.name = 'SandalHijau';

  // Ergonomic curved flip-flop outline (wider rounded forefoot, gently tapered arch, rounded heel)
  const shape = new THREE.Shape();
  shape.moveTo(-0.038, -0.130);
  shape.bezierCurveTo(-0.048, -0.075, -0.045, -0.010, -0.052, 0.055);
  shape.bezierCurveTo(-0.056, 0.115, -0.032, 0.142, 0.004, 0.142);
  shape.bezierCurveTo(0.040, 0.142, 0.057, 0.110, 0.054, 0.052);
  shape.bezierCurveTo(0.050, -0.012, 0.048, -0.075, 0.040, -0.130);
  shape.bezierCurveTo(0.028, -0.146, -0.028, -0.146, -0.038, -0.130);

  const whiteBottomMat = makeClayMaterial('#EBE8DF', { roughness: 0.68, normalScale: 0.14 });
  const greenFootbedMat = createSandalGreenFootbedMaterial();
  const greenStrapMat = createSandalGreenStrapMaterial();
  const holeDarkMat = makeClayMaterial('#164A2F', { roughness: 0.85, noNormal: true });

  // 1. Thick off-white bottom rubber outsole (Z: -0.016 .. -0.001)
  const bottomGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.013,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0022,
    bevelSegments: 3,
    curveSegments: 24,
  });
  bottomGeo.translate(0, 0, -0.015);
  group.add(new THREE.Mesh(bottomGeo, whiteBottomMat));

  // 2. Matte green grooved top footbed layer (Z: -0.001 .. +0.009)
  const topGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.007,
    bevelEnabled: true,
    bevelThickness: 0.0022,
    bevelSize: 0.0022,
    bevelSegments: 3,
    curveSegments: 24,
  });
  // Normalize top ExtrudeGeometry UVs into [0..1] so concentric footbed texture centers cleanly!
  const uv = topGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const ux = (uv.getX(i) + 0.06) / 0.12;
    const uy = (uv.getY(i) + 0.15) / 0.30;
    uv.setXY(i, ux, uy);
  }
  topGeo.translate(0, 0, -0.001);
  group.add(new THREE.Mesh(topGeo, greenFootbedMat));

  // 3. Recessed strap anchor dimples on green footbed (left, right, front toe post)
  const anchorPts = [
    [-0.042, -0.028],
    [0.042, -0.028],
    [0.003, 0.088],
  ];
  for (const [ax, ay] of anchorPts) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.003, 14), holeDarkMat);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(ax, ay, 0.0078);
    group.add(hole);
  }

  // 4. Continuous smooth sculpted green Y-strap (left arch + right arch + molded Y-bridge + toe post)
  const leftArcPts = [
    new THREE.Vector3(-0.042, -0.028, 0.006),
    new THREE.Vector3(-0.043, -0.004, 0.024),
    new THREE.Vector3(-0.032, 0.030, 0.042),
    new THREE.Vector3(-0.012, 0.058, 0.046),
    new THREE.Vector3(0.003, 0.072, 0.042),
  ];
  const rightArcPts = [
    new THREE.Vector3(0.042, -0.028, 0.006),
    new THREE.Vector3(0.043, -0.004, 0.024),
    new THREE.Vector3(0.032, 0.030, 0.042),
    new THREE.Vector3(0.016, 0.058, 0.046),
    new THREE.Vector3(0.003, 0.072, 0.042),
  ];
  const toePostPts = [
    new THREE.Vector3(0.003, 0.072, 0.042),
    new THREE.Vector3(0.003, 0.082, 0.028),
    new THREE.Vector3(0.003, 0.088, 0.005),
  ];

  // Slightly flattened wide sculpted rubber strap bands
  const leftStrap = new THREE.Mesh(buildTaperedTubeGeometry(leftArcPts, 0.0072, 0.0078, 18, 10, 0.0012), greenStrapMat);
  const rightStrap = new THREE.Mesh(buildTaperedTubeGeometry(rightArcPts, 0.0072, 0.0078, 18, 10, 0.0012), greenStrapMat);
  const toePost = new THREE.Mesh(buildTaperedTubeGeometry(toePostPts, 0.0065, 0.0055, 10, 10, 0), greenStrapMat);

  // Molded rounded Y-junction cap seamlessly uniting both strap arms & toe post
  const yCap = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 14, 12), greenStrapMat);
  yCap.scale.set(1.15, 1.05, 0.72);
  yCap.position.set(0.003, 0.072, 0.042);

  group.add(leftStrap, rightStrap, toePost, yCap);

  enableShadows(group);
  return group;
}

/* ======================== PROP 2: GELAS KOSONG ======================== */

export function buildGelasKosong() {
  const group = new THREE.Group();
  group.name = 'GelasKosong';

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#DDF2FF',
    roughness: 0.10,
    metalness: 0.04,
    transparent: true,
    opacity: 0.56,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    side: THREE.DoubleSide,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.029, 0.114, 24, 1, true), glassMat);
  body.position.y = 0.057;
  group.add(body);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.014, 24), glassMat);
  base.position.y = 0.007;
  group.add(base);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.0028, 10, 28), glassMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.114;
  group.add(rim);

  enableShadows(group);
  return group;
}

/* ======================== CHARACTER 1: MAS DIMAS (REBUILT PER 4-VIEW!) ======================== */

/**
 * Rebuilt Mas Dimas matching the 4-view reference sheet (image_20261129052812.jpg):
 * - Stylized matte polymer clay proportions (NO sausage barrel!)
 * - Sculpted oval head with refined jawline, chin, cheeks, nose bridge, ears, NO glasses
 * - 22 custom tapered sculpted black hair locks (layered textured crop — NO stacked spheres!)
 * - Continuous lofted brick-red t-shirt torso with seamless "JADI APA" + yellow stripe
 * - Natural tapered arms + COMPLETE 5-FINGER HANDS (thumb + 4 articulated fingers)
 * - Charcoal shorts + sculpted barefoot legs & 5-toed clay feet
 */
export function buildMasDimas() {
  const root = new THREE.Group();
  root.name = 'MasDimas';

  const skinMat = makeClayMaterial('#D89668', { roughness: 0.62, normalScale: 0.13 });
  const skinShadowMat = makeClayMaterial('#C48256', { roughness: 0.64, normalScale: 0.13 });
  const shirtSleeveMat = makeClayMaterial('#A62C2B', { roughness: 0.72, normalScale: 0.18 });
  const shirtTorsoMat = new THREE.MeshStandardMaterial({
    map: createMasDimasShirtTexture(),
    roughness: 0.72,
    metalness: 0.0,
    normalMap: getClayNormalMap(3),
    normalScale: new THREE.Vector2(0.18, 0.18),
  });
  const shortsMat = makeClayMaterial('#363B40', { roughness: 0.76, normalScale: 0.20 });
  const hairMat = makeClayMaterial('#1A1D22', { roughness: 0.62, normalScale: 0.18 });
  const hairLockDarkMat = makeClayMaterial('#14171B', { roughness: 0.64, normalScale: 0.18 });

  const faceTextures = createMasDimasFaceTextures();
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTextures.calm,
    roughness: 0.62,
    metalness: 0.0,
    normalMap: getClayNormalMap(3),
    normalScale: new THREE.Vector2(0.13, 0.13),
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  // ---- Pelvis / Charcoal Shorts Waist (overlaps cleanly inside t-shirt bottom hem — ZERO gap!) ----
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.78, 0);
  root.add(pelvis);

  const pelvisGeo = buildLoftedGeometry([
    { y: -0.09, rx: 0.156, rz: 0.108 },
    { y: -0.02, rx: 0.162, rz: 0.112 },
    { y:  0.07, rx: 0.158, rz: 0.108 },
    { y:  0.14, rx: 0.150, rz: 0.102 },
  ], 28);
  pelvis.add(new THREE.Mesh(pelvisGeo, shortsMat));

  // ---- Sculpted Barefoot Legs + Shorts Legs ----
  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.088, -0.01, 0);
    pelvis.add(hip);

    const shortLegGeo = buildLoftedGeometry([
      { y: -0.24, rx: 0.076, rz: 0.075 },
      { y: -0.22, rx: 0.079, rz: 0.077 },
      { y: -0.10, rx: 0.083, rz: 0.085 },
      { y:  0.03, rx: 0.085, rz: 0.088 },
    ], 22);
    hip.add(new THREE.Mesh(shortLegGeo, shortsMat));

    const thighGeo = buildLoftedGeometry([
      { y: -0.37, rx: 0.049, rz: 0.052 },
      { y: -0.24, rx: 0.058, rz: 0.060 },
      { y: -0.08, rx: 0.066, rz: 0.068 },
    ], 20);
    hip.add(new THREE.Mesh(thighGeo, skinMat));

    const knee = new THREE.Group();
    knee.position.set(0, -0.37, 0);
    hip.add(knee);

    knee.add(new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), skinMat));

    const calfGeo = buildLoftedGeometry([
      { y: -0.375, rx: 0.032, rz: 0.035 },
      { y: -0.26, rx: 0.041, rz: 0.045, zOff: -0.005 },
      { y: -0.13, rx: 0.052, rz: 0.057, zOff: -0.009 },
      { y: -0.02, rx: 0.047, rz: 0.050 },
    ], 20);
    knee.add(new THREE.Mesh(calfGeo, skinMat));

    const foot = new THREE.Group();
    foot.position.set(0, -0.38, 0.0);
    knee.add(foot);

    const heel = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 12), skinMat);
    heel.scale.set(0.92, 0.72, 1.12);
    heel.position.set(0, -0.005, -0.008);
    foot.add(heel);

    const midFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.095, 8, 14), skinMat);
    midFoot.rotation.x = Math.PI / 2;
    midFoot.scale.set(1.06, 1.0, 0.62);
    midFoot.position.set(0, -0.008, 0.052);
    foot.add(midFoot);

    const toeSpecs = [
      { x: -side * 0.026, z: 0.124, r: 0.0135, len: 0.022 },
      { x: -side * 0.009, z: 0.129, r: 0.0102, len: 0.020 },
      { x:  side * 0.006, z: 0.126, r: 0.0094, len: 0.018 },
      { x:  side * 0.020, z: 0.120, r: 0.0086, len: 0.016 },
      { x:  side * 0.032, z: 0.111, r: 0.0078, len: 0.014 },
    ];
    for (const ts of toeSpecs) {
      const tm = new THREE.Mesh(new THREE.CapsuleGeometry(ts.r * 0.85, ts.len * 0.65, 6, 10), skinMat);
      tm.rotation.x = Math.PI / 2;
      tm.scale.set(1.0, 1.0, 0.78);
      tm.position.set(ts.x, -0.015, ts.z);
      foot.add(tm);
    }

    return { hip, knee, foot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // ---- Continuous Sculpted Lofted T-Shirt Torso (Natural Sloped Shoulders + Hem Overlap!) ----
  const torso = new THREE.Group();
  torso.position.set(0, 0.075, 0);
  pelvis.add(torso);

  const torsoGeo = buildLoftedGeometry([
    { y: -0.045, rx: 0.174, rz: 0.118, zOff:  0.002 },
    { y:  0.020, rx: 0.168, rz: 0.114, zOff:  0.002 },
    { y:  0.120, rx: 0.158, rz: 0.109, zOff:  0.004 },
    { y:  0.230, rx: 0.168, rz: 0.115, zOff:  0.006 },
    { y:  0.340, rx: 0.184, rz: 0.122, zOff:  0.006 },
    { y:  0.405, rx: 0.180, rz: 0.112, zOff:  0.000 }, // smoothly sloped anatomical shoulder line!
    { y:  0.448, rx: 0.132, rz: 0.092, zOff: -0.004 },
    { y:  0.478, rx: 0.082, rz: 0.076, zOff: -0.002 },
  ], 36);
  torso.add(new THREE.Mesh(torsoGeo, shirtTorsoMat));

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.013, 10, 28), shirtSleeveMat);
  collar.rotation.x = Math.PI / 2 + 0.12;
  collar.position.set(0, 0.474, 0.006);
  torso.add(collar);

  // ---- Sturdy Neck & 4.6-Head-Ratio Stylized Clay Head (Exact 4-View Proportions!) ----
  const neck = new THREE.Group();
  neck.position.set(0, 0.468, 0.0);
  torso.add(neck);

  const neckGeo = buildLoftedGeometry([
    { y: -0.015, rx: 0.068, rz: 0.064 },
    { y:  0.032, rx: 0.058, rz: 0.056 },
    { y:  0.078, rx: 0.056, rz: 0.056 },
  ], 20);
  neck.add(new THREE.Mesh(neckGeo, skinMat));

  const head = new THREE.Group();
  head.position.set(0, 0.066, 0.006);
  neck.add(head);

  // Sculpted stylized clay head (~15% fuller matching 4-view reference ratio!)
  const headR = 0.148;
  const headGeo = new THREE.SphereGeometry(headR, 32, 26);
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    let x = hPos.getX(i);
    let y = hPos.getY(i);
    let z = hPos.getZ(i);
    const ny = y / headR;
    y *= 1.12;
    if (ny < 0.0) {
      const jawT = Math.min(1, -ny);
      x *= 1.0 - 0.25 * Math.pow(jawT, 1.35);
      if (z > 0) z *= 1.0 - 0.07 * jawT;
      else z *= 1.0 - 0.22 * jawT;
    } else {
      x *= 0.96 + 0.04 * Math.sin(ny * Math.PI);
      z *= 1.03;
    }
    hPos.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.position.y = 0.148;
  head.add(headMesh);

  // Conforming front face overlay matching exact sculpted head deformation
  const faceR = 0.1502;
  const faceGeo = new THREE.SphereGeometry(
    faceR, 30, 24,
    Math.PI * 0.5 - 0.80, 1.60,
    Math.PI * 0.24, Math.PI * 0.56
  );
  const fPos = faceGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    let x = fPos.getX(i);
    let y = fPos.getY(i);
    let z = fPos.getZ(i);
    const ny = y / faceR;
    y *= 1.12;
    if (ny < 0.0) {
      const jawT = Math.min(1, -ny);
      x *= 1.0 - 0.25 * Math.pow(jawT, 1.35);
      if (z > 0) z *= 1.0 - 0.07 * jawT;
      else z *= 1.0 - 0.22 * jawT;
    } else {
      x *= 0.96 + 0.04 * Math.sin(ny * Math.PI);
      z *= 1.03;
    }
    fPos.setXYZ(i, x, y, z);
  }
  faceGeo.computeVertexNormals();
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.y = 0.148;
  head.add(faceMesh);

  // Sculpted matte-clay nose bridge + soft tip
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.024, 6, 10), skinMat);
  noseBridge.rotation.x = -0.22;
  noseBridge.position.set(0, 0.138, 0.151);
  head.add(noseBridge);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.017, 14, 12), skinShadowMat);
  noseTip.scale.set(1.12, 0.78, 0.94);
  noseTip.position.set(0, 0.120, 0.159);
  head.add(noseTip);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.030, 14, 12), skinMat);
    ear.scale.set(0.45, 1.24, 0.78);
    ear.position.set(side * 0.142, 0.140, -0.008);
    ear.rotation.y = side * -0.18;
    head.add(ear);
  }

  // ---- LUSH LAYERED TEXTURED BLACK HAIR CROP (24 Custom Tapered Sculpted Locks matching 4-view!) ----
  const hairGroup = new THREE.Group();
  hairGroup.position.set(0, 0.148, 0);
  hairGroup.scale.setScalar(1.13);
  head.add(hairGroup);

  const scalpGeo = new THREE.SphereGeometry(0.138, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.58);
  scalpGeo.scale(1.00, 1.11, 1.04);
  const scalp = new THREE.Mesh(scalpGeo, hairMat);
  scalp.rotation.x = -0.34;
  scalp.position.set(0, 0.010, -0.010);
  hairGroup.add(scalp);

  const napeGeo = buildLoftedGeometry([
    { y: -0.072, rx: 0.098, rz: 0.064, zOff: -0.074 },
    { y: -0.015, rx: 0.126, rz: 0.090, zOff: -0.056 },
    { y:  0.068, rx: 0.134, rz: 0.102, zOff: -0.036 },
  ], 22);
  hairGroup.add(new THREE.Mesh(napeGeo, hairMat));

  const addLock = (pts, w, th, dark = false) => {
    const vpts = pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    hairGroup.add(new THREE.Mesh(buildTaperedLockGeometry(vpts, w, th, 10), dark ? hairLockDarkMat : hairMat));
  };

  // 8 Full Layered Front Fringe / Bang Locks sweeping naturally down forehead right above brows!
  addLock([[-0.04, 0.148, 0.02], [-0.098, 0.128, 0.082], [-0.118, 0.058, 0.100]], 0.056, 0.028, false);
  addLock([[-0.02, 0.155, 0.03], [-0.064, 0.134, 0.108], [-0.078, 0.055, 0.126]], 0.060, 0.030, true);
  addLock([[ 0.00, 0.160, 0.03], [-0.024, 0.140, 0.122], [-0.034, 0.054, 0.136]], 0.062, 0.030, false);
  addLock([[ 0.02, 0.160, 0.03], [ 0.018, 0.140, 0.122], [ 0.016, 0.056, 0.136]], 0.062, 0.030, true);
  addLock([[ 0.04, 0.155, 0.03], [ 0.062, 0.134, 0.110], [ 0.068, 0.058, 0.124]], 0.058, 0.028, false);
  addLock([[ 0.06, 0.146, 0.02], [ 0.100, 0.124, 0.082], [ 0.116, 0.056, 0.098]], 0.054, 0.026, true);
  addLock([[-0.03, 0.154, 0.06], [ 0.002, 0.116, 0.132], [ 0.008, 0.068, 0.140]], 0.046, 0.024, false);
  addLock([[ 0.03, 0.152, 0.06], [ 0.045, 0.112, 0.128], [ 0.048, 0.066, 0.136]], 0.044, 0.022, true);

  // 7 Full Crown / Top Crop Locks
  addLock([[-0.05, 0.152, -0.05], [-0.065, 0.176, 0.015], [-0.058, 0.152, 0.092]], 0.068, 0.032, false);
  addLock([[ 0.00, 0.156, -0.06], [ 0.004, 0.184, 0.012], [ 0.014, 0.158, 0.095]], 0.074, 0.034, true);
  addLock([[ 0.05, 0.152, -0.05], [ 0.066, 0.175, 0.015], [ 0.064, 0.150, 0.090]], 0.068, 0.032, false);
  addLock([[-0.08, 0.132, -0.04], [-0.110, 0.150, 0.018], [-0.120, 0.106, 0.072]], 0.058, 0.028, true);
  addLock([[ 0.08, 0.132, -0.04], [ 0.110, 0.150, 0.018], [ 0.120, 0.106, 0.072]], 0.058, 0.028, false);
  addLock([[ 0.00, 0.150, -0.09], [ 0.000, 0.170, -0.03], [ 0.025, 0.168, 0.046]], 0.066, 0.028, true);
  addLock([[-0.04, 0.148, -0.09], [-0.045, 0.168, -0.03], [-0.025, 0.164, 0.045]], 0.062, 0.028, false);

  // 4 Tapered Side & Sideburn Locks framing ears cleanly
  for (const side of [-1, 1]) {
    addLock([[side * 0.114, 0.108, 0.01], [side * 0.132, 0.058, 0.036], [side * 0.124, 0.002, 0.044]], 0.042, 0.020, false);
    addLock([[side * 0.112, 0.102, -0.04], [side * 0.132, 0.050, -0.048], [side * 0.120, -0.016, -0.056]], 0.048, 0.024, true);
  }

  // 5 Back Crown Textured Crop Locks
  addLock([[-0.06, 0.138, -0.06], [-0.078, 0.085, -0.128], [-0.070, 0.008, -0.136]], 0.060, 0.028, false);
  addLock([[-0.02, 0.146, -0.07], [-0.024, 0.090, -0.138], [-0.020, 0.004, -0.144]], 0.062, 0.028, true);
  addLock([[ 0.02, 0.146, -0.07], [ 0.026, 0.090, -0.138], [ 0.024, 0.004, -0.144]], 0.062, 0.028, false);
  addLock([[ 0.06, 0.138, -0.06], [ 0.078, 0.085, -0.128], [ 0.070, 0.008, -0.136]], 0.060, 0.028, true);
  addLock([[ 0.00, 0.064, -0.12], [ 0.000, 0.004, -0.138], [ 0.000, -0.060, -0.124]], 0.068, 0.024, false);

  // ---- Natural Sloped Arms & ZERO-GAP 5-FINGER SCULPTED CLAY HANDS ----
  const buildArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.188, 0.388, 0.0);
    torso.add(shoulder);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.060, 16, 14), shirtSleeveMat);
    shoulderCap.scale.set(0.96, 0.92, 0.95);
    shoulder.add(shoulderCap);

    const sleeveGeo = buildLoftedGeometry([
      { y: -0.142, rx: 0.056, rz: 0.056 },
      { y: -0.075, rx: 0.059, rz: 0.059 },
      { y:  0.008, rx: 0.060, rz: 0.060 },
    ], 20);
    shoulder.add(new THREE.Mesh(sleeveGeo, shirtSleeveMat));

    const upperArmGeo = buildLoftedGeometry([
      { y: -0.268, rx: 0.036, rz: 0.038 },
      { y: -0.180, rx: 0.043, rz: 0.045 },
      { y: -0.075, rx: 0.048, rz: 0.050 },
    ], 18);
    shoulder.add(new THREE.Mesh(upperArmGeo, skinMat));

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.262, 0);
    shoulder.add(elbow);

    elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), skinMat));

    // Forearm overlaps cleanly into wrist ball & palm (ZERO wrist seam gap!)
    const forearmGeo = buildLoftedGeometry([
      { y: -0.258, rx: 0.025, rz: 0.022 },
      { y: -0.160, rx: 0.033, rz: 0.034 },
      { y: -0.050, rx: 0.038, rz: 0.039 },
      { y:  0.005, rx: 0.035, rz: 0.036 },
    ], 18);
    elbow.add(new THREE.Mesh(forearmGeo, skinMat));

    const hand = new THREE.Group();
    hand.position.set(0, -0.248, 0);
    elbow.add(hand);

    const wristCap = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), skinMat);
    wristCap.scale.set(1.0, 0.85, 0.82);
    hand.add(wristCap);

    const palmGeo = buildLoftedGeometry([
      { y: -0.068, rx: 0.035, rz: 0.015 },
      { y: -0.034, rx: 0.036, rz: 0.017 },
      { y:  0.004, rx: 0.026, rz: 0.018 },
    ], 16);
    hand.add(new THREE.Mesh(palmGeo, skinMat));

    // Opposable 2-segment THUMB (inward side = -side, facing forward +Z!)
    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(-side * 0.030, -0.026, 0.010);
    hand.add(thumbPivot);

    const thumbProx = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.020, 6, 10), skinMat);
    thumbProx.position.set(-side * 0.008, -0.012, 0.009);
    thumbProx.rotation.z = side * -0.45;
    thumbProx.rotation.x = 0.48;
    thumbPivot.add(thumbProx);

    const thumbDistPivot = new THREE.Group();
    thumbDistPivot.position.set(-side * 0.014, -0.026, 0.020);
    thumbPivot.add(thumbDistPivot);
    const thumbDist = new THREE.Mesh(new THREE.CapsuleGeometry(0.0080, 0.018, 6, 10), skinMat);
    thumbDist.position.set(0, -0.012, 0.005);
    thumbDist.rotation.x = 0.35;
    thumbDistPivot.add(thumbDist);

    // 4 Individually Articulated Tapered Fingers (Index, Middle, Ring, Pinky!)
    const fingerSpecs = [
      { name: 'index',  x: -side * 0.024, y: -0.064, r: 0.0078, l1: 0.024, l2: 0.020 },
      { name: 'middle', x: -side * 0.008, y: -0.067, r: 0.0080, l1: 0.028, l2: 0.022 },
      { name: 'ring',   x:  side * 0.008, y: -0.065, r: 0.0076, l1: 0.025, l2: 0.020 },
      { name: 'pinky',  x:  side * 0.023, y: -0.060, r: 0.0068, l1: 0.019, l2: 0.016 },
    ];
    const fingers = [];
    for (const fs of fingerSpecs) {
      const basePivot = new THREE.Group();
      basePivot.position.set(fs.x, fs.y, 0.002);
      hand.add(basePivot);

      const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(fs.r, fs.l1, 5, 8), skinMat);
      seg1.position.set(0, -(fs.l1 * 0.5 + fs.r * 0.4), 0);
      basePivot.add(seg1);

      const midPivot = new THREE.Group();
      midPivot.position.set(0, -(fs.l1 + fs.r * 0.8), 0);
      basePivot.add(midPivot);

      const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(fs.r * 0.86, fs.l2, 5, 8), skinMat);
      seg2.position.set(0, -(fs.l2 * 0.5 + fs.r * 0.3), 0);
      midPivot.add(seg2);

      fingers.push({ basePivot, midPivot });
    }

    // Prop grip socket nestled directly inside the palm cradle (fingers wrap around it without clipping!)
    const socket = new THREE.Group();
    socket.position.set(0, -0.056, 0.036);
    hand.add(socket);

    return { shoulder, elbow, hand, thumbPivot, thumbDistPivot, fingers, socket };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  enableShadows(root);

  const faceCenterAnchor = new THREE.Object3D();
  faceCenterAnchor.position.set(0, 0.132, 0.130);
  head.add(faceCenterAnchor);

  const chestAnchor = new THREE.Object3D();
  chestAnchor.position.set(0, 0.28, 0.125);
  torso.add(chestAnchor);

  return {
    root,
    pelvis,
    torso,
    neck,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    faceMat,
    faceTextures,
    faceCenterAnchor,
    chestAnchor,
    leftHandSocket: leftArm.socket,
    rightHandSocket: rightArm.socket,
  };
}

export function setMasDimasExpression(rig, expr = 'calm', blink = false) {
  const key = blink && rig.faceTextures[`${expr}_blink`] ? `${expr}_blink` : expr;
  const tex = rig.faceTextures[key] || rig.faceTextures.calm;
  if (rig.faceMat.map !== tex) {
    rig.faceMat.map = tex;
    rig.faceMat.needsUpdate = true;
  }
}

function applyFingerGrip(arm, side, grip = 0.25) {
  // grip: 0 = wide open panic fingers, 0.25 = natural relaxed curl, 0.95 = firm wrap around glass/sandal!
  const baseCurl = -grip * 1.15;
  const midCurl = -grip * 1.10;
  for (let i = 0; i < arm.fingers.length; i++) {
    const spread = (1 - grip) * (i - 1.5) * 0.10 * -side;
    arm.fingers[i].basePivot.rotation.set(baseCurl, 0, spread);
    arm.fingers[i].midPivot.rotation.set(midCurl, 0, 0);
  }
  arm.thumbPivot.rotation.set(grip * 0.55, side * grip * 0.45, side * -grip * 0.25);
  arm.thumbDistPivot.rotation.set(grip * 0.48, 0, 0);
}

export function setMasDimasPose(rig, p = {}) {
  rig.pelvis.position.set(p.pelvisX ?? 0, p.pelvisY ?? 0.78, p.pelvisZ ?? 0);
  rig.pelvis.rotation.set(p.pelvisRotX ?? 0, p.pelvisRotY ?? 0, p.pelvisRotZ ?? 0);

  rig.torso.rotation.set(p.torsoX ?? 0, p.torsoY ?? 0, p.torsoZ ?? 0);
  rig.head.rotation.set(p.headX ?? 0, p.headY ?? 0, p.headZ ?? 0);

  rig.leftArm.shoulder.rotation.set(p.lShoulderX ?? 0, p.lShoulderY ?? 0, p.lShoulderZ ?? -0.10);
  rig.leftArm.elbow.rotation.set(p.lElbowX ?? -0.14, 0, 0);
  rig.leftArm.hand.rotation.set(p.lHandX ?? 0, p.lHandY ?? 0, p.lHandZ ?? 0);
  applyFingerGrip(rig.leftArm, -1, p.lGrip ?? 0.22);

  rig.rightArm.shoulder.rotation.set(p.rShoulderX ?? 0, p.rShoulderY ?? 0, p.rShoulderZ ?? 0.10);
  rig.rightArm.elbow.rotation.set(p.rElbowX ?? -0.14, 0, 0);
  rig.rightArm.hand.rotation.set(p.rHandX ?? 0, p.rHandY ?? 0, p.rHandZ ?? 0);
  applyFingerGrip(rig.rightArm, 1, p.rGrip ?? 0.22);

  rig.leftLeg.hip.rotation.set(p.lHipX ?? 0, 0, p.lHipZ ?? -0.03);
  rig.leftLeg.knee.rotation.set(p.lKneeX ?? 0, 0, 0);
  rig.leftLeg.foot.rotation.set(p.lFootX ?? 0, 0, 0);

  rig.rightLeg.hip.rotation.set(p.rHipX ?? 0, 0, p.rHipZ ?? 0.03);
  rig.rightLeg.knee.rotation.set(p.rKneeX ?? 0, 0, 0);
  rig.rightLeg.foot.rotation.set(p.rFootX ?? 0, 0, 0);
}

/* ======================== CHARACTER 2: KECOAK CLAY (REBUILT PER 4-VIEW!) ======================== */

/**
 * Rebuilt KecoakClay matching the 4-view reference sheet (image_20261129052758.jpg):
 *   - Warm caramel matte-clay rounded head with HUGE glossy-white sculpted round eyes
 *     (warm brown iris, dark pupil, bright specular glint) & cute dark smile
 *   - 2 gracefully curving front antennae curling outward at tips
 *   - Broad smooth pronotum collar shield + 2 distinct sculpted dorsal wing-cover plates (elytra)
 *     with clean center seam + 4 stepped rounded abdominal segments with recessed dark grooves
 *   - 6 articulated 2-segment clay legs with tiny foot pads
 *   - 2 pointed caramel rear wind-sensor cerci (bend sharply under wind!)
 *   - 2 unfurling semi-transparent veined amber inner wings tucked under the dorsal covers
 * Local +Z = head/forward, -Z = tail/cerci, +Y = dorsal back.
 */
export function buildKecoakClay() {
  const root = new THREE.Group();
  root.name = 'KecoakClay';

  const caramelMat = makeClayMaterial('#A65D34', { roughness: 0.56, normalScale: 0.16 });
  const caramelLightMat = makeClayMaterial('#B56B3E', { roughness: 0.54, normalScale: 0.16 });
  const caramelDarkMat = makeClayMaterial('#783B1C', { roughness: 0.60, normalScale: 0.15 });
  const grooveMat = makeClayMaterial('#562810', { roughness: 0.72, noNormal: true });
  const eyeWhiteMat = new THREE.MeshPhysicalMaterial({ color: '#FAF8F4', roughness: 0.16, clearcoat: 0.85 });
  const irisMat = new THREE.MeshPhysicalMaterial({ color: '#3E2012', roughness: 0.12, clearcoat: 1.0 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#110A08' });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  const mouthMat = new THREE.MeshBasicMaterial({ color: '#33140A' });
  const wingMat = createCockroachWingMaterial();

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.022;
  root.add(bodyGroup);

  // 1. Sculpted Oval Segmented Abdomen & Belly (4 clear stepped clay plates with dark seams!)
  const abSpecs = [
    { z:  0.008, sx: 0.022, sy: 0.0145, sz: 0.015, mat: caramelMat },
    { z: -0.008, sx: 0.023, sy: 0.0150, sz: 0.015, mat: caramelLightMat },
    { z: -0.023, sx: 0.020, sy: 0.0132, sz: 0.013, mat: caramelMat },
    { z: -0.036, sx: 0.0155, sy: 0.0102, sz: 0.011, mat: caramelDarkMat },
    { z: -0.046, sx: 0.0105, sy: 0.0072, sz: 0.0085, mat: caramelMat },
  ];
  for (let i = 0; i < abSpecs.length; i++) {
    const s = abSpecs[i];
    const seg = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), s.mat);
    seg.scale.set(s.sx, s.sy, s.sz);
    seg.position.set(0, 0, s.z);
    bodyGroup.add(seg);

    // Subtle dark recessed clay crease ring between adjacent abdominal segments
    if (i > 0) {
      const crease = new THREE.Mesh(new THREE.TorusGeometry(s.sx * 0.92, 0.0009, 6, 20), grooveMat);
      crease.scale.set(1.0, s.sy / s.sx, 1.0);
      crease.position.set(0, 0, s.z + s.sz * 0.55);
      bodyGroup.add(crease);
    }
  }

  // 2. Broad Sculpted Pronotum Collar Shield behind head (exact shape from SIDE & REAR views!)
  const pronotum = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), caramelLightMat);
  pronotum.scale.set(0.0235, 0.0145, 0.0155);
  pronotum.position.set(0, 0.0045, 0.017);
  bodyGroup.add(pronotum);

  // 3. Two Sculpted Dorsal Wing-Cover Plates (Left & Right Elytra with crisp center seam!)
  for (const side of [-1, 1]) {
    const elytron = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), caramelMat);
    elytron.scale.set(0.0135, 0.0085, 0.024);
    elytron.position.set(side * 0.0092, 0.0088, -0.007);
    elytron.rotation.y = side * -0.08;
    elytron.rotation.z = side * -0.26;
    bodyGroup.add(elytron);
  }
  // Recessed dorsal center seam line between the two wing-covers
  const seam = new THREE.Mesh(new THREE.CapsuleGeometry(0.0011, 0.036, 4, 8), grooveMat);
  seam.rotation.x = Math.PI / 2;
  seam.position.set(0, 0.0142, -0.008);
  bodyGroup.add(seam);

  // 4. Rounded Matte-Clay Head + HUGE Expressive Glossy-White Eyes + Cute Smile (Matches FRONT/EXPRESSION!)
  const head = new THREE.Group();
  head.position.set(0, 0.001, 0.034);
  bodyGroup.add(head);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.0165, 22, 18), caramelLightMat);
  headMesh.scale.set(1.12, 0.96, 0.96);
  head.add(headMesh);

  for (const side of [-1, 1]) {
    // Sculpted clay eyelid rim ring
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.0076, 0.0018, 8, 18), caramelMat);
    lid.position.set(side * 0.0090, 0.0030, 0.0112);
    lid.rotation.y = side * 0.24;
    head.add(lid);

    // Big glossy white eye sphere
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0076, 16, 14), eyeWhiteMat);
    eye.scale.set(0.95, 1.04, 0.72);
    eye.position.set(side * 0.0090, 0.0030, 0.0124);
    eye.rotation.y = side * 0.22;
    head.add(eye);

    // Dark brown iris
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0040, 12, 10), irisMat);
    iris.scale.set(1.0, 1.0, 0.55);
    iris.position.set(side * 0.0088, 0.0030, 0.0166);
    head.add(iris);

    // Pupil + crisp catchlight
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 10, 8), pupilMat);
    pupil.scale.set(1.0, 1.0, 0.55);
    pupil.position.set(side * 0.0088, 0.0030, 0.0178);
    head.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0012, 8, 8), glintMat);
    glint.position.set(side * 0.0074, 0.0048, 0.0188);
    head.add(glint);
  }

  // Cute recessed smile curve on lower face
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0048, -0.0052, 0.0145),
    new THREE.Vector3( 0.0000, -0.0074, 0.0158),
    new THREE.Vector3( 0.0048, -0.0052, 0.0145),
  ]);
  head.add(new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 10, 0.0012, 6, false), mouthMat));

  // 5. 2 Gracefully Arching Front Antennae curling gently outward at tips (Matches 4-view!)
  const buildAntenna = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.0062, 0.0105, 0.006);
    head.add(pivot);

    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.006, 0.018, 0.014),
      new THREE.Vector3(side * 0.020, 0.028, 0.028),
      new THREE.Vector3(side * 0.036, 0.024, 0.042),
      new THREE.Vector3(side * 0.044, 0.013, 0.048),
    ];
    pivot.add(new THREE.Mesh(buildTaperedTubeGeometry(pts, 0.0020, 0.0010, 16, 8), caramelMat));
    return pivot;
  };
  const leftAntenna = buildAntenna(-1);
  const rightAntenna = buildAntenna(1);

  // 6. 2 Prominent Pointed Rear Wind-Sensor Antennae (CERCI!) on abdomen tip (-Z)
  const buildCercus = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.0065, 0.001, -0.050);
    bodyGroup.add(pivot);

    const basePts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.004, 0.002, -0.009),
      new THREE.Vector3(side * 0.009, 0.005, -0.018),
    ];
    pivot.add(new THREE.Mesh(buildTaperedTubeGeometry(basePts, 0.0028, 0.0018, 8, 8), caramelLightMat));

    const tipPivot = new THREE.Group();
    tipPivot.position.set(side * 0.009, 0.005, -0.018);
    pivot.add(tipPivot);

    const tipPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.004, 0.003, -0.009),
      new THREE.Vector3(side * 0.007, 0.004, -0.016),
    ];
    tipPivot.add(new THREE.Mesh(buildTaperedTubeGeometry(tipPts, 0.0018, 0.0005, 8, 8), caramelDarkMat));

    return { pivot, tipPivot };
  };
  const leftCercus = buildCercus(-1);
  const rightCercus = buildCercus(1);

  // 7. 6 Articulated 2-Segment Clay Legs with Cute Tiny Foot Pads (Matches SIDE & TOP/ACTION!)
  const legs = [];
  const legSpecs = [
    { z:  0.016, fwd:  0.014 },
    { z: -0.002, fwd:  0.000 },
    { z: -0.022, fwd: -0.016 },
  ];
  for (let i = 0; i < legSpecs.length; i++) {
    const ls = legSpecs[i];
    for (const side of [-1, 1]) {
      const lp = new THREE.Group();
      lp.position.set(side * 0.017, -0.006, ls.z);
      bodyGroup.add(lp);

      const femurPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.014, 0.002, ls.fwd * 0.45),
      ];
      lp.add(new THREE.Mesh(buildTaperedTubeGeometry(femurPts, 0.0034, 0.0026, 6, 8), caramelDarkMat));

      const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 8), caramelMat);
      kneeBall.position.set(side * 0.014, 0.002, ls.fwd * 0.45);
      lp.add(kneeBall);

      const tibiaPts = [
        new THREE.Vector3(side * 0.014, 0.002, ls.fwd * 0.45),
        new THREE.Vector3(side * 0.022, -0.015, ls.fwd),
      ];
      lp.add(new THREE.Mesh(buildTaperedTubeGeometry(tibiaPts, 0.0026, 0.0018, 6, 8), caramelMat));

      // Cute tiny clay foot pad resting cleanly on surface
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 8), caramelDarkMat);
      pad.scale.set(1.25, 0.55, 1.45);
      pad.position.set(side * 0.024, -0.0155, ls.fwd + (i === 2 ? -0.002 : 0.002));
      lp.add(pad);

      legs.push({ pivot: lp, side, idx: i });
    }
  }

  // 8. 2 Semi-Transparent Veined Amber Inner Wings (folded cleanly underneath until unfurled!)
  const buildWing = (side) => {
    const wp = new THREE.Group();
    wp.position.set(side * 0.007, 0.013, 0.012);
    bodyGroup.add(wp);

    const wingGeo = new THREE.PlaneGeometry(0.056, 0.026);
    wingGeo.translate(0.028, 0, 0);
    const wingMesh = new THREE.Mesh(wingGeo, wingMat);
    wingMesh.rotation.x = -Math.PI / 2;
    wingMesh.rotation.z = -Math.PI / 2;
    wingMesh.scale.x = side;
    wp.add(wingMesh);
    wp.visible = false; // hidden cleanly beneath sculpted dorsal elytra until wingSpread > 0.05
    return wp;
  };
  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);

  enableShadows(root);

  return {
    root,
    bodyGroup,
    head,
    leftAntenna,
    rightAntenna,
    leftCercus,
    rightCercus,
    legs,
    leftWing,
    rightWing,
  };
}

export function updateKecoakClay(bug, opts = {}) {
  const t = opts.t ?? 0;
  const alert = opts.alert ?? 0;
  const cerciBend = opts.cerciBend ?? 0;
  const wingSpread = opts.wingSpread ?? 0;

  bug.leftAntenna.rotation.set(-alert * 0.35 + Math.sin(t * 9) * 0.07, Math.sin(t * 7) * 0.10, 0);
  bug.rightAntenna.rotation.set(-alert * 0.35 + Math.cos(t * 8.5) * 0.07, -Math.sin(t * 6.5) * 0.10, 0);

  // Rear cerci visibly sweeping backward under curved cyan airflow
  const flutter = Math.sin(t * 34) * 0.09 * cerciBend;
  bug.leftCercus.pivot.rotation.set(cerciBend * 0.62 + flutter, -cerciBend * 0.42, -cerciBend * 0.25);
  bug.leftCercus.tipPivot.rotation.set(cerciBend * 0.78, 0, 0);
  bug.rightCercus.pivot.rotation.set(cerciBend * 0.62 - flutter, cerciBend * 0.42, cerciBend * 0.25);
  bug.rightCercus.tipPivot.rotation.set(cerciBend * 0.78, 0, 0);

  const showWings = wingSpread > 0.05;
  bug.leftWing.visible = showWings;
  bug.rightWing.visible = showWings;
  if (showWings) {
    const flap = Math.sin(t * 58) * 0.35 * wingSpread;
    bug.leftWing.rotation.set(wingSpread * 0.4 + flap, -wingSpread * 1.05, wingSpread * 0.2);
    bug.rightWing.rotation.set(wingSpread * 0.4 - flap, wingSpread * 1.05, -wingSpread * 0.2);
  }
}

/* ======================== TRUE FIRST-PERSON FOREGROUND POV RIG ======================== */

export function buildCockroachPovRig() {
  const rig = new THREE.Group();
  rig.name = 'CockroachPovRig';

  const headMat = makeClayMaterial('#A65D34', { roughness: 0.54, normalScale: 0.14 });
  const antennaMat = makeClayMaterial('#7E3F1D', { roughness: 0.52, normalScale: 0.12 });
  const legDarkMat = makeClayMaterial('#6B3418', { roughness: 0.54, normalScale: 0.12 });
  const wingMat = createCockroachWingMaterial();

  // Sleek low-profile head dome positioned cleanly at bottom foreground (0% wall clipping!)
  const headCrest = new THREE.Mesh(new THREE.SphereGeometry(0.032, 18, 12), headMat);
  headCrest.scale.set(1.28, 0.42, 0.62);
  headCrest.position.set(0, -0.064, -0.095);
  rig.add(headCrest);

  // Antennae rise cleanly ABOVE the 22% bottom short-form UI caption zone!
  const buildPovAntenna = (side) => {
    const p = new THREE.Group();
    p.position.set(side * 0.015, -0.052, -0.090);
    rig.add(p);
    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.014, 0.022, -0.032),
      new THREE.Vector3(side * 0.026, 0.044, -0.068),
      new THREE.Vector3(side * 0.034, 0.056, -0.102),
    ];
    p.add(new THREE.Mesh(buildTaperedTubeGeometry(pts, 0.0024, 0.0010, 16, 8), antennaMat));
    return p;
  };
  const leftAnt = buildPovAntenna(-1);
  const rightAnt = buildPovAntenna(1);

  // 2 thin articulated 3-segment front legs clearly inside the 9:16 Safe-Zone (lower-left & lower-right above 22% UI!)
  const legsGroup = new THREE.Group();
  rig.add(legsGroup);
  const buildPovLeg = (side) => {
    const lp = new THREE.Group();
    // Placed inside 9:16 portrait width (`x = ±0.034`) and high enough (`y = -0.054`) so tips sit clearly above 22% UI!
    lp.position.set(side * 0.034, -0.054, -0.098);
    legsGroup.add(lp);

    // Femur (angled slightly outward-upward)
    const femur = new THREE.Mesh(new THREE.CapsuleGeometry(0.0028, 0.024, 5, 8), legDarkMat);
    femur.position.set(side * 0.006, 0.011, -0.010);
    femur.rotation.set(0.45, 0, -side * 0.46);
    lp.add(femur);

    // Joint + Tibia (bent inward-upward like real insect foreleg!)
    const knee = new THREE.Group();
    knee.position.set(side * 0.013, 0.022, -0.020);
    lp.add(knee);

    const tibia = new THREE.Mesh(new THREE.CapsuleGeometry(0.0020, 0.026, 5, 8), antennaMat);
    tibia.position.set(-side * 0.006, 0.012, -0.012);
    tibia.rotation.set(0.62, 0, side * 0.36);
    knee.add(tibia);

    // Thin segmented Tarsus + tiny double claw tip!
    const tarsus = new THREE.Mesh(new THREE.CapsuleGeometry(0.0013, 0.016, 4, 6), headMat);
    tarsus.position.set(-side * 0.012, 0.024, -0.026);
    tarsus.rotation.set(0.95, 0, side * 0.22);
    knee.add(tarsus);

    for (const cOff of [-0.0022, 0.0022]) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.0009, 0.006, 5), legDarkMat);
      claw.position.set(-side * 0.014 + cOff, 0.031, -0.035);
      claw.rotation.set(-0.65, 0, side * 0.25 + cOff * 45);
      knee.add(claw);
    }

    lp.userData.knee = knee;
    return lp;
  };
  const leftLeg = buildPovLeg(-1);
  const rightLeg = buildPovLeg(1);

  const wingsGroup = new THREE.Group();
  rig.add(wingsGroup);

  const buildPovWing = (side) => {
    const wp = new THREE.Group();
    wp.position.set(side * 0.028, -0.050, -0.095);
    wingsGroup.add(wp);
    const geo = new THREE.PlaneGeometry(0.135, 0.068);
    geo.translate(side * 0.058, 0.018, 0);
    if (side < 0) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    }
    const mesh = new THREE.Mesh(geo, wingMat);
    mesh.rotation.y = -side * 0.24;
    mesh.rotation.x = -0.10;
    wp.add(mesh);
    return wp;
  };
  const leftWing = buildPovWing(-1);
  const rightWing = buildPovWing(1);

  return {
    rig,
    headCrest,
    leftAnt,
    rightAnt,
    legsGroup,
    leftLeg,
    rightLeg,
    wingsGroup,
    leftWing,
    rightWing,
  };
}

export function updateCockroachPovRig(pov, {
  visible = true,
  t = 0,
  antennaStiff = 0,
  showLegs = false,
  legMode = 'sprint', // 'idle' (#01-#04) | 'sprint' (#09-#13) | 'flail' (#14-#15)
  legSpeed = 24,
  legFlail = 0,
  wingSpread = 0,
  wingBuzzFreq = 54,
} = {}) {
  pov.rig.visible = visible;
  if (!visible) return;

  const sway = (1 - antennaStiff * 0.85) * Math.sin(t * 5.2) * 0.14;
  const twitch = antennaStiff * Math.sin(t * 32) * 0.03;
  pov.leftAnt.rotation.set(antennaStiff * 0.26 + twitch, sway, -antennaStiff * 0.18);
  pov.rightAnt.rotation.set(antennaStiff * 0.26 - twitch, -sway, antennaStiff * 0.18);

  pov.legsGroup.visible = showLegs;
  if (showLegs) {
    if (legMode === 'idle') {
      // Subtle grounded resting twitch in #01-#04 (resting on bowl edge/bottom!)
      const twL = Math.sin(t * 6.5) * 0.06 + antennaStiff * Math.sin(t * 24) * 0.04;
      const twR = Math.cos(t * 5.8) * 0.06 - antennaStiff * Math.sin(t * 22) * 0.04;
      pov.leftLeg.rotation.set(-0.18 + twL, 0.08, 0.05);
      pov.rightLeg.rotation.set(-0.18 + twR, -0.08, -0.05);
      if (pov.leftLeg.userData.knee) pov.leftLeg.userData.knee.rotation.set(0.12 + twL * 0.6, 0, 0);
      if (pov.rightLeg.userData.knee) pov.rightLeg.userData.knee.rotation.set(0.12 + twR * 0.6, 0, 0);
    } else if (legMode === 'flail' || legFlail > 0.35) {
      // Frantic oil-slip flailing (#14-#15)!
      const freq = 42;
      pov.leftLeg.rotation.set(Math.sin(t * freq) * 0.52, Math.cos(t * freq * 0.7) * 0.28, Math.cos(t * freq * 0.9) * 0.36);
      pov.rightLeg.rotation.set(Math.sin(t * freq + 2.1) * 0.52, -Math.cos(t * freq * 0.75) * 0.28, -Math.cos(t * freq * 0.85) * 0.36);
      if (pov.leftLeg.userData.knee) pov.leftLeg.userData.knee.rotation.set(Math.cos(t * freq) * 0.45, 0, 0);
      if (pov.rightLeg.userData.knee) pov.rightLeg.userData.knee.rotation.set(Math.sin(t * freq) * 0.45, 0, 0);
    } else {
      // High-speed alternating 90° vertical ceramic sprint (#10-#13)!
      const ph = t * legSpeed;
      pov.leftLeg.rotation.set(Math.sin(ph) * 0.36, Math.cos(ph) * 0.14, Math.cos(ph) * 0.16);
      pov.rightLeg.rotation.set(Math.sin(ph + Math.PI) * 0.36, -Math.cos(ph) * 0.14, -Math.cos(ph) * 0.16);
      if (pov.leftLeg.userData.knee) pov.leftLeg.userData.knee.rotation.set(Math.max(0, Math.sin(ph)) * 0.34, 0, 0);
      if (pov.rightLeg.userData.knee) pov.rightLeg.userData.knee.rotation.set(Math.max(0, Math.sin(ph + Math.PI)) * 0.34, 0, 0);
    }
  }

  pov.wingsGroup.visible = wingSpread > 0.01;
  if (wingSpread > 0.01) {
    const s = 0.30 + wingSpread * 0.85;
    const buzz = Math.sin(t * wingBuzzFreq) * 0.14 * wingSpread;
    const buzz2 = Math.cos(t * wingBuzzFreq * 1.15) * 0.12 * wingSpread;

    pov.leftWing.scale.set(s, s, 1);
    pov.leftWing.rotation.set(-0.12 + buzz, 0.20 * wingSpread, -0.78 + wingSpread * 0.42 + buzz2);

    pov.rightWing.scale.set(s, s, 1);
    pov.rightWing.rotation.set(-0.12 - buzz, -0.20 * wingSpread, 0.78 - wingSpread * 0.42 - buzz2);
  }
}
