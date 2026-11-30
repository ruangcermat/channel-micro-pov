/**
 * core/material_unifier.js
 * Unified Stylized Semi-Matte material harmonizer for the Lightweight Asset-First
 * Three.js r186 Studio (Poly Haven, Kenney.nl, Quaternius, OpenGameArt, MPFB2).
 *
 * Ensures assets downloaded from heterogeneous CC0 sources share one cohesive
 * Stylized Semi-Matte visual language:
 *   - Roughness normalized into [0.55, 0.75] (with explicit exceptions for glass/eye/metal/water).
 *   - Metalness clamped so photorealistic chrome never breaks the stylized semi-matte look.
 *   - Shadow casting/receiving enabled + consistent sRGB color space + AgX-friendly envMapIntensity.
 *   - Grounding helper (`groundToY`) & anti-clipping `Box3` placement utility (`placeOnSurface`).
 */
import * as THREE from 'three';

const EYE_OR_GLASS_RE = /(eye|cornea|glass|water|liquid|lens|window|mirror|gloss|bulb|lamp_glass)/i;
const METAL_PROP_RE = /(steel|chrome|brass|copper|faucet|sink|tap|pan|pot|kettle|jug|blade|knife|metal|can)/i;

/**
 * Unify all meshes under `root` to Stylized Semi-Matte PBR standards.
 *
 * @param {THREE.Object3D} root
 * @param {object} [opts]
 * @param {number} [opts.minRoughness=0.55]
 * @param {number} [opts.maxRoughness=0.75]
 * @param {number} [opts.maxMetalness=0.25]
 * @param {number} [opts.envMapIntensity=0.45]
 * @param {number|string|null} [opts.tintColor=null]  Optional subtle tint color
 * @param {number} [opts.tintStrength=0.0]
 * @param {boolean} [opts.castShadow=true]
 * @param {boolean} [opts.receiveShadow=true]
 * @param {boolean} [opts.preserveSkinAndEyes=true]
 */
export function unifyMaterial(root, opts = {}) {
  const {
    minRoughness = 0.55,
    maxRoughness = 0.75,
    maxMetalness = 0.25,
    envMapIntensity = 0.45,
    tintColor = null,
    tintStrength = 0.0,
    castShadow = true,
    receiveShadow = true,
    preserveSkinAndEyes = true,
  } = opts;

  const tint = tintColor ? new THREE.Color(tintColor) : null;
  let meshCount = 0;
  let triCount = 0;

  root.traverse((obj) => {
    if (!obj.isMesh && !obj.isSkinnedMesh) return;
    meshCount++;
    if (obj.geometry) {
      const idx = obj.geometry.index;
      triCount += idx ? idx.count / 3 : (obj.geometry.attributes.position?.count || 0) / 3;
    }

    obj.castShadow = castShadow;
    obj.receiveShadow = receiveShadow;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (!m) continue;

      const tag = `${obj.name || ''} ${m.name || ''}`;
      const isEyeOrGlass = preserveSkinAndEyes && EYE_OR_GLASS_RE.test(tag);
      const isMetalProp = METAL_PROP_RE.test(tag);

      // Convert MeshBasicMaterial / Phong / Lambert from legacy CC0 packs to MeshStandardMaterial
      let mat = m;
      if (!m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial) {
        mat = new THREE.MeshStandardMaterial({
          name: m.name,
          color: m.color ? m.color.clone() : new THREE.Color(0xcccccc),
          map: m.map || null,
          transparent: !!m.transparent,
          opacity: m.opacity ?? 1.0,
          alphaTest: m.alphaTest ?? 0.0,
          side: m.side ?? THREE.FrontSide,
        });
        if (Array.isArray(obj.material)) obj.material[i] = mat;
        else obj.material = mat;
      }

      if (mat.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.anisotropy = 4;
      }

      if (isEyeOrGlass) {
        // Keep eyes & glass crisp and glossy
        mat.roughness = Math.min(mat.roughness ?? 0.12, 0.18);
        mat.metalness = 0.0;
        mat.envMapIntensity = Math.max(envMapIntensity, 0.75);
      } else if (isMetalProp) {
        // Soft satin-matte kitchen metal (never noisy harsh mirror!)
        const baseR = mat.roughnessMap ? 1.0 : Math.min(maxRoughness, Math.max(0.38, mat.roughness ?? 0.48));
        mat.roughness = baseR;
        mat.metalness = Math.min(0.60, Math.max(0.18, mat.metalness ?? 0.35));
        mat.envMapIntensity = envMapIntensity * 1.15;
      } else {
        // Stylized Semi-Matte core band [0.55 .. 0.75]
        if (mat.roughnessMap) {
          // When a roughnessMap is present, Three.js multiplies roughness * map.g;
          // clamp roughness scalar so effective finish stays cleanly semi-matte
          mat.roughness = Math.min(1.0, Math.max(minRoughness, mat.roughness ?? 0.72));
        } else {
          const curR = mat.roughness ?? 0.65;
          mat.roughness = Math.min(maxRoughness, Math.max(minRoughness, curR));
        }
        mat.metalness = Math.min(maxMetalness, mat.metalness ?? 0.0);
        mat.envMapIntensity = envMapIntensity;
      }

      if (mat.normalScale && mat.normalMap) {
        mat.normalScale.set(0.45, 0.45);
      }

      if (tint && tintStrength > 0 && mat.color && !isEyeOrGlass) {
        mat.color.lerp(tint, tintStrength);
      }

      mat.needsUpdate = true;
    }
  });

  return { meshCount, triCount: Math.round(triCount) };
}

/**
 * Normalize an arbitrary CC0 model to a target real-world height (or max dimension),
 * center X/Z on origin, and ground its lowest bounding-box vertex strictly on `y = targetY`.
 * Prevents floating or floor/counter-clipping props!
 */
export function fitAndGroundProp(obj, {
  targetHeight = null,
  targetMaxDim = null,
  targetY = 0.0,
  centerXZ = true,
  rotY = 0.0,
} = {}) {
  const wrapper = new THREE.Group();
  wrapper.name = obj.name ? `${obj.name}_grounded` : 'grounded_prop';
  obj.rotation.y += rotY;
  wrapper.add(obj);
  wrapper.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(wrapper);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let s = 1.0;
  if (targetHeight && size.y > 1e-5) {
    s = targetHeight / size.y;
  } else if (targetMaxDim) {
    const m = Math.max(size.x, size.y, size.z);
    if (m > 1e-5) s = targetMaxDim / m;
  }

  obj.scale.multiplyScalar(s);
  wrapper.updateMatrixWorld(true);

  const box2 = new THREE.Box3().setFromObject(wrapper);
  const c2 = new THREE.Vector3();
  box2.getCenter(c2);

  if (centerXZ) {
    obj.position.x -= c2.x;
    obj.position.z -= c2.z;
  }
  obj.position.y += (targetY - box2.min.y);
  wrapper.updateMatrixWorld(true);

  const finalBox = new THREE.Box3().setFromObject(wrapper);
  return { wrapper, box: finalBox, scaleApplied: s };
}
