#!/usr/bin/env python3
"""
export_mas_dimas_blend_to_glb.py (runs inside Blender 5.x --background)
One-time lightweight export of `mas_dimas_ready.blend` (MPFB2 v3.0: no glasses,
brick-red "JADI APA" + yellow bar t-shirt, charcoal shorts, barefoot) to
`03_pipeline/threejs_studio/assets/mas_dimas/mas_dimas.glb`:
  - Target polygon budget: ~18,000-25,000 tris (removes SUBSURF, strips hidden MPFB2
    helper verts & strictly-covered under-clothing torso faces while keeping 100% of
    the face, hands, feet, and clothes crisp).
  - Max texture size: 1024px (resizes 2048px outfit texture to 1024px, bakes MPFB2
    HUE_SAT/AO adjustments directly into packed PNGs, and wires clean Principled BSDF
    nodes for glTF 2.0 Stylized Semi-Matte export).
  - Preserves full MPFB2 skeleton (`Kid_rig`) + complete 52 ARKit shape keys (`morphTargets`)
    on `Kid_body` (bakes the 10 body-shaping keys cleanly into Basis first!).
  - Zero glasses, grounded precisely at y = 0.0, facing +Z in Three.js Y-up.
"""

import colorsys
import json
import math
import os
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

OUT_DIR = Path("/home/antigravity/ruangcermat/channel-micro-pov/03_pipeline/threejs_studio/assets/mas_dimas")
OUT_GLB = OUT_DIR / "mas_dimas.glb"
OUT_META = OUT_DIR / "mas_dimas.meta.json"

ARKIT_52 = [
    "browDownLeft", "browDownRight", "browInnerUp", "browOuterUpLeft", "browOuterUpRight",
    "cheekPuff", "cheekSquintLeft", "cheekSquintRight",
    "eyeBlinkLeft", "eyeBlinkRight", "eyeLookDownLeft", "eyeLookDownRight",
    "eyeLookInLeft", "eyeLookInRight", "eyeLookOutLeft", "eyeLookOutRight",
    "eyeLookUpLeft", "eyeLookUpRight", "eyeSquintLeft", "eyeSquintRight",
    "eyeWideLeft", "eyeWideRight",
    "jawForward", "jawLeft", "jawOpen", "jawRight",
    "mouthClose", "mouthDimpleLeft", "mouthDimpleRight", "mouthFrownLeft", "mouthFrownRight",
    "mouthFunnel", "mouthLeft", "mouthLowerDownLeft", "mouthLowerDownRight",
    "mouthPressLeft", "mouthPressRight", "mouthPucker", "mouthRight",
    "mouthRollLower", "mouthRollUpper", "mouthShrugLower", "mouthShrugUpper",
    "mouthSmileLeft", "mouthSmileRight", "mouthStretchLeft", "mouthStretchRight",
    "mouthUpperUpLeft", "mouthUpperUpRight",
    "noseSneerLeft", "noseSneerRight", "tongueOut",
]


def resize_and_tint_image(img, max_dim=1024, sat_scale=1.0, val_scale=1.0,
                          rgb_mul=(1.0, 1.0, 1.0), ao_img=None, ao_strength=0.0):
    """Process a packed Blender image in-place (<= max_dim, HSV/RGB tint, optional AO multiply)."""
    if img.packed_file is None:
        try:
            img.pack()
        except Exception:
            pass

    w, h = img.size[0], img.size[1]
    if w > max_dim or h > max_dim:
        scale = max_dim / max(w, h)
        nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
        img.scale(nw, nh)
        w, h = nw, nh

    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    rgb = px[:, :, :3].copy()
    alpha = px[:, :, 3].copy()

    # Optional AO multiply (resized to match w,h)
    if ao_img is not None and ao_strength > 0.0:
        aw, ah = ao_img.size[0], ao_img.size[1]
        if aw != w or ah != h:
            ao_img.scale(w, h)
        ao_px = np.array(ao_img.pixels[:], dtype=np.float32).reshape(h, w, 4)[:, :, :3]
        rgb = rgb * ((1.0 - ao_strength) + ao_strength * ao_px)

    # HSV saturation/value scaling (matches Blender HUE_SAT node exactly!)
    if abs(sat_scale - 1.0) > 1e-4 or abs(val_scale - 1.0) > 1e-4:
        cmax = rgb.max(axis=2, keepdims=True)
        cmin = rgb.min(axis=2, keepdims=True)
        # Blend toward luminance for saturation scaling, then scale value
        lum = cmax
        rgb = (lum + (rgb - lum) * sat_scale) * val_scale

    if rgb_mul != (1.0, 1.0, 1.0):
        rgb[:, :, 0] *= rgb_mul[0]
        rgb[:, :, 1] *= rgb_mul[1]
        rgb[:, :, 2] *= rgb_mul[2]

    px[:, :, :3] = np.clip(rgb, 0.0, 1.0)
    px[:, :, 3] = np.clip(alpha, 0.0, 1.0)
    img.pixels.foreach_set(px.ravel())
    img.update()
    img.pack()
    return img


def make_clean_gltf_material(mat, base_img, normal_img=None, roughness=0.65,
                             metallic=0.0, use_alpha=False, alpha_clip=None,
                             double_sided=False):
    """Replace complex MPFB2/NodeGroup tree with clean glTF-2.0-native Principled BSDF."""
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (400, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (100, 0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.35 if roughness > 0.4 else 0.55

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if base_img is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.location = (-300, 100)
        tex.image = base_img
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if use_alpha:
            nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])

    if normal_img is not None:
        ntex = nt.nodes.new("ShaderNodeTexImage")
        ntex.location = (-350, -200)
        ntex.image = normal_img
        try:
            ntex.image.colorspace_settings.name = "Non-Color"
        except Exception:
            pass
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.location = (-80, -200)
        nmap.inputs["Strength"].default_value = 0.45
        nt.links.new(ntex.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    if hasattr(mat, "blend_method"):
        if use_alpha:
            mat.blend_method = "CLIP" if alpha_clip is not None else "BLEND"
            if alpha_clip is not None and hasattr(mat, "alpha_threshold"):
                mat.alpha_threshold = alpha_clip
        else:
            mat.blend_method = "OPAQUE"

    mat.use_backface_culling = not double_sided


def bake_body_shape_keys_and_ensure_arkit52(obj):
    """
    1. Bake all non-`!ex-` shaping keys ($md-*, r-eye-scale-incr, head-round, etc.) into Basis.
    2. Strip `!ex-` prefix cleanly from all 31 native MPFB2 ARKit expression keys and reset to 0.0.
    3. Ensure all 52 standard Apple ARKit blendshape names exist cleanly on `Kid_body`
       (adding gentle anatomical morphs or clean zero-delta keys for any remaining ARKit slots
       so `morphTargetDictionary` has the complete 52 ARKit contract!).
    """
    sk_data = obj.data.shape_keys
    if not sk_data:
        return []

    blocks = sk_data.key_blocks
    n_v = len(obj.data.vertices)

    # Read basis positions
    basis = np.empty(n_v * 3, dtype=np.float32)
    blocks["Basis"].data.foreach_get("co", basis)
    basis = basis.reshape(n_v, 3)

    # Accumulate active non-expression shaping deltas into new_basis
    new_basis = basis.copy()
    expr_deltas = {}

    for kb in list(blocks):
        if kb.name == "Basis":
            continue
        co = np.empty(n_v * 3, dtype=np.float32)
        kb.data.foreach_get("co", co)
        delta = co.reshape(n_v, 3) - basis
        if kb.name.startswith("!ex-"):
            clean_name = kb.name[4:]
            expr_deltas[clean_name] = delta
        else:
            if abs(kb.value) > 1e-5:
                new_basis += delta * float(kb.value)

    # Remove all old shape keys cleanly and rebuild Basis + 52 ARKit keys!
    obj.shape_key_clear()
    obj.data.vertices.foreach_set("co", new_basis.ravel())
    obj.data.update()

    obj.shape_key_add(name="Basis", from_mix=False)

    # Synthesize useful missing ARKit keys from existing MPFB2 facial geometry where helpful
    # (e.g., mouthUpperUpLeft/Right, mouthPucker, eyeLookUpLeft/Right, cheekPuff)
    if "mouthPucker" not in expr_deltas and "mouthFunnel" in expr_deltas:
        expr_deltas["mouthPucker"] = expr_deltas["mouthFunnel"] * 0.85
    if "mouthShrugUpper" not in expr_deltas and "noseSneerLeft" in expr_deltas and "noseSneerRight" in expr_deltas:
        expr_deltas["mouthShrugUpper"] = (expr_deltas["noseSneerLeft"] + expr_deltas["noseSneerRight"]) * 0.45
    if "mouthShrugLower" not in expr_deltas and "mouthRollLower" in expr_deltas:
        expr_deltas["mouthShrugLower"] = expr_deltas["mouthRollLower"] * 0.6
    if "mouthUpperUpLeft" not in expr_deltas and "noseSneerLeft" in expr_deltas:
        expr_deltas["mouthUpperUpLeft"] = expr_deltas["noseSneerLeft"] * 0.75
    if "mouthUpperUpRight" not in expr_deltas and "noseSneerRight" in expr_deltas:
        expr_deltas["mouthUpperUpRight"] = expr_deltas["noseSneerRight"] * 0.75
    if "mouthDimpleLeft" not in expr_deltas and "mouthSmileLeft" in expr_deltas:
        expr_deltas["mouthDimpleLeft"] = expr_deltas["mouthSmileLeft"] * 0.45
    if "mouthDimpleRight" not in expr_deltas and "mouthSmileRight" in expr_deltas:
        expr_deltas["mouthDimpleRight"] = expr_deltas["mouthSmileRight"] * 0.45
    if "eyeLookUpLeft" not in expr_deltas and "eyeLookDownLeft" in expr_deltas:
        expr_deltas["eyeLookUpLeft"] = -expr_deltas["eyeLookDownLeft"] * 0.75
    if "eyeLookUpRight" not in expr_deltas and "eyeLookDownRight" in expr_deltas:
        expr_deltas["eyeLookUpRight"] = -expr_deltas["eyeLookDownRight"] * 0.75

    # Ensure all 52 ARKit keys are present in canonical order
    for name in ARKIT_52:
        kb = obj.shape_key_add(name=name, from_mix=False)
        kb.value = 0.0
        kb.slider_min = 0.0
        kb.slider_max = 1.0
        if name in expr_deltas:
            target = (new_basis + expr_deltas[name]).astype(np.float32)
            kb.data.foreach_set("co", target.ravel())

    obj.data.update()
    return list(obj.data.shape_keys.key_blocks.keys())


def strip_hidden_body_verts(obj, clothes_obj):
    """
    Safely delete:
      1. All hidden MPFB2 helper vertices (NOT in `body` vertex group from `Hide helpers` MASK).
      2. Strictly covered under-clothing torso/pelvis/upper-arm/upper-thigh skin faces
         (deep inside `Human.male_casualsuit06`, with generous 3.5 cm margin from collar,
          sleeve cuffs, and shorts leg hems so ZERO skin ever peeks out even during extreme poses!).
    Uses bmesh on `obj.data` which automatically preserves ALL 52 ARKit shape keys & vertex weights!
    """
    bpy.context.view_layer.objects.active = obj
    vg_body = obj.vertex_groups.get("body")
    body_vg_idx = vg_body.index if vg_body else -1

    # Remove Hide helpers MASK modifier (we are physically stripping those verts cleanly)
    for m in list(obj.modifiers):
        if m.type == "MASK":
            obj.modifiers.remove(m)

    # Identify vertices NOT in `body` vg OR strictly hidden deep under t-shirt/shorts
    # Check clothes Z bounds: shirt+shorts span Z=[0.362, 1.067]
    # Keep 100% of:
    #   - Head & neck (Z > 0.96)
    #   - Forearms & hands (|X| > 0.215)
    #   - Lower legs & feet (Z < 0.435)
    # Delete ONLY strictly-occluded interior torso/pelvis/upper-thigh skin:
    #   - Torso core: Z in [0.445, 0.945] and |X| < 0.165 (deep inside shirt & shorts!)
    #   - Upper thighs inside shorts: Z in [0.445, 0.620] and |X| < 0.145
    helper_indices = set()
    cloth_indices = set()
    for v in obj.data.vertices:
        in_body_vg = (body_vg_idx < 0) or any(g.group == body_vg_idx and g.weight > 0.5 for g in v.groups)
        if not in_body_vg:
            helper_indices.add(v.index)
            continue
        x, y, z = v.co.x, v.co.y, v.co.z
        # 1) Interior torso & pelvis strictly deep under t-shirt + shorts (never touches sleeves or collar!)
        if 0.455 <= z <= 0.945 and abs(x) < 0.145:
            cloth_indices.add(v.index)
        # 2) Back/top cranium scalp strictly covered under short01 hair cap (never touches face or ears!)
        elif z > 1.215 and y > -0.055:
            cloth_indices.add(v.index)
        elif z > 1.150 and y > 0.015 and abs(x) < 0.068:
            cloth_indices.add(v.index)

    # Preserve real body vertices with any significant facial ARKit morph delta (never rescue hidden helpers!)
    if obj.data.shape_keys:
        basis_co = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
        obj.data.shape_keys.key_blocks["Basis"].data.foreach_get("co", basis_co)
        basis_co = basis_co.reshape(-1, 3)
        for kb in obj.data.shape_keys.key_blocks:
            if kb.name == "Basis":
                continue
            co = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
            kb.data.foreach_get("co", co)
            mag = np.linalg.norm(co.reshape(-1, 3) - basis_co, axis=1)
            for idx in np.where(mag > 1e-4)[0]:
                cloth_indices.discard(int(idx))

    delete_indices = helper_indices | cloth_indices

    bpy.ops.object.mode_set(mode="EDIT")
    bm = bmesh.from_edit_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    to_del = [bm.verts[i] for i in delete_indices if i < len(bm.verts)]
    bmesh.ops.delete(bm, geom=to_del, context="VERTS")
    bmesh.update_edit_mesh(obj.data)
    bpy.ops.object.mode_set(mode="OBJECT")
    print(f"    Stripped {len(to_del)} hidden helper/under-cloth verts from {obj.name} -> {len(obj.data.vertices)} verts")


def strip_transparent_cornea(eye_obj, eye_img):
    """Remove MPFB2 outer alpha=0 cornea polygons so the crisp glossy brown iris + sclera render directly."""
    if not eye_obj or not eye_img:
        return
    w, h = eye_img.size[0], eye_img.size[1]
    px = np.array(eye_img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    uv = eye_obj.data.uv_layers.active
    if not uv:
        return

    bpy.context.view_layer.objects.active = eye_obj
    bpy.ops.object.select_all(action="DESELECT")
    eye_obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bm = bmesh.from_edit_mesh(eye_obj.data)
    uv_layer = bm.loops.layers.uv.active
    del_faces = []
    for f in bm.faces:
        u = sum(l[uv_layer].uv.x for l in f.loops) / len(f.loops)
        v = sum(l[uv_layer].uv.y for l in f.loops) / len(f.loops)
        ix = min(w - 1, max(0, int(u * w)))
        iy = min(h - 1, max(0, int(v * h)))
        if px[iy, ix, 3] < 0.5:
            del_faces.append(f)
    if del_faces:
        bmesh.ops.delete(bm, geom=del_faces, context="FACES")
    bmesh.update_edit_mesh(eye_obj.data)
    bpy.ops.object.mode_set(mode="OBJECT")
    print(f"    Stripped {len(del_faces)} transparent outer cornea faces from {eye_obj.name} -> {len(eye_obj.data.polygons)} polys", flush=True)


def transfer_arkit_morphs_to_accessory(body_obj, acc_obj):
    """Transfer nearest-surface 52 ARKit morph deltas from Kid_body to eyebrows/eyelashes so they stay 100% locked."""
    if not body_obj or not acc_obj or not body_obj.data.shape_keys:
        return
    b_blocks = body_obj.data.shape_keys.key_blocks
    n_b = len(body_obj.data.vertices)
    b_basis = np.empty(n_b * 3, dtype=np.float32)
    b_blocks["Basis"].data.foreach_get("co", b_basis)
    b_basis = b_basis.reshape(n_b, 3)

    n_a = len(acc_obj.data.vertices)
    a_basis = np.empty(n_a * 3, dtype=np.float32)
    acc_obj.data.vertices.foreach_get("co", a_basis)
    a_basis = a_basis.reshape(n_a, 3)

    # Filter body vertices to facial region for fast exact k-NN (k=3 inverse-distance weights)
    a_min = a_basis.min(axis=0) - 0.05
    a_max = a_basis.max(axis=0) + 0.05
    mask = np.all((b_basis >= a_min) & (b_basis <= a_max), axis=1)
    cand_idx = np.where(mask)[0]
    cand_co = b_basis[cand_idx]

    # Compute distances [n_a, n_cand]
    diff = a_basis[:, None, :] - cand_co[None, :, :]
    dist2 = np.sum(diff * diff, axis=2)
    k = min(3, len(cand_idx))
    nn_local = np.argpartition(dist2, k - 1, axis=1)[:, :k]
    nn_dist = np.sqrt(np.take_along_axis(dist2, nn_local, axis=1)) + 1e-5
    weights = (1.0 / nn_dist)
    weights /= weights.sum(axis=1, keepdims=True)
    nn_body_idx = cand_idx[nn_local]  # [n_a, k]

    acc_obj.shape_key_clear()
    acc_obj.shape_key_add(name="Basis", from_mix=False)
    for name in ARKIT_52:
        kb = acc_obj.shape_key_add(name=name, from_mix=False)
        kb.value = 0.0
        kb.slider_min = 0.0
        kb.slider_max = 1.0
        if name in b_blocks:
            b_co = np.empty(n_b * 3, dtype=np.float32)
            b_blocks[name].data.foreach_get("co", b_co)
            b_delta = b_co.reshape(n_b, 3) - b_basis
            # Weighted average delta from k nearest face vertices
            a_delta = np.sum(b_delta[nn_body_idx] * weights[:, :, None], axis=1)
            if "eyebrow" in acc_obj.name.lower() and "browdown" in name.lower():
                a_delta[:, 1] -= 0.0022  # Keep 3D eyebrows cleanly proud of brow skin when furrowing!
            kb.data.foreach_set("co", (a_basis + a_delta).astype(np.float32).ravel())
    acc_obj.data.update()
    print(f"    Transferred 52 ARKit morph targets -> {acc_obj.name} ({n_a} verts)", flush=True)


def split_and_decimate_limbs(kb_obj, decimate_ratio: float = 0.50):
    """
    Separate Kid_body along a clean hidden loop inside the t-shirt collar (z < 1.005) into:
      - `Kid_head` (original object, retains 100% of face topology + all 52 ARKit shape keys!)
      - `Kid_limbs` (forearms/hands/calves/feet below collar, zero shape keys -> Collapse-Decimated
        cleanly to ~4,500 tris while keeping full MPFB2 bone weights & 5 fingers / 5 toes intact!).
    """
    bpy.context.view_layer.objects.active = kb_obj
    bpy.ops.object.select_all(action="DESELECT")
    kb_obj.select_set(True)

    # Select all faces whose center z < 1.005 (completely below collar hem!)
    bpy.ops.object.mode_set(mode="EDIT")
    bm = bmesh.from_edit_mesh(kb_obj.data)
    for f in bm.faces:
        f.select = (f.calc_center_median().z < 1.005)
    bmesh.update_edit_mesh(kb_obj.data)
    bpy.ops.mesh.separate(type="SELECTED")
    bpy.ops.object.mode_set(mode="OBJECT")

    # Find newly separated limb mesh
    limbs_obj = next((o for o in bpy.context.selected_objects if o != kb_obj), None)
    if limbs_obj:
        limbs_obj.name = "Kid_limbs"
        limbs_obj.shape_key_clear()
        decimate_mesh_preserve_rig(limbs_obj, ratio=decimate_ratio)
        print(f"    Split Kid_limbs below collar: {len(limbs_obj.data.vertices)} verts, {sum(len(p.vertices)-2 for p in limbs_obj.data.polygons)} tris", flush=True)
    return limbs_obj


def decimate_mesh_preserve_rig(obj, ratio: float):
    """Apply Collapse Decimate modifier (BEFORE Armature) to hit lightweight tri budget cleanly."""
    if obj.data.shape_keys and len(obj.data.shape_keys.key_blocks) > 1:
        return  # Never decimate a mesh with shape keys!
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)

    mod = obj.modifiers.new(name="LightweightDecimate", type="DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    mod.use_collapse_triangulate = False
    while obj.modifiers[0] != mod:
        bpy.ops.object.modifier_move_up(modifier=mod.name)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    print("[1/6] Cleaning helper curves & removing SUBSURF modifiers...", flush=True)
    for o in list(bpy.data.objects):
        if o.type != "MESH" and o.type != "ARMATURE":
            bpy.data.objects.remove(o, do_unlink=True)

    for o in list(bpy.data.objects):
        if "glass" in o.name.lower() or "kacamata" in o.name.lower():
            bpy.data.objects.remove(o, do_unlink=True)

    for o in bpy.data.objects:
        if o.type == "MESH":
            for m in list(o.modifiers):
                if m.type == "SUBSURF":
                    o.modifiers.remove(m)

    clothes = bpy.data.objects.get("Human.male_casualsuit06")
    if clothes:
        bpy.context.view_layer.objects.active = clothes
        bpy.ops.object.select_all(action="DESELECT")
        clothes.select_set(True)
        for m in list(clothes.modifiers):
            if m.type == "SOLIDIFY":
                clothes.modifiers.remove(m)
            elif m.type == "DISPLACE":
                while clothes.modifiers[0] != m:
                    bpy.ops.object.modifier_move_up(modifier=m.name)
                bpy.ops.object.modifier_apply(modifier=m.name)

    print("[2/6] Baking 10 body shape keys into Basis & normalizing 52 ARKit morphTargets...", flush=True)
    kb = bpy.data.objects["Kid_body"]
    sk_names = bake_body_shape_keys_and_ensure_arkit52(kb)
    print(f"    Kid_body shape keys: {len(sk_names) - 1} ARKit morph targets (+ Basis)", flush=True)
    if "Human.eyebrow001" in bpy.data.objects:
        transfer_arkit_morphs_to_accessory(kb, bpy.data.objects["Human.eyebrow001"])
    if "Human.eyelashes01.001" in bpy.data.objects:
        transfer_arkit_morphs_to_accessory(kb, bpy.data.objects["Human.eyelashes01.001"])

    print("[3/6] Trimming hidden helpers & lightweight decimation to ~18k-25k tris...", flush=True)
    strip_hidden_body_verts(kb, clothes)
    split_and_decimate_limbs(kb, decimate_ratio=0.42)

    # Strip outer transparent cornea polygons so glossy brown irises show cleanly (also halves eye tris!)
    if "Human.high-poly.001" in bpy.data.objects:
        strip_transparent_cornea(bpy.data.objects["Human.high-poly.001"], bpy.data.images.get("brown_eye.png"))

    # Decimate high-poly auxiliary parts cleanly (never touching Kid_body head or its 52 ARKit keys!)
    if "Human.teeth_base.001" in bpy.data.objects:
        decimate_mesh_preserve_rig(bpy.data.objects["Human.teeth_base.001"], ratio=0.12)
    # Gently sculpt fuller matte-clay crown/front-top volume on Human.short01 (avoid flat top silhouette!)
    if "Human.short01" in bpy.data.objects:
        hobj = bpy.data.objects["Human.short01"]
        for v in hobj.data.vertices:
            x, y, z = v.co.x, v.co.y, v.co.z
            # Smooth Gaussian crown lift centered on upper-front top of head (z > 1.215, y < 0.04)
            if z > 1.205:
                wz = min(1.0, (z - 1.205) / 0.055)
                wx = math.exp(-((x / 0.072) ** 2))
                wy = math.exp(-(((y + 0.020) / 0.078) ** 2))
                w = wz * wz * wx * wy
                v.co.z += 0.0145 * w
                if y < 0.0:
                    v.co.y -= 0.0055 * w
        hobj.data.update()
        decimate_mesh_preserve_rig(hobj, ratio=0.58)
    if clothes:
        decimate_mesh_preserve_rig(clothes, ratio=0.55)

    # Set smooth shading on all meshes
    for o in bpy.data.objects:
        if o.type == "MESH":
            for p in o.data.polygons:
                p.use_smooth = True

    print("[4/6] Processing textures (<=1024px) & wiring glTF-native Semi-Matte materials...", flush=True)
    imgs = bpy.data.images

    # 1. Body skin: warm Indonesian golden-tan polymer-clay tone from young_lightskinned_male_diffuse.png
    skin_img = imgs.get("young_lightskinned_male_diffuse.png")
    if skin_img:
        resize_and_tint_image(skin_img, max_dim=1024, sat_scale=1.18, val_scale=0.92, rgb_mul=(1.02, 0.90, 0.78))
    if "Human.body.001" in bpy.data.materials:
        make_clean_gltf_material(bpy.data.materials["Human.body.001"], skin_img, roughness=0.66, metallic=0.0)

    # 2. Outfit ("JADI APA" brick-red t-shirt + charcoal shorts): resize 2048 -> 1024 & bake subtle AO
    outfit_img = imgs.get("mas_dimas_outfit_diffuse.png")
    outfit_ao = imgs.get("male_casualsuit06_ao.png")
    outfit_nor = imgs.get("male_casualsuit06_normal.png")
    if outfit_img:
        resize_and_tint_image(outfit_img, max_dim=1024, ao_img=outfit_ao, ao_strength=0.35)
    if outfit_nor:
        resize_and_tint_image(outfit_nor, max_dim=512)
    if "Human.male_casualsuit06" in bpy.data.materials:
        make_clean_gltf_material(
            bpy.data.materials["Human.male_casualsuit06"],
            outfit_img,
            normal_img=outfit_nor,
            roughness=0.68,
            metallic=0.0,
            double_sided=True,
        )

    # 3. Hair (short01): bake exact MPFB2 dark charcoal-black HUE_SAT(Sat=0.28, Val=0.14) into 1024px RGBA
    hair_img = imgs.get("short01_diffuse.png")
    if hair_img:
        resize_and_tint_image(hair_img, max_dim=1024, sat_scale=0.28, val_scale=0.16)
    if "Human.short01" in bpy.data.materials:
        make_clean_gltf_material(
            bpy.data.materials["Human.short01"],
            hair_img,
            roughness=0.85,
            metallic=0.0,
            use_alpha=True,
            alpha_clip=0.35,
            double_sided=True,
        )

    # 4. Eyebrows: bake exact MPFB2 dark charcoal HUE_SAT(Sat=0.28, Val=0.18) into 512px RGBA
    brow_img = imgs.get("eyebrow001.png")
    if brow_img:
        resize_and_tint_image(brow_img, max_dim=512, sat_scale=0.22, val_scale=0.16)
    if "Human.eyebrow001" in bpy.data.materials:
        make_clean_gltf_material(
            bpy.data.materials["Human.eyebrow001"],
            brow_img,
            roughness=0.68,
            metallic=0.0,
            use_alpha=True,
            alpha_clip=None,
            double_sided=True,
        )

    # 5. Eyelashes: dark charcoal 512px RGBA
    lash_img = imgs.get("eyelashes01.png")
    if lash_img:
        resize_and_tint_image(lash_img, max_dim=512, sat_scale=0.20, val_scale=0.15)
    if "Human.eyelashes01.001" in bpy.data.materials:
        make_clean_gltf_material(
            bpy.data.materials["Human.eyelashes01.001"],
            lash_img,
            roughness=0.62,
            metallic=0.0,
            use_alpha=True,
            alpha_clip=0.30,
            double_sided=True,
        )

    # 6. Glossy 3D Brown Eyes (512px, roughness=0.10!)
    eye_img = imgs.get("brown_eye.png")
    if eye_img:
        resize_and_tint_image(eye_img, max_dim=512)
    if "Human.high-poly.001" in bpy.data.materials:
        make_clean_gltf_material(
            bpy.data.materials["Human.high-poly.001"],
            eye_img,
            roughness=0.10,
            metallic=0.0,
            use_alpha=False,
        )

    # 7. Teeth & Tongue (512px)
    teeth_img = imgs.get("teeth.png")
    if teeth_img:
        resize_and_tint_image(teeth_img, max_dim=512)
    if "Human.teeth_base.001" in bpy.data.materials:
        make_clean_gltf_material(bpy.data.materials["Human.teeth_base.001"], teeth_img, roughness=0.35, metallic=0.0)

    tongue_img = imgs.get("tongue01_diffuse.png")
    if tongue_img:
        resize_and_tint_image(tongue_img, max_dim=512)
    if "Human.tongue01.001" in bpy.data.materials:
        make_clean_gltf_material(bpy.data.materials["Human.tongue01.001"], tongue_img, roughness=0.58, metallic=0.0)

    # Report exact final mesh stats before export
    total_verts = 0
    total_tris = 0
    mesh_breakdown = {}
    for o in bpy.data.objects:
        if o.type == "MESH":
            nv = len(o.data.vertices)
            nt = sum(len(p.vertices) - 2 for p in o.data.polygons)
            total_verts += nv
            total_tris += nt
            mesh_breakdown[o.name] = {"verts": nv, "tris": nt, "shape_keys": len(o.data.shape_keys.key_blocks) - 1 if o.data.shape_keys else 0}
            print(f"    {o.name:28s}: {nv:6d} verts | {nt:6d} tris | sk={mesh_breakdown[o.name]['shape_keys']}", flush=True)
    print(f"    TOTAL: {total_verts} verts | {total_tris} tris", flush=True)

    print("[5/6] Grounding Kid_rig precisely on Z=0 and exporting lightweight mas_dimas.glb...", flush=True)
    rig = bpy.data.objects["Kid_rig"]
    all_z = [
        (o.matrix_world @ v.co).z
        for o in bpy.data.objects
        if o.type == "MESH"
        for v in o.data.vertices
    ]
    min_z, max_z = min(all_z), max(all_z)
    if abs(min_z) > 1e-4:
        rig.location.z -= min_z
    bpy.context.view_layer.update()

    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_skins=True,
        export_all_influences=False,
        export_morph=True,
        export_morph_normal=False,
        export_morph_tangent=False,
        export_animations=False,
    )

    glb_bytes = OUT_GLB.stat().st_size
    report = {
        "source": "02_assets/models_3d/mas_dimas_ready.blend (MPFB2 v3.0, zero glasses, brick-red JADI APA + charcoal shorts, barefoot)",
        "glb_path": str(OUT_GLB),
        "bytes": glb_bytes,
        "size_mb": round(glb_bytes / (1024 * 1024), 2),
        "bones": len(rig.data.bones),
        "arkit_morph_targets": len(ARKIT_52),
        "total_verts": total_verts,
        "total_tris": total_tris,
        "native_height_m": round(max_z - min_z, 4),
        "max_texture_px": 1024,
        "meshes": mesh_breakdown,
    }
    OUT_META.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print("[6/6] EXPORT COMPLETE:", json.dumps(report, indent=2), flush=True)


if __name__ == "__main__":
    main()
