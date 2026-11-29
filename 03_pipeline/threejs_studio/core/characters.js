/**
 * core/characters.js
 * Modular Tactile Matte Clay / Stylized Toy 3D characters & props for all 4 Jadi Apa universes:
 * - buildMasDimas() : articulated capsule-limb Indonesian kosan mascot, barefoot, "JADI APA" crimson shirt,
 *                     NO glasses, expressive face swap, zero-clipping hand sockets
 * - buildSandalHijau() : iconic Indonesian Swallow green-and-white flip-flop
 * - buildGelasKosong() : clear drinking glass with clean grip pivot
 * - buildKecoakClay() : segmented caramel clay cockroach with round eyes, 2 antennae, 6 legs,
 *                       2 rear wind-sensor cerci, and 2 unfurling semi-transparent veined amber wings
 * - buildCockroachPovRig() : camera-attached true first-person foreground body rig
 */
import * as THREE from 'three';
import {
  makeClayMaterial,
  getClayNormalMap,
  createMasDimasShirtTexture,
  createMasDimasFaceTextures,
  createCockroachWingMaterial,
} from './materials_clay.js';

function enableShadows(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

/* ======================== PROPS: SANDAL HIJAU & GELAS KOSONG ======================== */

/**
 * Iconic Indonesian green-and-white flip-flop ("sandal jepit hijau bersol putih").
 * Local origin sits at the strap grip center so attaching to rightHandSocket gives zero clipping.
 * Sole length ~0.27m along local +Y (toe at +Y, heel at -Y), insole facing +Z, green outsole facing -Z.
 */
export function buildSandalHijau() {
  const group = new THREE.Group();
  group.name = 'SandalHijau';

  // Rounded foot-shaped flip-flop silhouette
  const shape = new THREE.Shape();
  shape.moveTo(-0.042, -0.125);
  shape.bezierCurveTo(-0.052, -0.05, -0.058, 0.04, -0.050, 0.105);
  shape.bezierCurveTo(-0.036, 0.145, 0.036, 0.148, 0.052, 0.102);
  shape.bezierCurveTo(0.060, 0.04, 0.052, -0.05, 0.042, -0.125);
  shape.bezierCurveTo(0.028, -0.148, -0.028, -0.148, -0.042, -0.125);

  const whiteTopMat = makeClayMaterial('#F5F6F0', { roughness: 0.62, normalScale: 0.12 });
  const greenMat = makeClayMaterial('#1FA64E', { roughness: 0.56, normalScale: 0.14 });
  const darkGreenMat = makeClayMaterial('#16823C', { roughness: 0.58, normalScale: 0.12 });

  // Green bottom outsole layer (local Z from -0.014 to -0.002)
  const bottomGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0025,
    bevelSegments: 2,
  });
  bottomGeo.translate(0, 0, -0.014);
  const bottomMesh = new THREE.Mesh(bottomGeo, greenMat);
  group.add(bottomMesh);

  // White top insole layer (local Z from -0.002 to +0.008)
  const topGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.009,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  topGeo.translate(0, 0, -0.002);
  const topMesh = new THREE.Mesh(topGeo, whiteTopMat);
  group.add(topMesh);

  // Iconic green Y-strap arching above insole (+Z)
  const leftStrapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.045, -0.022, 0.006),
    new THREE.Vector3(-0.036, 0.025, 0.034),
    new THREE.Vector3(0.0, 0.072, 0.040),
    new THREE.Vector3(0.0, 0.088, 0.008),
  ]);
  const rightStrapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.045, -0.022, 0.006),
    new THREE.Vector3(0.036, 0.025, 0.034),
    new THREE.Vector3(0.0, 0.072, 0.040),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(leftStrapCurve, 16, 0.0085, 10, false), greenMat));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(rightStrapCurve, 14, 0.0085, 10, false), greenMat));

  // Green heel/side accent stripe on outsole
  const trimRing = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.004), darkGreenMat);
  trimRing.position.set(0, -0.065, 0.009);
  group.add(trimRing);

  enableShadows(group);
  return group;
}

/**
 * Empty drinking glass prop ("gelas kosong").
 * Origin is at bottom center (y=0) so resting on counter is exact.
 */
export function buildGelasKosong() {
  const group = new THREE.Group();
  group.name = 'GelasKosong';

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#DDF2FF',
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: 0.52,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    side: THREE.DoubleSide,
  });

  // Tapered open cylinder body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.030, 0.115, 24, 1, true), glassMat);
  body.position.y = 0.058;
  group.add(body);

  // Thick glass base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.014, 24), glassMat);
  base.position.y = 0.007;
  group.add(base);

  // Smooth rim torus so glass reads crisply even in dim light
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.0028, 10, 28), glassMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.115;
  group.add(rim);

  enableShadows(group);
  return group;
}

/* ======================== CHARACTER: MAS DIMAS ======================== */

/**
 * Builds the permanent Jadi Apa mascot Mas Dimas in Tactile Matte Clay / Stylized Toy 3D.
 * Standing height ~1.68m, root at floor Y=0, facing local +Z.
 */
export function buildMasDimas() {
  const root = new THREE.Group();
  root.name = 'MasDimas';

  const skinMat = makeClayMaterial('#E3A67B', { roughness: 0.62, normalScale: 0.14 });
  const skinDarkMat = makeClayMaterial('#CF9166', { roughness: 0.64, normalScale: 0.14 });
  const shirtPlainMat = makeClayMaterial('#A62C2B', { roughness: 0.72, normalScale: 0.18 });
  const shirtTex = createMasDimasShirtTexture();
  const shirtFrontMat = new THREE.MeshStandardMaterial({
    map: shirtTex,
    roughness: 0.72,
    metalness: 0.0,
    normalMap: getClayNormalMap(3),
    normalScale: new THREE.Vector2(0.18, 0.18),
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const shortsMat = makeClayMaterial('#223047', { roughness: 0.74, normalScale: 0.2 });
  const hairMat = makeClayMaterial('#181D26', { roughness: 0.66, normalScale: 0.22 });

  const faceTextures = createMasDimasFaceTextures();
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTextures.calm,
    roughness: 0.62,
    metalness: 0.0,
    normalMap: getClayNormalMap(3),
    normalScale: new THREE.Vector2(0.14, 0.14),
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  // ---- Pelvis / Hips ----
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.78, 0);
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.08, 10, 20), shortsMat);
  pelvisMesh.rotation.z = Math.PI / 2;
  pelvisMesh.scale.set(0.85, 1.0, 0.78);
  pelvis.add(pelvisMesh);

  // ---- Legs (100% Barefoot / Nyeker with rounded toes!) ----
  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.02, 0);
    pelvis.add(hip);

    // Shorts leg cuff
    const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.076, 0.22, 18), shortsMat);
    shortLeg.position.y = -0.10;
    hip.add(shortLeg);

    // Upper bare thigh (inside shorts cuff down to knee)
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.22, 8, 16), skinMat);
    thigh.position.y = -0.19;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.36, 0);
    hip.add(knee);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.26, 8, 16), skinMat);
    calf.position.y = -0.18;
    knee.add(calf);

    const foot = new THREE.Group();
    foot.position.set(0, -0.37, 0.01);
    knee.add(foot);

    // Barefoot main sole + instep
    const footBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.11, 8, 14), skinMat);
    footBody.rotation.x = Math.PI / 2;
    footBody.scale.set(1.0, 1.0, 0.68);
    footBody.position.set(0, -0.006, 0.055);
    foot.add(footBody);

    // 5 cute sculpted matte clay toes (unmistakably barefoot / nyeker!)
    const toeOffsets = [
      { x: -side * 0.027, z: 0.128, r: 0.0145 }, // big toe
      { x: -side * 0.010, z: 0.132, r: 0.0115 },
      { x: side * 0.005, z: 0.129, r: 0.0105 },
      { x: side * 0.019, z: 0.123, r: 0.0095 },
      { x: side * 0.031, z: 0.114, r: 0.0085 },
    ];
    for (const toe of toeOffsets) {
      const tm = new THREE.Mesh(new THREE.SphereGeometry(toe.r, 10, 10), skinMat);
      tm.scale.set(0.95, 0.8, 1.15);
      tm.position.set(toe.x, -0.014, toe.z);
      foot.add(tm);
    }

    return { hip, knee, foot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // ---- Torso (Crimson #A62C2B T-Shirt + Crisp Front "JADI APA" + Yellow Stripe) ----
  const torso = new THREE.Group();
  torso.position.set(0, 0.07, 0);
  pelvis.add(torso);

  // Rounded barrel torso
  const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.175, 0.25, 12, 24), shirtPlainMat);
  torsoMesh.position.y = 0.23;
  torsoMesh.scale.set(1.06, 1.0, 0.78);
  torso.add(torsoMesh);

  // Curved front chest graphic patch directly conforming to front +Z chest so "JADI APA" is razor-sharp & never mirrored
  const chestPatchGeo = new THREE.CylinderGeometry(
    0.181, 0.178, 0.29, 24, 1, true,
    -Math.PI * 0.34, Math.PI * 0.68
  );
  // Scale Z slightly to match torso depth and nudge forward by 0.003m
  chestPatchGeo.scale(1.06, 1.0, 0.79);
  const chestPatch = new THREE.Mesh(chestPatchGeo, shirtFrontMat);
  chestPatch.position.set(0, 0.25, 0.003);
  torso.add(chestPatch);

  // T-shirt neck collar ring
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.016, 10, 24), shirtPlainMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.445, 0.005);
  torso.add(collar);

  // ---- Neck & Head (Expressive Matte Clay, NO Glasses, Textured Crop Hair) ----
  const neck = new THREE.Group();
  neck.position.set(0, 0.45, 0.0);
  torso.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.09, 16), skinMat);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.08, 0);
  neck.add(head);

  // Slightly heroic toy-clay head (radius ~0.145m) so expressions pop at mobile 9:16
  const headBase = new THREE.Mesh(new THREE.SphereGeometry(0.148, 28, 24), skinMat);
  headBase.scale.set(0.95, 1.06, 0.98);
  headBase.position.y = 0.135;
  head.add(headBase);

  // Front curved face plate carrying the crisp CanvasTexture expression (phi centered on +Z!)
  // Three.js SphereGeometry: phi=0 is +X, phi=PI/2 is +Z. Let's map front face patch cleanly onto +Z.
  const faceGeo = new THREE.SphereGeometry(
    0.150, 28, 24,
    Math.PI * 0.5 - 0.85, 1.70,   // phiStart..phiLength centered around +Z
    Math.PI * 0.24, Math.PI * 0.54 // thetaStart..thetaLength covering forehead to chin
  );
  // Rotate so phi=PI/2 aligns with +Z (in Three.js SphereGeometry x=-r*cos(phi)*sin(theta), z=r*sin(phi)*sin(theta), so phi=PI/2 IS +Z!)
  faceGeo.scale(0.95, 1.06, 0.98);
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.y = 0.135;
  head.add(faceMesh);

  // Cute sculpted 3D clay nose right on +Z center
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 12), skinDarkMat);
  nose.scale.set(0.9, 0.82, 1.15);
  nose.position.set(0, 0.120, 0.148);
  head.add(nose);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), skinMat);
    ear.scale.set(0.45, 1.15, 0.85);
    ear.position.set(side * 0.142, 0.132, -0.005);
    head.add(ear);
  }

  // Stylized textured black hair crop (volumetric clay puffs, keeping forehead & brows 100% open!)
  const hairGroup = new THREE.Group();
  hairGroup.position.set(0, 0.135, 0);
  head.add(hairGroup);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.54),
    hairMat
  );
  hairCap.scale.set(0.98, 1.08, 1.02);
  hairCap.rotation.x = -0.34;
  hairCap.position.set(0, 0.015, -0.012);
  hairGroup.add(hairCap);

  // Back & side hair fade volume
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.148, 20, 16), hairMat);
  hairBack.scale.set(0.96, 0.98, 0.88);
  hairBack.position.set(0, 0.01, -0.038);
  hairGroup.add(hairBack);

  // Textured front crop layers sitting neatly along hairline above eyebrows
  const tufts = [
    { x: -0.095, y: 0.112, z: 0.072, rx: 0.058, ry: 0.032, rz: 0.055 },
    { x: -0.035, y: 0.128, z: 0.092, rx: 0.068, ry: 0.034, rz: 0.058 },
    { x: 0.035, y: 0.128, z: 0.092, rx: 0.068, ry: 0.034, rz: 0.058 },
    { x: 0.095, y: 0.112, z: 0.072, rx: 0.058, ry: 0.032, rz: 0.055 },
    { x: 0.0, y: 0.148, z: 0.020, rx: 0.118, ry: 0.038, rz: 0.105 },
  ];
  for (const tf of tufts) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), hairMat);
    m.scale.set(tf.rx, tf.ry, tf.rz);
    m.position.set(tf.x, tf.y, tf.z);
    hairGroup.add(m);
  }

  // ---- Arms & Hands (Articulated Shoulder -> Elbow -> Hand + Zero-Clipping Prop Sockets) ----
  const buildArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.225, 0.375, 0);
    torso.add(shoulder);

    // T-shirt short sleeve
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.10, 8, 16), shirtPlainMat);
    sleeve.position.y = -0.055;
    shoulder.add(sleeve);

    // Upper arm
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.16, 8, 14), skinMat);
    upperArm.position.y = -0.14;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.255, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.040, 0.18, 8, 14), skinMat);
    forearm.position.y = -0.125;
    elbow.add(forearm);

    const hand = new THREE.Group();
    hand.position.set(0, -0.245, 0);
    elbow.add(hand);

    // Rounded clay palm + thumb + curled fingers
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), skinMat);
    palm.scale.set(0.88, 1.05, 0.68);
    palm.position.y = -0.025;
    hand.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.032, 6, 10), skinMat);
    thumb.position.set(-side * 0.036, -0.015, 0.022);
    thumb.rotation.z = side * 0.55;
    thumb.rotation.x = 0.4;
    hand.add(thumb);

    const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.035, 6, 12), skinMat);
    fingers.scale.set(1.0, 1.0, 0.65);
    fingers.position.set(0, -0.060, 0.012);
    fingers.rotation.x = 0.25;
    hand.add(fingers);

    // Dedicated prop socket slightly in front of palm so held items NEVER clip the wrist/forearm
    const socket = new THREE.Group();
    socket.position.set(0, -0.048, 0.046);
    hand.add(socket);

    return { shoulder, elbow, hand, socket };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  enableShadows(root);

  // Reference marker on head center for Golden Hero Zone auditing
  const faceCenterAnchor = new THREE.Object3D();
  faceCenterAnchor.position.set(0, 0.135, 0.13);
  head.add(faceCenterAnchor);

  const chestAnchor = new THREE.Object3D();
  chestAnchor.position.set(0, 0.25, 0.15);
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

/**
 * Apply deterministic pose parameters to Mas Dimas without any frame-to-frame state leakage.
 */
export function setMasDimasPose(rig, p = {}) {
  rig.pelvis.position.set(p.pelvisX ?? 0, p.pelvisY ?? 0.78, p.pelvisZ ?? 0);
  rig.pelvis.rotation.set(p.pelvisRotX ?? 0, p.pelvisRotY ?? 0, p.pelvisRotZ ?? 0);

  rig.torso.rotation.set(p.torsoX ?? 0, p.torsoY ?? 0, p.torsoZ ?? 0);
  rig.head.rotation.set(p.headX ?? 0, p.headY ?? 0, p.headZ ?? 0);

  // Left arm (X: negative = lift forward/up, Z: negative = abduct outward for left side -X)
  rig.leftArm.shoulder.rotation.set(p.lShoulderX ?? 0, p.lShoulderY ?? 0, p.lShoulderZ ?? -0.14);
  rig.leftArm.elbow.rotation.set(p.lElbowX ?? -0.25, 0, 0);
  rig.leftArm.hand.rotation.set(p.lHandX ?? 0, p.lHandY ?? 0, p.lHandZ ?? 0);

  // Right arm (X: negative = lift forward/up, Z: positive = abduct outward for right side +X)
  rig.rightArm.shoulder.rotation.set(p.rShoulderX ?? 0, p.rShoulderY ?? 0, p.rShoulderZ ?? 0.14);
  rig.rightArm.elbow.rotation.set(p.rElbowX ?? -0.25, 0, 0);
  rig.rightArm.hand.rotation.set(p.rHandX ?? 0, p.rHandY ?? 0, p.rHandZ ?? 0);

  // Legs
  rig.leftLeg.hip.rotation.set(p.lHipX ?? 0, 0, p.lHipZ ?? -0.04);
  rig.leftLeg.knee.rotation.set(p.lKneeX ?? 0, 0, 0);
  rig.leftLeg.foot.rotation.set(p.lFootX ?? 0, 0, 0);

  rig.rightLeg.hip.rotation.set(p.rHipX ?? 0, 0, p.rHipZ ?? 0.04);
  rig.rightLeg.knee.rotation.set(p.rKneeX ?? 0, 0, 0);
  rig.rightLeg.foot.rotation.set(p.rFootX ?? 0, 0, 0);
}

/* ======================== CHARACTER: KECOAK CLAY ======================== */

/**
 * Full 3D stylized matte-clay cockroach (`KecoakClay`).
 * Local +Z = head/forward, -Z = tail/cerci, +Y = dorsal back.
 * Scale ~0.085m body length (readable toy-macro proportions for Shot 02 cutaway!).
 */
export function buildKecoakClay() {
  const root = new THREE.Group();
  root.name = 'KecoakClay';

  const caramelMat = makeClayMaterial('#A65424', { roughness: 0.44, normalScale: 0.14 });
  const darkCaramelMat = makeClayMaterial('#6E3212', { roughness: 0.48, normalScale: 0.14 });
  const pronotumMat = makeClayMaterial('#BD6932', { roughness: 0.42, normalScale: 0.12 });
  const legMat = makeClayMaterial('#7F3B17', { roughness: 0.50, normalScale: 0.10 });
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: '#141214', roughness: 0.12, clearcoat: 1.0 });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  const wingMat = createCockroachWingMaterial();

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.018;
  root.add(bodyGroup);

  // Segmented rounded caramel abdomen (5 clear tactile segments!)
  const segSpecs = [
    { z: 0.016, sx: 0.017, sy: 0.011, sz: 0.014, mat: pronotumMat }, // thorax / pronotum
    { z: 0.002, sx: 0.0185, sy: 0.0115, sz: 0.013, mat: caramelMat },
    { z: -0.012, sx: 0.018, sy: 0.011, sz: 0.012, mat: darkCaramelMat },
    { z: -0.025, sx: 0.0155, sy: 0.0095, sz: 0.011, mat: caramelMat },
    { z: -0.036, sx: 0.0115, sy: 0.0075, sz: 0.009, mat: darkCaramelMat },
  ];
  for (const s of segSpecs) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), s.mat);
    seg.scale.set(s.sx, s.sy, s.sz);
    seg.position.set(0, 0, s.z);
    bodyGroup.add(seg);
  }

  // Head + Big Cute Round Eyes
  const head = new THREE.Group();
  head.position.set(0, -0.001, 0.031);
  bodyGroup.add(head);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.011, 16, 14), darkCaramelMat);
  headMesh.scale.set(1.05, 0.85, 0.95);
  head.add(headMesh);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 12, 12), eyeMat);
    eye.position.set(side * 0.0078, 0.0032, 0.0068);
    head.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 8, 8), glintMat);
    glint.position.set(side * 0.009, 0.0052, 0.0105);
    head.add(glint);
  }

  // 2 Long Flexible Front Antennae
  const buildAntenna = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.0055, 0.003, 0.008);
    head.add(pivot);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.015, 0.012, 0.024),
      new THREE.Vector3(side * 0.032, 0.016, 0.048),
      new THREE.Vector3(side * 0.048, 0.008, 0.066),
    ]);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.0013, 6, false), legMat);
    pivot.add(mesh);
    return pivot;
  };
  const leftAntenna = buildAntenna(-1);
  const rightAntenna = buildAntenna(1);

  // 2 Prominent Rear Wind-Sensor Antennae (CERCI!) on abdomen tip (-Z)
  const buildCercus = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.006, 0.002, -0.041);
    bodyGroup.add(pivot);

    // Tapered segmented sensory horn + tiny glowing cyan-tinted sensory bristles feel
    const seg1 = new THREE.Mesh(new THREE.ConeGeometry(0.0032, 0.022, 10), pronotumMat);
    seg1.rotation.x = -Math.PI * 0.58;
    seg1.rotation.z = side * 0.34;
    seg1.position.set(side * 0.004, 0.004, -0.009);
    pivot.add(seg1);

    // Tip extension so bending reads dramatically in Shot 02 macro cutaway
    const tipPivot = new THREE.Group();
    tipPivot.position.set(side * 0.008, 0.008, -0.018);
    pivot.add(tipPivot);

    const tipMesh = new THREE.Mesh(new THREE.ConeGeometry(0.0018, 0.014, 8), darkCaramelMat);
    tipMesh.rotation.x = -Math.PI * 0.62;
    tipMesh.rotation.z = side * 0.28;
    tipMesh.position.set(side * 0.002, 0.002, -0.006);
    tipPivot.add(tipMesh);

    return { pivot, tipPivot };
  };
  const leftCercus = buildCercus(-1);
  const rightCercus = buildCercus(1);

  // 6 Articulated Legs (3 pairs)
  const legs = [];
  const legZ = [0.016, 0.0, -0.018];
  for (let i = 0; i < 3; i++) {
    for (const side of [-1, 1]) {
      const lp = new THREE.Group();
      lp.position.set(side * 0.014, -0.004, legZ[i]);
      bodyGroup.add(lp);

      const femur = new THREE.Mesh(new THREE.CapsuleGeometry(0.0020, 0.016, 5, 8), legMat);
      femur.rotation.z = side * 1.15;
      femur.position.set(side * 0.009, 0.001, (1 - i) * 0.005);
      lp.add(femur);

      const tibia = new THREE.Mesh(new THREE.CapsuleGeometry(0.0015, 0.018, 5, 8), darkCaramelMat);
      tibia.rotation.z = side * 0.38;
      tibia.position.set(side * 0.020, -0.008, (1 - i) * 0.010);
      lp.add(tibia);

      legs.push({ pivot: lp, side, idx: i });
    }
  }

  // 2 Semi-Transparent Veined Amber Wings
  const buildWing = (side) => {
    const wp = new THREE.Group();
    wp.position.set(side * 0.006, 0.010, 0.014);
    bodyGroup.add(wp);

    const wingGeo = new THREE.PlaneGeometry(0.056, 0.026);
    // Align root at x=0 extending along +X, then rotate to trail backward along -Z when folded
    wingGeo.translate(0.028, 0, 0);
    const wingMesh = new THREE.Mesh(wingGeo, wingMat);
    wingMesh.rotation.x = -Math.PI / 2;
    wingMesh.rotation.z = -Math.PI / 2;
    wingMesh.scale.x = side;
    wp.add(wingMesh);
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

/**
 * Animate cockroach cerci wind-bend, antennae alertness, leg cycle, and wing spread cleanly.
 */
export function updateKecoakClay(bug, opts = {}) {
  const t = opts.t ?? 0;
  const alert = opts.alert ?? 0;
  const cerciBend = opts.cerciBend ?? 0; // 0 = relaxed upright, 1 = blown sharply back/flat
  const wingSpread = opts.wingSpread ?? 0;

  // Front antennae jitter & erect alert
  bug.leftAntenna.rotation.set(-alert * 0.45 + Math.sin(t * 9) * 0.08, Math.sin(t * 7) * 0.12, 0);
  bug.rightAntenna.rotation.set(-alert * 0.45 + Math.cos(t * 8.5) * 0.08, -Math.sin(t * 6.5) * 0.12, 0);

  // Rear cerci bending dramatically under wind pressure (Shot 02 bullet-time!)
  const flutter = Math.sin(t * 36) * 0.08 * cerciBend;
  bug.leftCercus.pivot.rotation.set(cerciBend * 0.65 + flutter, -cerciBend * 0.35, -cerciBend * 0.25);
  bug.leftCercus.tipPivot.rotation.set(cerciBend * 0.72, 0, 0);
  bug.rightCercus.pivot.rotation.set(cerciBend * 0.65 - flutter, cerciBend * 0.35, cerciBend * 0.25);
  bug.rightCercus.tipPivot.rotation.set(cerciBend * 0.72, 0, 0);

  // Wings
  const flap = wingSpread > 0.05 ? Math.sin(t * 58) * 0.35 * wingSpread : 0;
  bug.leftWing.rotation.set(wingSpread * 0.4 + flap, -wingSpread * 1.05, wingSpread * 0.2);
  bug.rightWing.rotation.set(wingSpread * 0.4 - flap, wingSpread * 1.05, -wingSpread * 0.2);
}

/* ======================== TRUE FIRST-PERSON FOREGROUND POV RIG ======================== */

/**
 * Camera-child foreground body rig for true cockroach first-person POV shots:
 * - Top edge of caramel head + 2 flexing front antennae at bottom of lens
 * - Optional 2 scrambling front leg tips (Shot 03 vertical climb & Shot 04 oil slip)
 * - Optional 2 unfurling semi-transparent veined amber wings in bottom-left/right (Shot 05 & 06)
 */
export function buildCockroachPovRig() {
  const rig = new THREE.Group();
  rig.name = 'CockroachPovRig';

  const headMat = makeClayMaterial('#9E4F20', { roughness: 0.46, normalScale: 0.12 });
  const antennaMat = makeClayMaterial('#763514', { roughness: 0.48, normalScale: 0.10 });
  const wingMat = createCockroachWingMaterial();

  // Top crest of head peeking at very bottom center of frame
  const headCrest = new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 12), headMat);
  headCrest.scale.set(1.45, 0.55, 0.85);
  headCrest.position.set(0, -0.072, -0.095);
  rig.add(headCrest);

  // 2 Front Antennae framing lower-left & lower-right edges of the POV lens
  const buildPovAntenna = (side) => {
    const p = new THREE.Group();
    p.position.set(side * 0.018, -0.058, -0.088);
    rig.add(p);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.022, 0.018, -0.035),
      new THREE.Vector3(side * 0.042, 0.032, -0.075),
      new THREE.Vector3(side * 0.056, 0.025, -0.110),
    ]);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0022, 8, false), antennaMat);
    p.add(mesh);
    return p;
  };
  const leftAnt = buildPovAntenna(-1);
  const rightAnt = buildPovAntenna(1);

  // 2 Scrambling Front Leg Tips (for Shot 03 climb & Shot 04 oil slip)
  const legsGroup = new THREE.Group();
  rig.add(legsGroup);
  const buildPovLeg = (side) => {
    const lp = new THREE.Group();
    lp.position.set(side * 0.048, -0.068, -0.105);
    legsGroup.add(lp);
    const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.032, 6, 8), antennaMat);
    seg1.rotation.z = side * 0.45;
    seg1.rotation.x = 0.5;
    seg1.position.set(side * 0.005, 0.014, -0.012);
    lp.add(seg1);
    const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0030, 0.028, 6, 8), headMat);
    seg2.rotation.z = side * 0.18;
    seg2.rotation.x = 0.85;
    seg2.position.set(side * 0.009, 0.032, -0.028);
    lp.add(seg2);
    return lp;
  };
  const leftLeg = buildPovLeg(-1);
  const rightLeg = buildPovLeg(1);

  // 2 Unfurling Semi-Transparent Veined Amber Wings in bottom-left & bottom-right lens corners
  const wingsGroup = new THREE.Group();
  rig.add(wingsGroup);

  const buildPovWing = (side) => {
    const wp = new THREE.Group();
    wp.position.set(side * 0.028, -0.052, -0.095);
    wingsGroup.add(wp);
    const geo = new THREE.PlaneGeometry(0.135, 0.068);
    geo.translate(side * 0.058, 0.018, 0);
    // Flip UV horizontally on left wing so veins fan outward symmetrically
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
  antennaStiff = 0,      // 0 = gentle idle sway, 1 = stiff upright shock!
  showLegs = false,
  legSpeed = 24,
  legFlail = 0,          // 1 = frantic oil slip flailing
  wingSpread = 0,        // 0 = hidden, 0..1 = unfurling wide in lower corners
  wingBuzzFreq = 54,
} = {}) {
  pov.rig.visible = visible;
  if (!visible) return;

  // Antenna animation
  const sway = (1 - antennaStiff * 0.85) * Math.sin(t * 5.2) * 0.14;
  const twitch = antennaStiff * Math.sin(t * 32) * 0.03;
  pov.leftAnt.rotation.set(antennaStiff * 0.35 + twitch, sway, -antennaStiff * 0.22);
  pov.rightAnt.rotation.set(antennaStiff * 0.35 - twitch, -sway, antennaStiff * 0.22);

  // Scrambling / slipping front leg tips
  pov.legsGroup.visible = showLegs;
  if (showLegs) {
    const amp = legFlail > 0.5 ? 0.45 : 0.28;
    const freq = legFlail > 0.5 ? 36 : legSpeed;
    pov.leftLeg.rotation.set(Math.sin(t * freq) * amp, 0, Math.cos(t * freq * 0.8) * amp * 0.6);
    pov.rightLeg.rotation.set(Math.sin(t * freq + Math.PI) * amp, 0, -Math.cos(t * freq * 0.8) * amp * 0.6);
  }

  // Unfurling & buzzing veined amber wings fanning visibly into lower-left & lower-right frame!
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
