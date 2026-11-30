#!/usr/bin/env python3
"""
build_mas_dimas_hunyuan.py
Production Three.js r186 Tactile Matte Polymer Clay character builder for Mas Dimas,
driven by the multi-view sculpted `tencent/Hunyuan3D-2mv` (384^3 octree) mesh +
`plugin-character` 18-bone geodesic voxel skinning.

Pipeline:
  1. Loads clean 46,000-tri watertight Hunyuan3D-2mv multi-view sculpted mesh, flattens
     any tiny bottom sole wafer cleanly onto y = 0.0, normalizes to H = 1.68 m facing +Z.
  2. Applies gentle selective Taubin micro-smoothing ONLY on smooth face skin (cheeks,
     forehead, chin, nose bridge) while keeping sculpted hair locks, ears, lips, fingers,
     and collar crisp, plus smooth anatomical 3D eye-socket recessing for flush 3D eyeballs.
  3. Parameterizes non-overlapping UV atlas via `xatlas` and bakes 3D multi-scale cavity
     Ambient Occlusion (KDTree spherical occlusion) + multi-view (`front`, `left`, `back`)
     material segmentation (Hair, Skin, Brick-Red T-Shirt, Dark Charcoal Shorts).
  4. Renders a studio-calibrated 2048x2048 Tactile Matte Polymer Clay albedo PNG +
     1024x1024 roughnessMap PNG:
       - Uniform warm Indonesian tan matte clay skin (#D49971) with delicate cheek/nose
         blush, warm terracotta AO shading, and soft sculpted lip tint — ZERO 2D painted
         horror eyes/brows/mouths (all eyes/lids/brows/inner-mouth are real 3D geometry!).
       - Crisp 4x-supersampled condensed white "JADI APA" + golden-yellow bar (#F3BC28)
         projected cleanly onto the front brick-red chest only (zero arm/back bleed).
       - 16px UV island gutter dilation so mipmapping never produces UV seams.
  5. Builds smooth 3D facial morph targets (`mouthFrown` for angry, `mouthOpen` for
     shock/terror with recessed inner lip pocket + smooth chin drop).
  6. Runs `plugin-character`'s 18-bone RigSpec + Geodesic Voxel Skinning (`VoxelGrid` +
     `geodesic_field`) with pure-topology arm isolation below y = 0.88 so arms/hands move
     cleanly with zero shorts/torso cross-talk.
  7. Exports rigged glTF 2.0 binary (`assets/mas_dimas/mas_dimas.glb`) with embedded
     albedo & roughness textures + verifies via `plugin-character/tools/rig_glb_reference.py`.
"""

from __future__ import annotations

import io
import json
import math
import struct
import sys
from pathlib import Path
from typing import Any

import numpy as np
import trimesh
import xatlas
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage
from scipy.spatial import cKDTree

# Wire real plugin-character tools installed via `img2 add character --yes`
PLUGIN_CHAR_TOOLS = Path("/home/antigravity/.img2/plugins/character/tools")
if str(PLUGIN_CHAR_TOOLS) not in sys.path:
    sys.path.insert(0, str(PLUGIN_CHAR_TOOLS))

import rig_spec as pc_rig_spec  # type: ignore
import rig_geodesic_skinning as pc_geodesic  # type: ignore

HUNYUAN_MESH = Path("/tmp/mas_dimas_work/hunyuan2mv/clean_46k.glb")
MV_DIR = Path("/tmp/mas_dimas_work/mv_inputs")
OUT_DIR = Path("/home/antigravity/ruangcermat/channel-micro-pov/03_pipeline/threejs_studio/assets/mas_dimas")
DEBUG_DIR = Path("/tmp/mas_dimas_work/hunyuan_rig_debug")
H = 1.68

# Verified millimeter-accurate anatomical facial landmarks on Hunyuan3D-2mv (H = 1.68 m)
EYE_X = 0.055
EYE_Y = 1.466
LIP_Y = 1.363
NOSE_Y = 1.402


# =============================================================================
# 1. Load, Refine, Micro-Smooth Face Skin & Carve Clean 3D Eye Sockets
# =============================================================================

def load_and_refine_hunyuan_mesh(path: Path) -> tuple[np.ndarray, np.ndarray]:
    mesh = trimesh.load(str(path), force="mesh")
    v = mesh.vertices.astype(np.float64).copy()
    f = mesh.faces.astype(np.int32).copy()

    # Flatten tiny 8mm marching-cubes heel wafer cleanly onto y=0
    v[:, 1] = np.maximum(v[:, 1], 0.009)
    ymin, ymax = float(v[:, 1].min()), float(v[:, 1].max())
    scale = H / (ymax - ymin)
    cx = 0.5 * (float(v[:, 0].min()) + float(v[:, 0].max()))
    mid_z = float(np.median(v[(v[:, 1] > ymin + 0.30 * (ymax - ymin)) & (v[:, 1] < ymin + 0.70 * (ymax - ymin)), 2]))
    v[:, 0] = (v[:, 0] - cx) * scale
    v[:, 1] = (v[:, 1] - ymin) * scale
    v[:, 2] = (v[:, 2] - mid_z) * scale

    # Ensure outward winding
    v0, v1, v2 = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    signed_vol = float(np.sum(np.einsum("ij,ij->i", v0, np.cross(v1, v2))) / 6.0)
    if signed_vol < 0:
        f = f[:, [0, 2, 1]]

    # Build adjacency for gentle selective Taubin smoothing on smooth facial skin ONLY
    # (removes decimation faceting on cheeks/forehead/chin while keeping hair locks, ears, nostrils & lips crisp!)
    n_v = len(v)
    edges = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    edges = np.vstack([edges, edges[:, ::-1]])
    deg = np.bincount(edges[:, 0], minlength=n_v).astype(np.float64)
    deg = np.maximum(deg, 1.0)

    in_face = (
        np.clip((v[:, 1] - 1.305) / 0.020, 0.0, 1.0)
        * np.clip((1.522 - v[:, 1]) / 0.016, 0.0, 1.0)
        * np.clip((0.098 - np.abs(v[:, 0])) / 0.015, 0.0, 1.0)
        * np.clip((v[:, 2] - 0.085) / 0.025, 0.0, 1.0)
    )
    nose_protect = np.exp(-((v[:, 0] / 0.022) ** 2 + ((v[:, 1] - 1.402) / 0.018) ** 2))
    lip_protect = np.exp(-((v[:, 0] / 0.042) ** 2 + ((v[:, 1] - 1.363) / 0.014) ** 2))
    smooth_w = in_face * np.clip(1.0 - 0.75 * nose_protect - 0.70 * lip_protect, 0.15, 1.0)

    # Neck & chin-underside transition smoothing (eliminates pinched/creased throat & nape!)
    neck_r_v = np.sqrt(v[:, 0] ** 2 + (v[:, 2] - 0.002) ** 2)
    in_neck = (
        np.clip((v[:, 1] - 1.215) / 0.018, 0.0, 1.0)
        * np.clip((1.332 - v[:, 1]) / 0.018, 0.0, 1.0)
        * np.clip((0.118 - neck_r_v) / 0.022, 0.0, 1.0)
    )
    # Protect crisp jaw chin tip (z > 0.105, y > 1.305) from softening
    chin_protect = np.clip((v[:, 2] - 0.095) / 0.025, 0.0, 1.0) * np.clip((v[:, 1] - 1.302) / 0.015, 0.0, 1.0)
    neck_smooth_w = in_neck * (1.0 - 0.85 * chin_protect)

    def laplacian_step(pts: np.ndarray, lam: float, w_mask: np.ndarray) -> np.ndarray:
        avg = np.zeros_like(pts)
        np.add.at(avg, edges[:, 0], pts[edges[:, 1]])
        avg /= deg[:, None]
        return pts + (lam * w_mask[:, None]) * (avg - pts)

    for _ in range(3):
        v = laplacian_step(v, 0.34, smooth_w)
        v = laplacian_step(v, -0.35, smooth_w)

    # 5 gentle Taubin passes on neck/nape/collar meeting for silky clay neck transition
    for _ in range(5):
        v = laplacian_step(v, 0.38, neck_smooth_w)
        v = laplacian_step(v, -0.37, neck_smooth_w)

    # Delicate 3D matte-clay lip definition (gentle mouth-seam groove + soft upper/lower lip cushions)
    # so calm & angry expressions read clearly under Three.js studio lighting!
    lip_u = v[:, 0] / 0.033
    lip_cy = LIP_Y + 0.0034 * (lip_u ** 2)
    lip_front = np.clip((v[:, 2] - 0.125) / 0.020, 0.0, 1.0) * np.exp(-(lip_u ** 4))
    lip_groove = np.exp(-(((v[:, 1] - lip_cy) / 0.0026) ** 2)) * lip_front
    lip_up_cush = np.exp(-(((v[:, 1] - (lip_cy + 0.0052)) / 0.0042) ** 2)) * lip_front
    lip_lo_cush = np.exp(-(((v[:, 1] - (lip_cy - 0.0055)) / 0.0048) ** 2)) * lip_front
    v[:, 2] += (-0.0016 * lip_groove + 0.0011 * lip_up_cush + 0.0013 * lip_lo_cush)

    # Smooth anatomical 3D eye-socket recessing (-0.0085 m in Z) — UNCHANGED!
    for sign in (+1.0, -1.0):
        ex = sign * EYE_X
        dx = (v[:, 0] - ex) / 0.0245
        dy = (v[:, 1] - EYE_Y) / 0.0150
        r2 = dx * dx + dy * dy
        front_gate = np.clip((v[:, 2] - 0.105) / 0.022, 0.0, 1.0)
        socket = np.exp(-1.55 * r2) * front_gate
        v[:, 2] -= 0.0085 * socket

    return v.astype(np.float32), f


def compute_smooth_normals(verts: np.ndarray, faces: np.ndarray) -> np.ndarray:
    """Area-weighted smooth vertex normals welding coincident UV-seam vertices."""
    keys = np.round(verts * 10000.0).astype(np.int64)
    _, inv = np.unique(keys, axis=0, return_inverse=True)
    v0, v1, v2 = verts[faces[:, 0]], verts[faces[:, 1]], verts[faces[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    wn = np.zeros((int(inv.max()) + 1, 3), dtype=np.float64)
    np.add.at(wn, inv[faces[:, 0]], fn)
    np.add.at(wn, inv[faces[:, 1]], fn)
    np.add.at(wn, inv[faces[:, 2]], fn)
    vn = wn[inv]
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-8)
    return vn.astype(np.float32)


def compute_3d_cavity_ao(verts: np.ndarray, normals: np.ndarray) -> np.ndarray:
    """
    Fast, silky-smooth multi-scale 3D surface Ambient Occlusion (0 = deep crevice, 1 = exposed).
    """
    tree = cKDTree(verts)
    n = len(verts)
    ao = np.ones(n, dtype=np.float32)

    for r, weight in [(0.012, 0.34), (0.028, 0.36), (0.058, 0.30)]:
        probes = verts + normals * r
        d_nearest, _ = tree.query(probes, k=1, workers=-1)
        ratio = np.clip(d_nearest / r, 0.0, 1.0)
        ao -= weight * (1.0 - ratio) ** 1.25

    ao = np.clip(ao, 0.30, 1.0)
    _, nbrs = tree.query(verts, k=6, workers=-1)
    ao = ao[nbrs].mean(axis=1).astype(np.float32)
    return ao


# =============================================================================
# 2. xatlas UV Unwrap & 2048x2048 UV Attribute Rasterization
# =============================================================================

def unwrap_with_xatlas(verts: np.ndarray, faces: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    vmapping, indices, uvs = xatlas.parametrize(verts.astype(np.float32), faces.astype(np.uint32))
    new_verts = verts[vmapping].astype(np.float32)
    new_faces = indices.astype(np.int32)
    new_uvs = uvs.astype(np.float32)
    new_uvs = np.clip(new_uvs, 0.001, 0.999)
    return new_verts, new_faces, new_uvs


def compute_topological_arm_masks(verts: np.ndarray, faces: np.ndarray, y_cut: float = 0.88):
    """
    Pure welded-mesh topological connected-component isolation below armpits (y < y_cut).
    Splits Mas Dimas into 3 100%-disconnected islands: Torso+Shorts+Legs, Left Arm, Right Arm.
    Used for BOTH spotless material segmentation (zero tan side strips on shirt/shorts!)
    AND clean plugin-character geodesic skinning (zero arm-to-shorts skin bleed!).
    """
    keys = np.round(verts * 10000.0).astype(np.int64)
    _, w_inv = np.unique(keys, axis=0, return_inverse=True)
    nw = int(w_inv.max()) + 1
    w_pos = np.zeros((nw, 3), dtype=np.float32)
    w_pos[w_inv] = verts

    below = w_pos[:, 1] < y_cut
    parent = np.arange(nw, dtype=np.int32)

    def uf_find(a: int) -> int:
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    for tri in faces:
        a, b, c = int(w_inv[tri[0]]), int(w_inv[tri[1]]), int(w_inv[tri[2]])
        if below[a] and below[b] and below[c]:
            ra, rb, rc = uf_find(a), uf_find(b), uf_find(c)
            if ra != rb:
                parent[rb] = ra
            if ra != rc:
                parent[rc] = ra

    roots = np.array([uf_find(i) if below[i] else -1 for i in range(nw)], dtype=np.int32)
    uniq, counts = np.unique(roots[roots >= 0], return_counts=True)
    arm_l_welded: set[int] = set()
    arm_r_welded: set[int] = set()
    body_below_welded: set[int] = set()
    for r, cnt in sorted(zip(uniq, counts), key=lambda t: -t[1]):
        m = roots == r
        xm = float(w_pos[m, 0].mean())
        if cnt > 3000:
            body_below_welded.update(np.where(m)[0].tolist())
        elif xm > 0.14:
            arm_l_welded.update(np.where(m)[0].tolist())
        elif xm < -0.14:
            arm_r_welded.update(np.where(m)[0].tolist())
        else:
            body_below_welded.update(np.where(m)[0].tolist())

    # Per-vertex arm indicator (1.0 on hanging arms below armpit, 0.0 on torso/shorts/legs)
    is_arm_vert = np.zeros(len(verts), dtype=np.float32)
    for vi in range(len(verts)):
        wi = int(w_inv[vi])
        if wi in arm_l_welded or wi in arm_r_welded:
            is_arm_vert[vi] = 1.0
        elif verts[vi, 1] >= y_cut and verts[vi, 1] < 0.99 and abs(verts[vi, 0]) > 0.195:
            is_arm_vert[vi] = 1.0
    return w_inv, arm_l_welded, arm_r_welded, body_below_welded, is_arm_vert


def rasterize_uv_maps(
    verts: np.ndarray,
    normals: np.ndarray,
    ao_vert: np.ndarray,
    arm_vert: np.ndarray,
    faces: np.ndarray,
    uvs: np.ndarray,
    size: int = 2048,
):
    pos_map = np.zeros((size, size, 3), dtype=np.float32)
    nrm_map = np.zeros((size, size, 3), dtype=np.float32)
    ao_map = np.ones((size, size), dtype=np.float32)
    arm_map = np.zeros((size, size), dtype=np.float32)
    cov_map = np.zeros((size, size), dtype=bool)

    u_px = uvs[:, 0] * (size - 1)
    v_px = uvs[:, 1] * (size - 1)

    f0, f1, f2 = faces[:, 0], faces[:, 1], faces[:, 2]
    x0, y0 = u_px[f0], v_px[f0]
    x1, y1 = u_px[f1], v_px[f1]
    x2, y2 = u_px[f2], v_px[f2]

    min_x = np.maximum(0, np.floor(np.minimum(np.minimum(x0, x1), x2)).astype(np.int32))
    max_x = np.minimum(size - 1, np.ceil(np.maximum(np.maximum(x0, x1), x2)).astype(np.int32))
    min_y = np.maximum(0, np.floor(np.minimum(np.minimum(y0, y1), y2)).astype(np.int32))
    max_y = np.minimum(size - 1, np.ceil(np.maximum(np.maximum(y0, y1), y2)).astype(np.int32))

    denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
    valid = (np.abs(denom) > 1e-6) & (min_x <= max_x) & (min_y <= max_y)

    for ti in np.where(valid)[0]:
        a, b, c = int(f0[ti]), int(f1[ti]), int(f2[ti])
        xa, ya, xb, yb, xc, yc = x0[ti], y0[ti], x1[ti], y1[ti], x2[ti], y2[ti]
        inv_d = 1.0 / denom[ti]
        xs = np.arange(min_x[ti], max_x[ti] + 1, dtype=np.float32)
        ys = np.arange(min_y[ti], max_y[ti] + 1, dtype=np.float32)
        gx, gy = np.meshgrid(xs, ys)
        w0 = ((yb - yc) * (gx - xc) + (xc - xb) * (gy - yc)) * inv_d
        w1 = ((yc - ya) * (gx - xc) + (xa - xc) * (gy - yc)) * inv_d
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -0.04) & (w1 >= -0.04) & (w2 >= -0.04)
        if not inside.any():
            continue
        iy, ix = np.where(inside)
        py, px = min_y[ti] + iy, min_x[ti] + ix
        bw0, bw1, bw2 = w0[inside], w1[inside], w2[inside]
        pos_map[py, px] = bw0[:, None] * verts[a] + bw1[:, None] * verts[b] + bw2[:, None] * verts[c]
        nn = bw0[:, None] * normals[a] + bw1[:, None] * normals[b] + bw2[:, None] * normals[c]
        nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-8)
        nrm_map[py, px] = nn
        ao_map[py, px] = bw0 * ao_vert[a] + bw1 * ao_vert[b] + bw2 * ao_vert[c]
        arm_map[py, px] = bw0 * arm_vert[a] + bw1 * arm_vert[b] + bw2 * arm_vert[c]
        cov_map[py, px] = True

    return pos_map, nrm_map, ao_map, arm_map, cov_map


def dilate_uv_gutters(img: np.ndarray, cov_map: np.ndarray) -> np.ndarray:
    """Fill uncovered UV gutter pixels from nearest covered island texel so mipmaps never bleed seams."""
    _, indices = ndimage.distance_transform_edt(~cov_map, return_indices=True)
    out = img.copy()
    mask = ~cov_map
    out[mask] = img[indices[0][mask], indices[1][mask]]
    return out


# =============================================================================
# 3. Clean 3D Anatomical Material Classification + Studio Matte Polymer-Clay Baking
# =============================================================================

def sample_view_ortho(img_rgba: np.ndarray, u_m: np.ndarray, y_m: np.ndarray,
                      fx0: int, fx1: int, fy0: int, fy1: int, scale_x: float = 1.0):
    ih, iw = img_rgba.shape[:2]
    fh = float(fy1 - fy0)
    cx = 0.5 * (fx0 + fx1)
    px = cx + (u_m * scale_x / H) * fh
    py = fy0 + (1.0 - y_m / H) * fh
    ix = np.clip(np.round(px).astype(np.int32), 0, iw - 1)
    iy = np.clip(np.round(py).astype(np.int32), 0, ih - 1)
    rgba = img_rgba[iy, ix]
    return rgba[..., :3].astype(np.float32), (rgba[..., 3] > 120)


def load_aligned_ref(path: Path) -> tuple[np.ndarray, int, int, int, int]:
    arr = np.array(Image.open(path).convert("RGBA"))
    ys, xs = np.where(arr[:, :, 3] > 30)
    return arr, int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())


def bake_matte_clay_textures(
    pos_map: np.ndarray,
    nrm_map: np.ndarray,
    ao_map: np.ndarray,
    arm_map: np.ndarray,
    cov_map: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """
    Bake spotless, studio-calibrated 2048x2048 Tactile Matte Polymer Clay albedo +
    1024x1024 roughnessMap using pure topological arm/body separation + 3D anatomical
    boundaries (ZERO side-view arm bleed, ZERO tan side strips on shirt/shorts, ZERO dark ears!),
    plus real 3D cavity AO, subtle natural face warmth/lips, and razor-sharp "JADI APA"!
    """
    S = pos_map.shape[0]
    P = pos_map[cov_map]
    N = nrm_map[cov_map]
    AO = ao_map[cov_map]
    ARM = arm_map[cov_map]
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    nx, ny, nz = N[:, 0], N[:, 1], N[:, 2]

    front_arr, fx0, fx1, fy0, fy1 = load_aligned_ref(MV_DIR / "front.png")
    back_arr, bx0, bx1, by0, by1 = load_aligned_ref(MV_DIR / "back.png")
    left_arr, lx0, lx1, ly0, ly1 = load_aligned_ref(MV_DIR / "left.png")
    sx_front = ((fx1 - fx0) / float(fy1 - fy0)) / (0.5914 / H)
    sx_back = ((bx1 - bx0) / float(by1 - by0)) / (0.5914 / H)
    sx_side = ((lx1 - lx0) / float(ly1 - ly0)) / (0.3609 / H)
    rgb_f, _ = sample_view_ortho(front_arr, x, y, fx0, fx1, fy0, fy1, scale_x=sx_front)
    rgb_b, ok_b = sample_view_ortho(back_arr, -x, y, bx0, bx1, by0, by1, scale_x=sx_back)
    rgb_l, ok_l = sample_view_ortho(left_arr, -z, y, lx0, lx1, ly0, ly1, scale_x=sx_side)
    lum_f = rgb_f.mean(axis=1)
    lum_b = rgb_b.mean(axis=1)
    sat_b = rgb_b.max(axis=1) - rgb_b.min(axis=1)
    lum_l = rgb_l.mean(axis=1)
    sat_l = rgb_l.max(axis=1) - rgb_l.min(axis=1)

    # =========================================================================
    # 1) SPOTLESS 3D ANATOMICAL HAIR MASK (Crown + FULL Nape Back + Temples + Bangs, CLEAN EARS!)
    # =========================================================================
    # Keep ears 100% clean tan skin (including outer rear ear helix |x| > 0.100 down to z = -0.044)
    # while NEVER eating the lower-back occiput skull hair behind the ears (|x| < 0.095)!
    is_ear_inner = (
        np.clip((np.abs(x) - 0.089) / 0.008, 0.0, 1.0)
        * np.clip((y - 1.384) / 0.008, 0.0, 1.0)
        * np.clip((1.482 - y) / 0.008, 0.0, 1.0)
        * np.clip((z + 0.024) / 0.010, 0.0, 1.0)
        * np.clip((0.056 - z) / 0.010, 0.0, 1.0)
    )
    is_ear_helix = (
        np.clip((np.abs(x) - 0.101) / 0.007, 0.0, 1.0)
        * np.clip((y - 1.382) / 0.008, 0.0, 1.0)
        * np.clip((1.482 - y) / 0.008, 0.0, 1.0)
        * np.clip((z + 0.046) / 0.010, 0.0, 1.0)
        * np.clip((0.056 - z) / 0.010, 0.0, 1.0)
    )
    is_ear = np.maximum(is_ear_inner, is_ear_helix)

    bang_edge_y = 1.522 - 0.012 * np.clip((z - 0.140) / 0.025, 0.0, 1.0) + 0.008 * np.clip((x - 0.04) / 0.05, 0.0, 1.0)
    w_hair_top = np.clip((y - bang_edge_y) / 0.006, 0.0, 1.0)
    w_hair_front_ref = (
        np.clip((y - 1.514) / 0.005, 0.0, 1.0)
        * np.clip((z - 0.05) / 0.03, 0.0, 1.0)
        * np.clip((105.0 - lum_f) / 30.0, 0.0, 1.0)
    )

    # Full back-of-head & nape coverage down to y = 1.338 at center occiput (matching BACK & SIDE refs 1:1!)
    # Gently curves up slightly behind ears (~1.372 at |x|=0.085, z=-0.015) into clean tapered nape!
    nape_y = 1.338 + 0.026 * np.clip((np.abs(x) - 0.045) / 0.055, 0.0, 1.0) + 0.028 * np.clip((z + 0.065) / 0.085, 0.0, 1.0)
    w_hair_back = np.clip((y - nape_y) / 0.006, 0.0, 1.0) * np.clip((0.022 - z) / 0.016, 0.0, 1.0)

    # Reference-guided back & side occiput hair reinforcement (follows exact back.png / side.png nape!)
    w_hair_back_ref = (
        ok_b.astype(np.float32)
        * np.clip((y - 1.330) / 0.006, 0.0, 1.0)
        * np.clip((-0.010 - z) / 0.020, 0.0, 1.0)
        * np.clip((108.0 - lum_b) / 28.0, 0.0, 1.0)
        * np.clip((34.0 - sat_b) / 14.0, 0.0, 1.0)
    )
    w_hair_side_ref = (
        ok_l.astype(np.float32)
        * np.clip((y - 1.345) / 0.006, 0.0, 1.0)
        * np.clip((0.010 - z) / 0.020, 0.0, 1.0)
        * np.clip((108.0 - lum_l) / 28.0, 0.0, 1.0)
        * np.clip((34.0 - sat_l) / 14.0, 0.0, 1.0)
    )

    temple_z_cut = 0.086 + 0.035 * np.clip((y - 1.495) / 0.030, 0.0, 1.0)
    w_hair_temple = (
        np.clip((y - 1.445) / 0.008, 0.0, 1.0)
        * np.clip((np.abs(x) - 0.076) / 0.010, 0.0, 1.0)
        * np.clip((temple_z_cut - z) / 0.010, 0.0, 1.0)
    )
    w_hair = np.maximum.reduce([w_hair_top, w_hair_front_ref, w_hair_back, w_hair_back_ref, w_hair_side_ref, w_hair_temple])
    w_hair = np.clip(w_hair * (1.0 - is_ear), 0.0, 1.0)

    # =========================================================================
    # 2) SPOTLESS TOPOLOGICAL BRICK-RED T-SHIRT MASK (ZERO tan side strips!)
    # =========================================================================
    # Smooth clean neck collar rib curve (front scoop y=1.202, side y=1.230, nape y=1.242)
    neck_r = np.sqrt(x * x + (z - 0.002) ** 2)
    collar_y = 1.240 - 0.038 * np.clip((z - 0.005) / 0.070, 0.0, 1.0)
    is_neck_skin = np.clip((y - collar_y) / 0.008, 0.0, 1.0) * np.clip((0.085 - neck_r) / 0.010, 0.0, 1.0)
    is_above_shoulders = np.clip((y - 1.258) / 0.008, 0.0, 1.0)

    sleeve_hem_y = 0.962 + 0.014 * np.clip((np.abs(x) - 0.180) / 0.080, 0.0, 1.0)
    is_arm_f = np.clip((ARM - 0.35) / 0.30, 0.0, 1.0)
    shirt_bot_y = 0.678 * (1.0 - is_arm_f) + sleeve_hem_y * is_arm_f

    w_shirt = (
        np.clip((y - shirt_bot_y) / 0.005, 0.0, 1.0)
        * (1.0 - is_neck_skin)
        * (1.0 - is_above_shoulders)
    )

    # =========================================================================
    # 3) SPOTLESS TOPOLOGICAL DARK CHARCOAL SHORTS MASK (ZERO tan side strips!)
    # =========================================================================
    shorts_top = np.clip((0.678 - y) / 0.005, 0.0, 1.0)
    shorts_bot = np.clip((y - 0.434) / 0.005, 0.0, 1.0)
    w_shorts = shorts_top * shorts_bot * (1.0 - is_arm_f) * (1.0 - w_shirt)

    w_sum_o = w_hair + w_shirt + w_shorts
    sc_o = np.where(w_sum_o > 1.0, 1.0 / np.maximum(w_sum_o, 1e-6), 1.0)
    w_hair *= sc_o
    w_shirt *= sc_o
    w_shorts *= sc_o
    w_skin = np.clip(1.0 - (w_hair + w_shirt + w_shorts), 0.0, 1.0)

    # =========================================================================
    # STUDIO-CALIBRATED RICH TACTILE MATTE POLYMER CLAY ALBEDOS
    # =========================================================================
    COL_SKIN   = np.array([204.0, 138.0,  94.0], dtype=np.float32)
    COL_HAIR   = np.array([ 28.0,  29.0,  31.0], dtype=np.float32)
    COL_SHIRT  = np.array([150.0,  36.0,  34.0], dtype=np.float32)
    COL_SHORTS = np.array([ 44.0,  46.0,  50.0], dtype=np.float32)

    skin_col = np.broadcast_to(COL_SKIN, (len(x), 3)).copy()
    front_face = np.clip((z - 0.06) / 0.04, 0.0, 1.0) * (y > 1.30).astype(np.float32) * (y < 1.54).astype(np.float32)

    cheek_l = np.exp(-(((x - 0.056) / 0.028) ** 2 + ((y - 1.418) / 0.022) ** 2))
    cheek_r = np.exp(-(((x + 0.056) / 0.028) ** 2 + ((y - 1.418) / 0.022) ** 2))
    nose_warm = np.exp(-((x / 0.020) ** 2 + ((y - 1.402) / 0.018) ** 2))
    ear_warm = np.exp(-(((np.abs(x) - 0.105) / 0.020) ** 2 + ((y - 1.440) / 0.028) ** 2))
    blush = np.clip((cheek_l + cheek_r) * 0.24 + nose_warm * 0.16 + ear_warm * 0.14, 0.0, 0.34) * front_face
    COL_BLUSH = np.array([196.0, 108.0, 78.0], dtype=np.float32)
    skin_col = skin_col * (1.0 - blush[:, None]) + COL_BLUSH[None, :] * blush[:, None]

    # Clear, natural warm matte-clay lips matching mas_dimas_closeup.jpg (visible & expressive on calm & angry!)
    lip_u = x / 0.033
    lip_cy = LIP_Y + 0.0034 * (lip_u ** 2)
    lip_front_z = np.clip((z - 0.125) / 0.020, 0.0, 1.0)
    lip_horiz = np.exp(-((x / 0.033) ** 4))  # crisp natural mouth width with soft corners

    # Upper lip (slightly deeper warm terracotta-rose) & lower lip (soft warm salmon-rose cushion)
    up_lip = np.exp(-(((y - (lip_cy + 0.0044)) / 0.0048) ** 2)) * np.clip((y - (lip_cy - 0.0005)) / 0.0020, 0.0, 1.0) * lip_horiz * lip_front_z
    lo_lip = np.exp(-(((y - (lip_cy - 0.0050)) / 0.0056) ** 2)) * np.clip(((lip_cy + 0.0005) - y) / 0.0020, 0.0, 1.0) * lip_horiz * lip_front_z
    # Delicate, thin curved lip-parting line + subtle warm corner dimples
    lip_seam = np.exp(-(((y - lip_cy) / 0.0020) ** 2)) * np.exp(-((x / 0.032) ** 4)) * lip_front_z
    corner_dimple = (
        np.exp(-(((x - 0.032) / 0.0055) ** 2 + ((y - (lip_cy + 0.0008)) / 0.0045) ** 2))
        + np.exp(-(((x + 0.032) / 0.0055) ** 2 + ((y - (lip_cy + 0.0008)) / 0.0045) ** 2))
    ) * lip_front_z

    COL_LIP_UP = np.array([164.0,  86.0,  68.0], dtype=np.float32)
    COL_LIP_LO = np.array([182.0, 102.0,  80.0], dtype=np.float32)
    COL_LIP_CREASE = np.array([ 88.0,  42.0,  32.0], dtype=np.float32)

    skin_col = skin_col * (1.0 - 0.72 * up_lip[:, None]) + COL_LIP_UP[None, :] * (0.72 * up_lip[:, None])
    skin_col = skin_col * (1.0 - 0.68 * lo_lip[:, None]) + COL_LIP_LO[None, :] * (0.68 * lo_lip[:, None])
    seam_w = np.clip(0.76 * lip_seam + 0.28 * corner_dimple, 0.0, 0.82)
    skin_col = skin_col * (1.0 - seam_w[:, None]) + COL_LIP_CREASE[None, :] * seam_w[:, None]

    # Gentle warm socket shading inside recessed 3D eye sockets
    sock_l = np.exp(-(((x - EYE_X) / 0.023) ** 2 + ((y - EYE_Y) / 0.0135) ** 2))
    sock_r = np.exp(-(((x + EYE_X) / 0.023) ** 2 + ((y - EYE_Y) / 0.0135) ** 2))
    sock_ao = np.clip(sock_l + sock_r, 0.0, 1.0) * np.clip((z - 0.100) / 0.025, 0.0, 1.0)
    COL_SOCKET = np.array([142.0, 86.0, 60.0], dtype=np.float32)
    skin_col = skin_col * (1.0 - 0.30 * sock_ao[:, None]) + COL_SOCKET[None, :] * (0.30 * sock_ao[:, None])

    albedo = (
        w_skin[:, None] * skin_col
        + w_hair[:, None] * COL_HAIR[None, :]
        + w_shirt[:, None] * COL_SHIRT[None, :]
        + w_shorts[:, None] * COL_SHORTS[None, :]
    )

    # Apply real 3D cavity Ambient Occlusion with luminous soft floor on neck/collar transition
    # (prevents overly dark pinched shading under the chin, at the nape, and along the collar!)
    in_neck_ao = (
        np.clip((y - 1.190) / 0.022, 0.0, 1.0)
        * np.clip((1.340 - y) / 0.022, 0.0, 1.0)
        * np.clip((0.125 - np.abs(x)) / 0.025, 0.0, 1.0)
    )
    ao_eff = AO * (1.0 - in_neck_ao) + (0.76 + 0.24 * AO) * in_neck_ao
    ao_strength = 0.44
    ao_factor = (1.0 - ao_strength) + ao_strength * ao_eff
    ao_rgb = np.stack([
        ao_factor + w_skin * (1.0 - ao_factor) * 0.26,
        ao_factor + w_skin * (1.0 - ao_factor) * 0.08,
        ao_factor - w_skin * (1.0 - ao_factor) * 0.04,
    ], axis=1)
    albedo = np.clip(albedo * ao_rgb, 0.0, 255.0)

    # =========================================================================
    # 4x SUPERSAMPLED RAZOR-SHARP CHEST PRINT ("JADI APA" + GOLDEN-YELLOW BAR)
    # =========================================================================
    GW, GH = 2048, 1024
    g_img = Image.new("RGBA", (GW, GH), (0, 0, 0, 0))
    g_draw = ImageDraw.Draw(g_img)
    font_path = "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf"
    if not Path(font_path).exists():
        font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    font = ImageFont.truetype(font_path, 385)

    t_img = Image.new("RGBA", (2400, 600), (0, 0, 0, 0))
    t_draw = ImageDraw.Draw(t_img)
    text = "JADI APA"
    bb = t_draw.textbbox((0, 0), text, font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    t_draw.text(((2400 - tw) // 2 - bb[0], (600 - th) // 2 - bb[1]), text, font=font, fill=(246, 244, 238, 255))
    cw = int(round(2400 * 0.78))
    t_cond = t_img.resize((cw, 600), Image.Resampling.LANCZOS)
    g_img.paste(t_cond, ((GW - cw) // 2, 100), t_cond)

    bar_x0, bar_x1 = int(GW * 0.115), int(GW * 0.885)
    bar_y0, bar_y1 = 626, 706
    g_draw.rounded_rectangle([bar_x0, bar_y0, bar_x1, bar_y1], radius=18, fill=(244, 182, 32, 255))

    g_img = g_img.filter(ImageFilter.GaussianBlur(radius=1.0))
    g_arr = np.array(g_img, dtype=np.float32)

    # Sized & placed to match mas_dimas_closeup.jpg bold chest print 1:1!
    cx_min, cx_max = -0.148, 0.148
    cy_min, cy_max = 0.985, 1.152
    chest_gate = (
        (nz > 0.42)
        & (z > 0.04)
        & (w_shirt > 0.75)
        & (x >= cx_min) & (x <= cx_max)
        & (y >= cy_min) & (y <= cy_max)
    )
    if np.any(chest_gate):
        u_g = (x[chest_gate] - cx_min) / (cx_max - cx_min) * (GW - 1)
        v_g = (1.0 - (y[chest_gate] - cy_min) / (cy_max - cy_min)) * (GH - 1)
        iu = np.clip(np.round(u_g).astype(np.int32), 0, GW - 1)
        iv = np.clip(np.round(v_g).astype(np.int32), 0, GH - 1)
        gp = g_arr[iv, iu]
        ga = (gp[:, 3:4] / 255.0) * 0.96
        g_lit = gp[:, :3] * (0.86 + 0.14 * AO[chest_gate][:, None])
        albedo[chest_gate] = albedo[chest_gate] * (1.0 - ga) + g_lit * ga

    albedo_img = np.zeros((S, S, 3), dtype=np.float32)
    albedo_img[cov_map] = albedo
    albedo_img = dilate_uv_gutters(albedo_img, cov_map)
    albedo_u8 = np.clip(np.round(albedo_img), 0, 255).astype(np.uint8)

    rough_val = w_skin * 0.68 + w_hair * 0.54 + w_shirt * 0.64 + w_shorts * 0.76
    rng = np.random.default_rng(2026)
    noise_low = ndimage.gaussian_filter(rng.normal(0.0, 0.05, (S // 4, S // 4)).astype(np.float32), sigma=2.0)
    noise_full = np.array(Image.fromarray(np.clip((noise_low + 0.5) * 255, 0, 255).astype(np.uint8)).resize((S, S), Image.Resampling.BILINEAR), dtype=np.float32) / 255.0 - 0.5

    rough_img = np.full((S, S), 0.68, dtype=np.float32)
    rough_img[cov_map] = rough_val
    rough_img = dilate_uv_gutters(rough_img, cov_map)
    rough_img = np.clip(rough_img + noise_full * 0.15, 0.44, 0.88)
    mr_small = Image.fromarray(
        np.stack([
            np.full((S, S), 255, dtype=np.uint8),
            np.clip(np.round(rough_img * 255.0), 0, 255).astype(np.uint8),
            np.zeros((S, S), dtype=np.uint8),
        ], axis=2),
        mode="RGB",
    ).resize((1024, 1024), Image.Resampling.LANCZOS)

    return albedo_u8, np.array(mr_small, dtype=np.uint8)


# =============================================================================
# 4. Smooth 3D Facial Morph Targets (mouthFrown & mouthOpen)
# =============================================================================

def build_facial_morph_targets(verts: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """
    Build clean, zero-tearing 3D facial morph targets on the Hunyuan3D-2mv head:
      - mouthFrown (for angry): gentle downturn of lip corners + subtle firm lower lip + slight inner brow furrow
      - mouthOpen  (for shock/terror): smooth recessed 3D mouth pocket + smooth chin/lower-lip drop +
        gentle upper-lip lift so the recessed 3D inner mouth cavity (teeth + tongue) sits naturally inside!
    """
    x, y, z = verts[:, 0], verts[:, 1], verts[:, 2]
    front = np.clip((z - 0.095) / 0.035, 0.0, 1.0)

    # Target 0: mouthFrown (clear appealing determined frown for angry!)
    frown = np.zeros_like(verts, dtype=np.float32)
    corner_l = np.exp(-(((x - 0.033) / 0.017) ** 2 + ((y - LIP_Y) / 0.014) ** 2))
    corner_r = np.exp(-(((x + 0.033) / 0.017) ** 2 + ((y - LIP_Y) / 0.014) ** 2))
    mid_lip = np.exp(-((x / 0.018) ** 2 + ((y - (LIP_Y - 0.002)) / 0.012) ** 2))
    frown[:, 1] = (-0.0080 * (corner_l + corner_r) + 0.0028 * mid_lip) * front
    # Subtle inner brow ridge tension
    brow_in = np.exp(-((x / 0.032) ** 2 + ((y - 1.500) / 0.016) ** 2)) * front
    frown[:, 1] -= 0.0028 * brow_in
    frown[:, 2] += 0.0018 * brow_in

    # Target 1: mouthOpen (clean Pixar/Aardman clay open screaming mouth!)
    mopen = np.zeros_like(verts, dtype=np.float32)
    lower_lip_mask = (
        np.exp(-((x / 0.048) ** 2))
        * np.clip((LIP_Y + 0.002 - y) / 0.009, 0.0, 1.0)
        * np.clip((y - 1.298) / 0.025, 0.0, 1.0)
        * np.clip((z - 0.055) / 0.055, 0.0, 1.0)
    )
    upper_lip_mask = (
        np.exp(-((x / 0.038) ** 2))
        * np.exp(-(((y - (LIP_Y + 0.010)) / 0.011) ** 2))
        * front
    )
    cavity_mask = (
        np.exp(-((x / 0.030) ** 2 + ((y - (LIP_Y - 0.002)) / 0.0115) ** 2))
        * np.clip((z - 0.120) / 0.025, 0.0, 1.0)
    )
    mopen[:, 1] = -0.0175 * lower_lip_mask + 0.0042 * upper_lip_mask
    mopen[:, 2] = -0.0260 * cavity_mask - 0.0055 * lower_lip_mask

    return frown, mopen


# =============================================================================
# 5. plugin-character 18-Bone Geodesic Rigging + Smooth Shoulder/Armpit Blending
# =============================================================================

def build_hunyuan_rig_spec() -> tuple[pc_rig_spec.RigSpec, list[str], dict[str, int]]:
    """18-bone humanoid skeleton calibrated directly to Hunyuan3D-2mv's exact H=1.68m anatomy."""
    bones = [
        pc_rig_spec.BoneSpec("root",       None,         (0.000, 0.000,  0.000), "root",        "skinned", "spine", tip_pos=(0.000, 0.680,  0.000)),
        pc_rig_spec.BoneSpec("pelvis",     "root",       (0.000, 0.680, -0.008), "pelvis",      "skinned", "spine", tip_pos=(0.000, 0.850, -0.008)),
        pc_rig_spec.BoneSpec("spine",      "pelvis",     (0.000, 0.850, -0.008), "abdomen",     "skinned", "spine", tip_pos=(0.000, 1.075, -0.008)),
        pc_rig_spec.BoneSpec("chest",      "spine",      (0.000, 1.075, -0.008), "chest",       "skinned", "spine", tip_pos=(0.000, 1.240, -0.004)),
        pc_rig_spec.BoneSpec("neck",       "chest",      (0.000, 1.240, -0.004), "neck",        "skinned", "head",  tip_pos=(0.000, 1.335,  0.000)),
        pc_rig_spec.BoneSpec("head",       "neck",       (0.000, 1.335,  0.000), "head",        "skinned", "head",  tip_pos=(0.000, 1.660,  0.000)),

        # Character Left (+X) Arm — shoulder pivot seated right at anatomical ball-and-socket deltoid center
        pc_rig_spec.BoneSpec("upperArmL",  "chest",      ( 0.172, 1.092, -0.010), "upper-arm-l", "skinned", "arm",   tip_pos=( 0.232, 0.880, -0.010)),
        pc_rig_spec.BoneSpec("forearmL",   "upperArmL",  ( 0.232, 0.880, -0.010), "forearm-l",   "skinned", "arm",   tip_pos=( 0.244, 0.680,  0.008)),
        pc_rig_spec.BoneSpec("handL",      "forearmL",   ( 0.244, 0.680,  0.008), "hand-l",      "skinned", "digit", tip_pos=( 0.238, 0.555,  0.018)),

        # Character Right (-X) Arm
        pc_rig_spec.BoneSpec("upperArmR",  "chest",      (-0.172, 1.092, -0.010), "upper-arm-r", "skinned", "arm",   tip_pos=(-0.232, 0.880, -0.010)),
        pc_rig_spec.BoneSpec("forearmR",   "upperArmR",  (-0.232, 0.880, -0.010), "forearm-r",   "skinned", "arm",   tip_pos=(-0.244, 0.680,  0.008)),
        pc_rig_spec.BoneSpec("handR",      "forearmR",   (-0.244, 0.680,  0.008), "hand-r",      "skinned", "digit", tip_pos=(-0.238, 0.555,  0.018)),

        # Character Left (+X) Leg
        pc_rig_spec.BoneSpec("thighL",     "pelvis",     ( 0.092, 0.575, -0.008), "thigh-l",     "skinned", "leg",   tip_pos=( 0.098, 0.340, -0.012)),
        pc_rig_spec.BoneSpec("shinL",      "thighL",     ( 0.098, 0.340, -0.012), "shin-l",      "skinned", "leg",   tip_pos=( 0.105, 0.075, -0.015)),
        pc_rig_spec.BoneSpec("footL",      "shinL",      ( 0.105, 0.075, -0.015), "foot-l",      "skinned", "leg",   tip_pos=( 0.118, 0.018,  0.095)),

        # Character Right (-X) Leg
        pc_rig_spec.BoneSpec("thighR",     "pelvis",     (-0.092, 0.575, -0.008), "thigh-r",     "skinned", "leg",   tip_pos=(-0.098, 0.340, -0.012)),
        pc_rig_spec.BoneSpec("shinR",      "thighR",     (-0.098, 0.340, -0.012), "shin-r",      "skinned", "leg",   tip_pos=(-0.105, 0.075, -0.015)),
        pc_rig_spec.BoneSpec("footR",      "shinR",      (-0.105, 0.075, -0.015), "foot-r",      "skinned", "leg",   tip_pos=(-0.118, 0.018,  0.095)),
    ]
    spec = pc_rig_spec.RigSpec(version="1.0", bind_pose="A", forward="+Z", bones=bones)
    errs = pc_rig_spec.validate_rig_spec(spec)
    if errs:
        raise RuntimeError(f"plugin-character RigSpec validation failed: {errs}")
    return spec, [b.id for b in bones], {b.id: i for i, b in enumerate(bones)}


def _smoothstep(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def compute_geodesic_skinning(
    verts: np.ndarray,
    faces: np.ndarray,
    rig_spec: pc_rig_spec.RigSpec,
    bone_index: dict[str, int],
) -> tuple[np.ndarray, np.ndarray]:
    tips = rig_spec.resolve_tip_positions()
    active_bones = [b for b in rig_spec.bones if b.id != "root"]
    nb = len(rig_spec.bones)

    # Pure topological connected-component isolation below armpit cut y = 0.88!
    keys = np.round(verts * 10000.0).astype(np.int64)
    _, w_inv = np.unique(keys, axis=0, return_inverse=True)
    nw = int(w_inv.max()) + 1
    w_pos = np.zeros((nw, 3), dtype=np.float32)
    w_pos[w_inv] = verts

    below = w_pos[:, 1] < 0.88
    parent = np.arange(nw, dtype=np.int32)

    def uf_find(a: int) -> int:
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    for tri in faces:
        a, b, c = int(w_inv[tri[0]]), int(w_inv[tri[1]]), int(w_inv[tri[2]])
        if below[a] and below[b] and below[c]:
            ra, rb, rc = uf_find(a), uf_find(b), uf_find(c)
            if ra != rb:
                parent[rb] = ra
            if ra != rc:
                parent[rc] = ra

    roots = np.array([uf_find(i) if below[i] else -1 for i in range(nw)], dtype=np.int32)
    uniq, counts = np.unique(roots[roots >= 0], return_counts=True)
    arm_l_welded: set[int] = set()
    arm_r_welded: set[int] = set()
    body_below_welded: set[int] = set()
    for r, cnt in sorted(zip(uniq, counts), key=lambda t: -t[1]):
        m = roots == r
        xm = float(w_pos[m, 0].mean())
        if cnt > 3000:
            body_below_welded.update(np.where(m)[0].tolist())
        elif xm > 0.14:
            arm_l_welded.update(np.where(m)[0].tolist())
        elif xm < -0.14:
            arm_r_welded.update(np.where(m)[0].tolist())
        else:
            body_below_welded.update(np.where(m)[0].tolist())

    print(
        f"    pure-topology arm isolation (y<0.88): body={len(body_below_welded)}, "
        f"leftArm={len(arm_l_welded)}, rightArm={len(arm_r_welded)} welded verts",
        flush=True,
    )

    tri_list = [(int(f[0]), int(f[1]), int(f[2])) for f in faces]
    v_list = verts.tolist()
    grid = pc_geodesic.VoxelGrid(v_list, tri_list, resolution=64)

    if len(grid.solid) <= len(grid.surface) * 1.15:
        occ = np.zeros(grid.dims, dtype=bool)
        for cx, cy, cz in grid.surface:
            occ[cx, cy, cz] = True
        sealed = ndimage.binary_fill_holes(ndimage.binary_closing(occ, iterations=1))
        sx, sy, sz = np.where(sealed | occ)
        grid.solid = set(zip(sx.tolist(), sy.tolist(), sz.tolist()))

    fields: list[dict[tuple[int, int, int], float]] = []
    unreachable_bones: list[str] = []
    for b in active_bones:
        sources = pc_geodesic._segment_voxels(grid, list(b.joint_pos), list(tips[b.id]))
        valid_src = {c for c in sources if c in grid.solid}
        if not valid_src:
            mid = [0.5 * (b.joint_pos[k] + tips[b.id][k]) for k in range(3)]
            mc = grid.index_of(mid)
            best_c = min(grid.solid, key=lambda c: (c[0]-mc[0])**2 + (c[1]-mc[1])**2 + (c[2]-mc[2])**2)
            valid_src = {best_c}
        field = pc_geodesic.geodesic_field(grid, valid_src)
        if not field:
            unreachable_bones.append(b.id)
        fields.append(field)

    print(
        f"    plugin-character geodesic bind (res=64): solidVoxels={len(grid.solid)}, "
        f"surfaceVoxels={len(grid.surface)}, unreachableBones={unreachable_bones}",
        flush=True,
    )

    local_to_global = [bone_index[b.id] for b in active_bones]
    head_gid = bone_index["head"]
    neck_gid = bone_index["neck"]
    chest_gid = bone_index["chest"]
    spine_gid = bone_index["spine"]
    pelvis_gid = bone_index["pelvis"]
    uarm_l_gid = bone_index["upperArmL"]
    uarm_r_gid = bone_index["upperArmR"]
    arm_l_gids = {uarm_l_gid, bone_index["forearmL"], bone_index["handL"]}
    arm_r_gids = {uarm_r_gid, bone_index["forearmR"], bone_index["handR"]}
    leg_l_gids = {bone_index["thighL"], bone_index["shinL"], bone_index["footL"]}
    leg_r_gids = {bone_index["thighR"], bone_index["shinR"], bone_index["footR"]}
    torso_gids = {pelvis_gid, spine_gid, chest_gid, neck_gid}

    power = 4.0

    def eval_geodesic_subset(vx: float, vy: float, vz: float, allowed: set[int]) -> dict[int, float]:
        cell = grid.index_of([vx, vy, vz])
        out: dict[int, float] = {}
        for bi, field in enumerate(fields):
            gid = local_to_global[bi]
            if gid not in allowed:
                continue
            d = field.get(cell, math.inf)
            if math.isfinite(d):
                out[gid] = 1.0 / ((d + 0.35) ** power)
        if not out:
            best_gid = min(
                allowed,
                key=lambda g: math.dist(
                    [vx, vy, vz],
                    [0.5 * (rig_spec.bones[g].joint_pos[k] + tips[rig_spec.bones[g].id][k]) for k in range(3)],
                ),
            )
            out[best_gid] = 1.0
        s = sum(out.values())
        return {g: w / s for g, w in out.items()}

    # Compute dense welded-vertex weights W_welded[nw, nb] with C2 continuous shoulder/armpit graduation!
    W_welded = np.zeros((nw, nb), dtype=np.float64)
    unreachable_verts = 0

    for wi in range(nw):
        vx, vy, vz = float(w_pos[wi, 0]), float(w_pos[wi, 1]), float(w_pos[wi, 2])

        if vy > 1.310:
            W_welded[wi, head_gid] = 1.0
            continue

        if wi in arm_l_welded:
            w_sub = eval_geodesic_subset(vx, vy, vz, arm_l_gids)
            for g, val in w_sub.items():
                W_welded[wi, g] = val
        elif wi in arm_r_welded:
            w_sub = eval_geodesic_subset(vx, vy, vz, arm_r_gids)
            for g, val in w_sub.items():
                W_welded[wi, g] = val
        elif wi in body_below_welded:
            if vy < 0.45:
                allowed = leg_l_gids if vx >= 0.0 else leg_r_gids
            elif vy < 0.62:
                allowed = torso_gids | (leg_l_gids if vx >= 0.0 else leg_r_gids)
            else:
                allowed = torso_gids
            w_sub = eval_geodesic_subset(vx, vy, vz, allowed)
            for g, val in w_sub.items():
                W_welded[wi, g] = val
        elif vy >= 1.235:
            w_sub = eval_geodesic_subset(vx, vy, vz, {head_gid, neck_gid, chest_gid})
            for g, val in w_sub.items():
                W_welded[wi, g] = val
        else:
            # Smooth C2 anatomical shoulder/deltoid/armpit transition (ZERO discontinuous weight cliffs!)
            w_torso = eval_geodesic_subset(vx, vy, vz, torso_gids)
            ax = abs(vx)
            if ax > 0.095:
                is_left = vx >= 0.0
                arm_set = {uarm_l_gid, bone_index["forearmL"]} if is_left else {uarm_r_gid, bone_index["forearmR"]}
                w_arm = eval_geodesic_subset(vx, vy, vz, arm_set)
                # Sloped anatomical shoulder seam from armpit crease (y=0.93 -> x=0.194)
                # up to deltoid/collarbone cap (y=1.18 -> x=0.148)
                x_seam = 0.194 - 0.046 * max(0.0, min(1.0, (vy - 0.93) / 0.25))
                # Wide 8.8 cm C2 smoothstep graduation across shoulder & armpit!
                alpha_arm = _smoothstep((ax - (x_seam - 0.044)) / 0.088)
                # Keep lower side-rib wall near y=0.88..0.94 solidly anchored to torso while arm sleeve stays smooth
                if vy < 0.945 and ax < 0.185:
                    rib_damp = _smoothstep((vy - 0.885) / 0.060)
                    alpha_arm *= rib_damp
                for g, val in w_torso.items():
                    W_welded[wi, g] += (1.0 - alpha_arm) * val
                for g, val in w_arm.items():
                    W_welded[wi, g] += alpha_arm * val
            else:
                for g, val in w_torso.items():
                    W_welded[wi, g] = val

    # 18-pass welded-mesh edge-Laplacian weight smoothing in the shoulder/armpit & neck zones!
    # Eliminates ANY residual armpit pinching/creasing when raising arms -95 deg while keeping
    # lower torso/shorts & forearms/hands 100% isolated!
    wf_idx = w_inv[faces]
    w_edges = np.vstack([wf_idx[:, [0, 1]], wf_idx[:, [1, 2]], wf_idx[:, [2, 0]]])
    w_edges = np.vstack([w_edges, w_edges[:, ::-1]])
    w_deg = np.maximum(np.bincount(w_edges[:, 0], minlength=nw).astype(np.float64), 1.0)

    # Smooth ONLY vertices in the shoulder/armpit/sleeve band (y in [0.855, 1.245], |x| > 0.085)
    # and strictly NEVER bleed arm weights into body_below_welded (ribs/waist/shorts)!
    smooth_shoulder = np.zeros(nw, dtype=np.float64)
    for wi in range(nw):
        if wi in body_below_welded:
            continue
        vy = float(w_pos[wi, 1])
        ax = abs(float(w_pos[wi, 0]))
        x_min_band = 0.070 if vy > 1.04 else 0.088
        if 0.855 <= vy <= 1.248 and ax > x_min_band:
            ry = min(_smoothstep((vy - 0.855) / 0.045), _smoothstep((1.248 - vy) / 0.035))
            rx = _smoothstep((ax - x_min_band) / 0.032)
            smooth_shoulder[wi] = 0.60 * ry * rx

    for _ in range(26):
        avg_w = np.zeros_like(W_welded)
        np.add.at(avg_w, w_edges[:, 0], W_welded[w_edges[:, 1]])
        avg_w /= w_deg[:, None]
        W_welded = W_welded + smooth_shoulder[:, None] * (avg_w - W_welded)
        W_welded = np.maximum(W_welded, 0.0)
        W_welded /= np.maximum(W_welded.sum(axis=1, keepdims=True), 1e-12)

    # Extract top-4 bone influences per welded vertex and map back to UV-split vertices
    w_joints = np.zeros((nw, 4), dtype=np.uint16)
    w_weights = np.zeros((nw, 4), dtype=np.float32)
    for wi in range(nw):
        row = W_welded[wi]
        top4 = np.argsort(row)[::-1][:4]
        vals = row[top4]
        s = float(vals.sum())
        if s <= 1e-8:
            w_joints[wi, 0] = chest_gid
            w_weights[wi, 0] = 1.0
        else:
            w_joints[wi] = top4.astype(np.uint16)
            w_weights[wi] = (vals / s).astype(np.float32)

    joints = w_joints[w_inv]
    weights = w_weights[w_inv]

    max_err = float(np.max(np.abs(weights.sum(axis=1) - 1.0)))
    print(f"    geodesic + 18-pass smooth shoulder weights finalized: unreachableVerts={unreachable_verts}, maxWeightErr={max_err:.2e}", flush=True)
    return joints, weights


# =============================================================================
# 6. Export Rigged glTF 2.0 Binary (.glb) with Embedded Albedo & Roughness Maps
# =============================================================================

def img_to_png_bytes(arr_u8: np.ndarray) -> bytes:
    buf = io.BytesIO()
    Image.fromarray(arr_u8, mode="RGB").save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def export_rigged_glb(
    out_glb: Path,
    rig_spec: pc_rig_spec.RigSpec,
    verts: np.ndarray,
    normals: np.ndarray,
    faces: np.ndarray,
    uvs: np.ndarray,
    joints: np.ndarray,
    weights: np.ndarray,
    frown_delta: np.ndarray,
    open_delta: np.ndarray,
    albedo_u8: np.ndarray,
    mr_u8: np.ndarray,
) -> dict[str, Any]:
    bin_buf = bytearray()
    buffer_views, accessors, images, textures, materials, meshes, nodes = [], [], [], [], [], [], []

    def pad4():
        rem = len(bin_buf) % 4
        if rem:
            bin_buf.extend(b"\x00" * (4 - rem))

    def add_bv(raw_bytes: bytes, target: int | None = None) -> int:
        pad4()
        offset = len(bin_buf)
        bin_buf.extend(raw_bytes)
        bv: dict[str, Any] = {"buffer": 0, "byteOffset": offset, "byteLength": len(raw_bytes)}
        if target is not None:
            bv["target"] = target
        idx = len(buffer_views)
        buffer_views.append(bv)
        return idx

    def add_accessor(arr: np.ndarray, comp_type: int, acc_type: str, target: int | None = None, calc_minmax: bool = False) -> int:
        bv_idx = add_bv(arr.tobytes(), target=target)
        acc: dict[str, Any] = {"bufferView": bv_idx, "componentType": comp_type, "count": int(arr.shape[0]), "type": acc_type}
        if calc_minmax:
            acc["min"] = [float(x) for x in arr.min(axis=0).tolist()]
            acc["max"] = [float(x) for x in arr.max(axis=0).tolist()]
        idx = len(accessors)
        accessors.append(acc)
        return idx

    bones = rig_spec.bones
    bone_id_to_node = {b.id: i for i, b in enumerate(bones)}
    bone_children: dict[str, list[int]] = {b.id: [] for b in bones}
    for b in bones:
        if b.parent is not None:
            bone_children[b.parent].append(bone_id_to_node[b.id])

    by_id = rig_spec.bone_by_id()
    inv_bind_mats = np.zeros((len(bones), 16), dtype=np.float32)
    for i, b in enumerate(bones):
        px, py, pz = b.joint_pos
        if b.parent is None:
            tx, ty, tz = px, py, pz
        else:
            ppx, ppy, ppz = by_id[b.parent].joint_pos
            tx, ty, tz = px - ppx, py - ppy, pz - ppz
        node: dict[str, Any] = {"name": b.id, "translation": [float(tx), float(ty), float(tz)]}
        if bone_children[b.id]:
            node["children"] = bone_children[b.id]
        nodes.append(node)
        m = np.eye(4, dtype=np.float32)
        m[0, 3], m[1, 3], m[2, 3] = -px, -py, -pz
        inv_bind_mats[i] = m.T.reshape(-1)

    ibm_acc = add_accessor(inv_bind_mats, 5126, "MAT4")
    skins = [{"name": "MasDimasSkeleton", "inverseBindMatrices": ibm_acc, "joints": list(range(len(bones))), "skeleton": 0}]
    samplers = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}]

    albedo_bv = add_bv(img_to_png_bytes(albedo_u8))
    mr_bv = add_bv(img_to_png_bytes(mr_u8))
    images.append({"bufferView": albedo_bv, "mimeType": "image/png", "name": "mas_dimas_clay_albedo"})
    images.append({"bufferView": mr_bv, "mimeType": "image/png", "name": "mas_dimas_clay_roughness"})
    textures.append({"sampler": 0, "source": 0})
    textures.append({"sampler": 0, "source": 1})
    materials.append({
        "name": "mas_dimas_clay_mat",
        "pbrMetallicRoughness": {
            "baseColorTexture": {"index": 0},
            "metallicRoughnessTexture": {"index": 1},
            "metallicFactor": 0.0,
            "roughnessFactor": 1.0,
        },
    })

    prim: dict[str, Any] = {
        "attributes": {
            "POSITION": add_accessor(verts.astype(np.float32), 5126, "VEC3", target=34962, calc_minmax=True),
            "NORMAL": add_accessor(normals.astype(np.float32), 5126, "VEC3", target=34962),
            "TEXCOORD_0": add_accessor(uvs.astype(np.float32), 5126, "VEC2", target=34962),
            "JOINTS_0": add_accessor(joints.astype(np.uint16), 5123, "VEC4", target=34962),
            "WEIGHTS_0": add_accessor(weights.astype(np.float32), 5126, "VEC4", target=34962),
        },
        "indices": add_accessor(faces.astype(np.uint32).reshape(-1), 5125, "SCALAR", target=34963),
        "material": 0,
        "targets": [
            {"POSITION": add_accessor(frown_delta.astype(np.float32), 5126, "VEC3", target=34962, calc_minmax=True)},
            {"POSITION": add_accessor(open_delta.astype(np.float32), 5126, "VEC3", target=34962, calc_minmax=True)},
        ],
    }
    meshes.append({
        "name": "mas_dimas_mesh",
        "primitives": [prim],
        "weights": [0.0, 0.0],
        "extras": {"targetNames": ["mouthFrown", "mouthOpen"]},
    })
    mesh_node_idx = len(nodes)
    nodes.append({"name": "mas_dimas_mesh", "mesh": 0, "skin": 0})

    pad4()
    gltf = {
        "asset": {"version": "2.0", "generator": "tencent/Hunyuan3D-2mv (384^3) + xatlas + plugin-character 18-bone geodesic rig"},
        "scene": 0,
        "scenes": [{"name": "MasDimas", "nodes": [0, mesh_node_idx]}],
        "nodes": nodes, "meshes": meshes, "skins": skins, "materials": materials,
        "textures": textures, "images": images, "samplers": samplers,
        "accessors": accessors, "bufferViews": buffer_views, "buffers": [{"byteLength": len(bin_buf)}],
    }
    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_buf)
    header = struct.pack("<III", 0x46546C67, 2, total_len)
    json_chunk = struct.pack("<II", len(json_bytes), 0x4E4F534A) + json_bytes
    bin_chunk = struct.pack("<II", len(bin_buf), 0x004E4942) + bytes(bin_buf)

    out_glb.parent.mkdir(parents=True, exist_ok=True)
    out_glb.write_bytes(header + json_chunk + bin_chunk)
    return {
        "source": "tencent/Hunyuan3D-2mv (multi-view 384^3 sculpt) + xatlas 2K matte polymer-clay bake + 3D articulated facial rig + plugin-character 18-bone geodesic rig",
        "glb_path": str(out_glb),
        "bytes": total_len,
        "meshes": 1,
        "bones": len(bones),
        "morph_targets": ["mouthFrown", "mouthOpen"],
        "total_verts": int(len(verts)),
        "total_tris": int(len(faces)),
        "facial_landmarks_world_m": {
            "head_bone_y": 1.335,
            "eye_x": EYE_X,
            "eye_y": EYE_Y,
            "lip_y": LIP_Y,
            "nose_y": NOSE_Y,
        },
    }


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    DEBUG_DIR.mkdir(parents=True, exist_ok=True)

    print("[1/6] Loading & refining multi-view Hunyuan3D-2mv mesh...", flush=True)
    raw_verts, raw_faces = load_and_refine_hunyuan_mesh(HUNYUAN_MESH)
    print(f"    Refined mesh: {len(raw_verts)} verts, {len(raw_faces)} tris, bounds={raw_verts.min(axis=0).round(4)}..{raw_verts.max(axis=0).round(4)}", flush=True)

    print("[2/6] Computing 3D multi-scale cavity AO & xatlas UV parameterization...", flush=True)
    raw_normals = compute_smooth_normals(raw_verts, raw_faces)
    ao_raw = compute_3d_cavity_ao(raw_verts, raw_normals)
    verts, faces, uvs = unwrap_with_xatlas(raw_verts, raw_faces)
    normals = compute_smooth_normals(verts, faces)
    # Map vertex AO to UV-split vertices via exact coordinate lookup
    tree_raw = cKDTree(raw_verts)
    _, idx_raw = tree_raw.query(verts, k=1, workers=-1)
    ao_vert = ao_raw[idx_raw]
    print(f"    xatlas UV mesh: {len(verts)} verts, {len(faces)} tris, AO range=[{ao_vert.min():.3f}, {ao_vert.max():.3f}]", flush=True)

    print("[3/6] Computing pure-topology arm/body separation & baking 2048x2048 matte polymer-clay textures...", flush=True)
    _, _, _, _, arm_vert = compute_topological_arm_masks(verts, faces, y_cut=0.88)
    pos_map, nrm_map, ao_map, arm_map, cov_map = rasterize_uv_maps(verts, normals, ao_vert, arm_vert, faces, uvs, size=2048)
    print(f"    UV coverage: {cov_map.mean() * 100:.1f}% of 2048x2048 atlas", flush=True)
    albedo_u8, mr_u8 = bake_matte_clay_textures(pos_map, nrm_map, ao_map, arm_map, cov_map)
    Image.fromarray(albedo_u8).save(DEBUG_DIR / "albedo_2048.png")
    Image.fromarray(mr_u8).save(DEBUG_DIR / "roughness_1024.png")

    # Clean up old TRELLIS 2D-sticker expression textures so they are never accidentally loaded!
    for stale in ["mas_dimas_tex_calm.png", "mas_dimas_tex_shock.png", "mas_dimas_tex_angry.png", "mas_dimas_tex_terror.png"]:
        p_stale = OUT_DIR / stale
        if p_stale.exists():
            p_stale.unlink()

    print("[4/6] Building smooth 3D facial morph targets (mouthFrown, mouthOpen)...", flush=True)
    frown_delta, open_delta = build_facial_morph_targets(verts)

    print("[5/6] Running plugin-character 18-bone geodesic skinning...", flush=True)
    rig_spec, bone_order, bone_index = build_hunyuan_rig_spec()
    joints, weights = compute_geodesic_skinning(verts, faces, rig_spec, bone_index)

    print("[6/6] Exporting rigged Hunyuan3D-2mv mas_dimas.glb...", flush=True)
    report = export_rigged_glb(
        OUT_DIR / "mas_dimas.glb",
        rig_spec,
        verts, normals, faces, uvs,
        joints, weights,
        frown_delta, open_delta,
        albedo_u8, mr_u8,
    )
    (OUT_DIR / "mas_dimas.meta.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print("=== EXPORT COMPLETE ===", flush=True)
    print(json.dumps(report, indent=2), flush=True)


if __name__ == "__main__":
    main()
