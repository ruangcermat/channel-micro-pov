/**
 * core/mas_dimas_glb.js
 * Three.js r186 loader & animation/expression controller for the authentic
 * `plugin-img2glb` (TRELLIS) + `plugin-character` (18-bone geodesic rig) Mas Dimas GLB asset.
 *
 * Features:
 *  - Loads 18-bone geodesic-skinned TRELLIS `mas_dimas.glb` via GLTFLoader.
 *  - Preserves authentic TRELLIS Tactile Matte Polymer Clay mesh & texture (roughness 0.68, metalness 0).
 *  - Swaps full-UV expression variants (`calm` = TRELLIS + crisp "JADI APA", `shock`, `angry`, `terror`)
 *    plus drives the 3D `jawOpen` morph target on the mesh.
 *  - Exposes real bone-attached hand sockets (`rightHandSocket`, `leftHandSocket`) and `setMasDimasGLBPose()`.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE_ASSET_URL = '/03_pipeline/threejs_studio/assets/mas_dimas';

function loadSRGBTexture(loader, url) {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.flipY = false; // glTF 2.0 top-down UV convention
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      reject
    );
  });
}

export async function loadMasDimasGLB(baseUrl = BASE_ASSET_URL) {
  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();

  const [gltf, texCalm, texShock, texAngry, texTerror] = await Promise.all([
    gltfLoader.loadAsync(`${baseUrl}/mas_dimas.glb`),
    loadSRGBTexture(texLoader, `${baseUrl}/mas_dimas_tex_calm.png`),
    loadSRGBTexture(texLoader, `${baseUrl}/mas_dimas_tex_shock.png`),
    loadSRGBTexture(texLoader, `${baseUrl}/mas_dimas_tex_angry.png`),
    loadSRGBTexture(texLoader, `${baseUrl}/mas_dimas_tex_terror.png`),
  ]);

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
        const mat = obj.material;
        mat.metalness = 0.0;
        mat.roughness = 0.68;
        mat.map = texCalm;
        mat.needsUpdate = true;
      }
    }
  });

  // Store exact bind rest rotations
  const restRot = {};
  for (const [name, bone] of Object.entries(bones)) {
    restRot[name] = bone.rotation.clone();
  }

  // Attach prop grip sockets directly to handR & handL bones
  const rightHandSocket = new THREE.Group();
  rightHandSocket.name = 'rightHandSocket';
  rightHandSocket.position.set(0.015, -0.085, 0.028);
  if (bones.handR) bones.handR.add(rightHandSocket);

  const leftHandSocket = new THREE.Group();
  leftHandSocket.name = 'leftHandSocket';
  leftHandSocket.position.set(-0.015, -0.085, 0.028);
  if (bones.handL) bones.handL.add(leftHandSocket);

  const exprTextures = {
    calm: texCalm,
    shock: texShock,
    angry: texAngry,
    terror: texTerror,
  };

  const char = {
    root,
    scene: gltf.scene,
    bones,
    meshes,
    mainMesh,
    headMesh: mainMesh,
    restRot,
    rightHandSocket,
    leftHandSocket,
    exprTextures,
    currentExpr: 'calm',
    setExpression(expr = 'calm') {
      return setMasDimasGLBExpression(char, expr);
    },
    setPose(pose = {}) {
      return setMasDimasGLBPose(char, pose);
    },
  };

  root.updateMatrixWorld(true);
  return char;
}

export function setMasDimasGLBExpression(char, expr = 'calm') {
  const key = char.exprTextures[expr] ? expr : 'calm';
  char.currentExpr = key;
  const targetMesh = char.mainMesh || char.headMesh;
  if (targetMesh && targetMesh.material) {
    targetMesh.material.map = char.exprTextures[key];
    targetMesh.material.needsUpdate = true;
  }
  if (targetMesh && targetMesh.morphTargetInfluences && targetMesh.morphTargetInfluences.length > 0) {
    const jawVal = key === 'terror' ? 1.0 : key === 'shock' ? 0.55 : 0.0;
    targetMesh.morphTargetInfluences[0] = jawVal;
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
