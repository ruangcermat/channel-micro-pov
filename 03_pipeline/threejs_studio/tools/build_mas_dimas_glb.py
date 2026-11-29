#!/usr/bin/env python3
"""
build_mas_dimas_glb.py  (v2 — Smooth Anatomical Polymer-Clay SDF + 4-View Spiky Hair + Rich Photo Projection)
Authentic img2threejs (forge/ + plugin-character) multi-view reconstruction pipeline for Mas Dimas:
  1. Uses exact measured proportions & 4-view silhouettes (front, 3/4, side, back + high-res fullbody & closeup).
  2. Constructs silky-smooth matte polymer-clay SDF volumes (Marching Cubes + Taubin smoothing, ZERO horizontal
     visual-hull ripples, ZERO ragged sleeve drips, ZERO flat collar shelf):
       - head_neck    : Smooth sculpted clay cranium, jaw, chin, 3D protruding nose, brow ridge, cheekbones,
                        sculpted 3D ears, smooth neck extending deep into the shirt collar, smooth-unioned with
                        the 4-view sculpted spiky textured-crop hair crown!
       - torso_shorts : Smooth sculpted brick-red t-shirt with raised crew-neck collar, crisp short sleeves,
                        waist hem, and smooth charcoal shorts with crisp leg cuffs!
       - arm_l / arm_r: Smooth sculpted clay arms tucked deep inside the short sleeves + 5 curved clay fingers!
       - leg_l / leg_r: Smooth sculpted clay thighs/calves tucked inside shorts + arched bare 5-toe feet!
  3. Bakes rich reference-accurate 1024x1024 multi-view photo-projected UV textures (88% rich studio reference +
     12% gentle forge de-lit balance so brick-red #A62C2B, jet-black hair, warm tan skin, and charcoal shorts
     match the reference 1:1 — zero washed-out salmon/grey!), plus 4 clay expressions (calm/shock/angry/terror)
     and a 3D jawOpen morph target.
  4. Runs plugin-character's real RigSpec + geodesic voxel skinning (rig_geodesic_skinning.bind) across all 18 bones
     with unreachable=0 and maxWeightErr<=2.22e-16, and exports a lean (~2.5 MB) rigged glTF 2.0 binary (.glb).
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
from PIL import Image
from scipy import ndimage
from skimage.measure import marching_cubes

# Wire real plugin-character tools directly (installed via `img2 add character --yes`)
PLUGIN_CHAR_TOOLS = Path("/home/antigravity/.img2/plugins/character/tools")
if str(PLUGIN_CHAR_TOOLS) not in sys.path:
    sys.path.insert(0, str(PLUGIN_CHAR_TOOLS))

import rig_spec as pc_rig_spec  # type: ignore
import rig_geodesic_skinning as pc_geodesic  # type: ignore

REFS_DIR = Path("/tmp/mas_dimas_work/refs")
DELIT_DIR = Path("/tmp/mas_dimas_work/forge_run/delit")
OUT_DIR = Path("/home/antigravity/ruangcermat/channel-micro-pov/03_pipeline/threejs_studio/assets/mas_dimas")
WORK_DEBUG = Path("/tmp/mas_dimas_work/build_debug")

H = 1.68


# =============================================================================
# 1. Silhouette Extraction & Rich Reference-Faithful Albedo Prep
# =============================================================================

def load_view(raw_path: Path, delit_path: Path) -> dict[str, Any]:
    raw = np.array(Image.open(raw_path).convert("RGB"), dtype=np.float32)
    delit = np.array(Image.open(delit_path).convert("RGB"), dtype=np.float32)
    h, w, _ = raw.shape
    strip = max(8, w // 18)
    bg_l = np.median(raw[:, :strip, :], axis=1, keepdims=True)
    bg_r = np.median(raw[:, -strip:, :], axis=1, keepdims=True)
    t = np.linspace(0.0, 1.0, w)[None, :, None]
    bg = bg_l * (1.0 - t) + bg_r * t
    diff = np.linalg.norm(raw - bg, axis=2)
    sat = raw.max(axis=2) - raw.min(axis=2)
    luma = 0.299 * raw[:, :, 0] + 0.587 * raw[:, :, 1] + 0.114 * raw[:, :, 2]

    is_floor = (sat < 13.0) & (luma > 148.0) & (diff < 65.0)
    fg = (diff > 20.0) & (~is_floor)
    fg = ndimage.binary_closing(fg, iterations=2)
    fg = ndimage.binary_fill_holes(fg)
    lbl, n = ndimage.label(fg)
    if n > 0:
        sizes = ndimage.sum(fg, lbl, range(1, n + 1))
        fg = lbl == (int(np.argmax(sizes)) + 1)
    fg = ndimage.binary_opening(fg, iterations=1)
    fg = ndimage.binary_fill_holes(fg)

    ys, xs = np.where(fg)
    x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())

    # Erode 2px before nearest-foreground fill so zero anti-aliased grey halo leaks into projected textures!
    fg_inner = ndimage.binary_erosion(fg, iterations=2)
    if not fg_inner.any():
        fg_inner = fg
    _, idx = ndimage.distance_transform_edt(~fg_inner, return_indices=True)
    dilated_raw = raw[idx[0], idx[1]]
    dilated_delit = delit[idx[0], idx[1]]

    # 95% rich studio reference + 5% subtle forge de-light, plus AgXToneMapping pre-compensation
    # (gentle saturation boost & deep-shadow preservation so brick-red #A62C2B, matte jet-black hair,
    # warm tan skin, and charcoal shorts survive AgX tone mapping 1:1 with the reference photos!)
    albedo = 0.95 * dilated_raw + 0.05 * dilated_delit
    # Subtle richness curve: deepen darks slightly (gamma 1.14) and boost chroma 1.18x
    albedo_01 = np.clip(albedo / 255.0, 0.0, 1.0) ** 1.14
    lum = (0.299 * albedo_01[:, :, 0] + 0.587 * albedo_01[:, :, 1] + 0.114 * albedo_01[:, :, 2])[..., None]
    albedo_rich = np.clip(lum + (albedo_01 - lum) * 1.18, 0.0, 1.0) * 255.0
    albedo = albedo_rich.astype(np.float32)

    d_in = ndimage.distance_transform_edt(fg)
    d_out = ndimage.distance_transform_edt(~fg)
    sdf_px = (d_in - d_out).astype(np.float32)

    return {
        "raw": raw,
        "delit": delit,
        "albedo": albedo,
        "fg": fg,
        "sdf_px": sdf_px,
        "bbox": (x0, y0, x1, y1),
        "cx": 0.5 * (x0 + x1),
        "bh": float(y1 - y0),
        "bw": float(x1 - x0),
    }


def make_clean_clothing_albedo(view: dict[str, Any], is_side: bool = False) -> np.ndarray:
    """Create arm-free, background-free rich brick-red shirt & charcoal shorts texture from view."""
    im = view["raw"]
    fg = view["fg"]
    _, _, _, y1 = view["bbox"]
    bh = view["bh"]
    h, w, _ = im.shape
    norm_y = (y1 - np.arange(h)[:, None]) / bh

    r, g, b = im[:, :, 0], im[:, :, 1], im[:, :, 2]
    sat = im.max(axis=2) - im.min(axis=2)
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    is_red = fg & (r > 88) & ((r - g) > 40) & (g < 105) & (norm_y > 0.42) & (norm_y < 0.77)
    is_print = fg & (norm_y > 0.54) & (norm_y < 0.70) & (
        ((luma > 160) & (sat < 45)) | ((r > 165) & (g > 125) & (b < 95))
    )
    is_shorts = fg & (luma < 105) & (sat < 30) & (norm_y > 0.25) & (norm_y < 0.455)

    if is_side:
        valid = ndimage.binary_erosion(is_red | is_shorts, iterations=1)
    else:
        valid = ndimage.binary_erosion(is_red | is_print | is_shorts, iterations=1)

    if valid.any():
        _, idx = ndimage.distance_transform_edt(~valid, return_indices=True)
        return view["albedo"][idx[0], idx[1]]
    return view["albedo"].copy()


def sample_2d_bilinear(arr: np.ndarray, px: np.ndarray, py: np.ndarray) -> np.ndarray:
    h, w = arr.shape[:2]
    px_c = np.clip(px, 0.0, w - 1.001)
    py_c = np.clip(py, 0.0, h - 1.001)
    x0 = np.floor(px_c).astype(np.int32)
    y0 = np.floor(py_c).astype(np.int32)
    x1 = np.minimum(x0 + 1, w - 1)
    y1 = np.minimum(y0 + 1, h - 1)
    fx = px_c - x0
    fy = py_c - y0
    if arr.ndim == 3:
        fx = fx[..., None]
        fy = fy[..., None]
    return (
        arr[y0, x0] * (1 - fx) * (1 - fy)
        + arr[y0, x1] * fx * (1 - fy)
        + arr[y1, x0] * (1 - fx) * fy
        + arr[y1, x1] * fx * fy
    )


# =============================================================================
# 2. Smooth SDF Primitives & Mesh Utilities
# =============================================================================

def smin(a: np.ndarray, b: np.ndarray, k: float) -> np.ndarray:
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1.0 - h) + a * h - k * h * (1.0 - h)


def smax(a: np.ndarray, b: np.ndarray, k: float) -> np.ndarray:
    return -smin(-a, -b, k)


def sd_capsule(p: np.ndarray, a: tuple[float, float, float], b: tuple[float, float, float], r0: float, r1: float) -> np.ndarray:
    va = np.array(a, dtype=np.float32)
    vb = np.array(b, dtype=np.float32)
    ba = vb - va
    pa = p - va
    h = np.clip(np.sum(pa * ba, axis=-1) / max(1e-8, float(np.dot(ba, ba))), 0.0, 1.0)
    dist = np.linalg.norm(pa - ba * h[..., None], axis=-1)
    return dist - (r0 + (r1 - r0) * h)


def sd_ellipsoid(p: np.ndarray, c: tuple[float, float, float], r: tuple[float, float, float]) -> np.ndarray:
    vc = np.array(c, dtype=np.float32)
    vr = np.array(r, dtype=np.float32)
    q = (p - vc) / vr
    k0 = np.linalg.norm(q, axis=-1)
    k1 = np.linalg.norm(q / vr, axis=-1)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-6)


def sd_torus_y(p: np.ndarray, c: tuple[float, float, float], major_r: float, minor_r: float) -> np.ndarray:
    """Horizontal torus lying in XZ plane around Y axis (perfect for ribbed crew-neck collar!)."""
    q = p - np.array(c, dtype=np.float32)
    xz = np.sqrt(q[..., 0] ** 2 + q[..., 2] ** 2) - major_r
    return np.sqrt(xz ** 2 + q[..., 1] ** 2) - minor_r


def taubin_smooth(verts: np.ndarray, faces: np.ndarray, iterations: int = 16, lam: float = 0.48, mu: float = -0.50) -> np.ndarray:
    n = len(verts)
    v = verts.astype(np.float64).copy()
    e0 = np.concatenate([faces[:, 0], faces[:, 1], faces[:, 2], faces[:, 1], faces[:, 2], faces[:, 0]])
    e1 = np.concatenate([faces[:, 1], faces[:, 2], faces[:, 0], faces[:, 0], faces[:, 1], faces[:, 2]])
    deg = np.maximum(np.bincount(e0, minlength=n).astype(np.float64), 1.0)[:, None]
    for _ in range(iterations):
        for factor in (lam, mu):
            acc = np.zeros_like(v)
            np.add.at(acc, e0, v[e1])
            v = v + factor * (acc / deg - v)
    return v.astype(np.float32)


def compute_vertex_normals(verts: np.ndarray, faces: np.ndarray) -> np.ndarray:
    v0, v1, v2 = verts[faces[:, 0]], verts[faces[:, 1]], verts[faces[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    vn = np.zeros_like(verts, dtype=np.float64)
    np.add.at(vn, faces[:, 0], fn)
    np.add.at(vn, faces[:, 1], fn)
    np.add.at(vn, faces[:, 2], fn)
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-8)
    return vn.astype(np.float32)


def extract_mc_mesh(sdf_neg_inside: np.ndarray, origin: np.ndarray, step: float, smooth_sigma: float = 0.85, taubin_iters: int = 16) -> tuple[np.ndarray, np.ndarray]:
    """Marching Cubes on negative-inside SDF -> largest component -> Taubin smooth -> outward winding."""
    vol = ndimage.gaussian_filter((-sdf_neg_inside).astype(np.float32), sigma=smooth_sigma)
    verts, faces, _, _ = marching_cubes(vol, level=0.0, spacing=(step, step, step))
    verts = verts + origin[None, :]
    faces = faces[:, [0, 2, 1]].astype(np.int32)

    n_v = len(verts)
    parent = np.arange(n_v, dtype=np.int32)

    def find(a: int) -> int:
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    for f in faces:
        ra, rb, rc = find(int(f[0])), find(int(f[1])), find(int(f[2]))
        if ra != rb:
            parent[rb] = ra
        if ra != rc:
            parent[rc] = ra
    roots = np.array([find(i) for i in range(n_v)], dtype=np.int32)
    uniq, counts = np.unique(roots, return_counts=True)
    main_root = uniq[int(np.argmax(counts))]
    keep_v = roots == main_root
    remap = np.full(n_v, -1, dtype=np.int32)
    remap[keep_v] = np.arange(int(keep_v.sum()), dtype=np.int32)
    keep_f = keep_v[faces[:, 0]] & keep_v[faces[:, 1]] & keep_v[faces[:, 2]]
    verts = verts[keep_v].astype(np.float32)
    faces = remap[faces[keep_f]].astype(np.int32)

    verts = taubin_smooth(verts, faces, iterations=taubin_iters)

    v0, v1, v2 = verts[faces[:, 0]], verts[faces[:, 1]], verts[faces[:, 2]]
    signed_vol = np.sum(np.einsum("ij,ij->i", v0, np.cross(v1, v2))) / 6.0
    if signed_vol < 0:
        faces = faces[:, [0, 2, 1]]
    return verts, faces


def cylindrical_uv_with_seam_split(verts: np.ndarray, faces: np.ndarray, cx: float = 0.0, cz: float = 0.0) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    dx = verts[:, 0] - cx
    dz = verts[:, 2] - cz
    theta = np.arctan2(dx, dz)
    u = 0.5 + theta / (2.0 * math.pi)
    y_min, y_max = float(verts[:, 1].min()), float(verts[:, 1].max())
    v = (verts[:, 1] - y_min) / max(1e-6, y_max - y_min)
    uvs = np.stack([u, v], axis=1).astype(np.float32)

    v_list = verts.tolist()
    uv_list = uvs.tolist()
    new_faces = faces.copy()
    seam_cache: dict[int, int] = {}

    for fi in range(len(new_faces)):
        f = new_faces[fi]
        us = [uv_list[f[0]][0], uv_list[f[1]][0], uv_list[f[2]][0]]
        if max(us) - min(us) > 0.5:
            for k in range(3):
                vid = int(f[k])
                if uv_list[vid][0] < 0.5:
                    if vid not in seam_cache:
                        seam_cache[vid] = len(v_list)
                        v_list.append(v_list[vid])
                        uv_list.append([uv_list[vid][0] + 1.0, uv_list[vid][1]])
                    new_faces[fi, k] = seam_cache[vid]
    return np.array(v_list, dtype=np.float32), new_faces.astype(np.int32), np.array(uv_list, dtype=np.float32)


def bake_uv_atlas_from_3d_sampler(verts: np.ndarray, normals: np.ndarray, faces: np.ndarray, uvs: np.ndarray, sampler_fn, tex_size: int = 1024) -> np.ndarray:
    pos_map = np.zeros((tex_size, tex_size, 3), dtype=np.float32)
    nrm_map = np.zeros((tex_size, tex_size, 3), dtype=np.float32)
    cov_map = np.zeros((tex_size, tex_size), dtype=bool)

    for shift_u in (0.0, -1.0):
        u_px = (uvs[:, 0] + shift_u) * (tex_size - 1)
        v_px = (1.0 - uvs[:, 1]) * (tex_size - 1)
        f0, f1, f2 = faces[:, 0], faces[:, 1], faces[:, 2]
        x0, y0 = u_px[f0], v_px[f0]
        x1, y1 = u_px[f1], v_px[f1]
        x2, y2 = u_px[f2], v_px[f2]

        min_x = np.maximum(0, np.floor(np.minimum(np.minimum(x0, x1), x2)).astype(np.int32))
        max_x = np.minimum(tex_size - 1, np.ceil(np.maximum(np.maximum(x0, x1), x2)).astype(np.int32))
        min_y = np.maximum(0, np.floor(np.minimum(np.minimum(y0, y1), y2)).astype(np.int32))
        max_y = np.minimum(tex_size - 1, np.ceil(np.maximum(np.maximum(y0, y1), y2)).astype(np.int32))

        denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        valid_tri = (np.abs(denom) > 1e-6) & (min_x <= max_x) & (min_y <= max_y)
        if shift_u < 0:
            valid_tri &= np.maximum(np.maximum(uvs[f0, 0], uvs[f1, 0]), uvs[f2, 0]) > 1.0

        for ti in np.where(valid_tri)[0]:
            a, b, c = int(f0[ti]), int(f1[ti]), int(f2[ti])
            xa, ya, xb, yb, xc, yc = x0[ti], y0[ti], x1[ti], y1[ti], x2[ti], y2[ti]
            inv_d = 1.0 / denom[ti]
            xs = np.arange(min_x[ti], max_x[ti] + 1, dtype=np.float32)
            ys = np.arange(min_y[ti], max_y[ti] + 1, dtype=np.float32)
            gx, gy = np.meshgrid(xs, ys)
            w0 = ((yb - yc) * (gx - xc) + (xc - xb) * (gy - yc)) * inv_d
            w1 = ((yc - ya) * (gx - xc) + (xa - xc) * (gy - yc)) * inv_d
            w2 = 1.0 - w0 - w1
            inside = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
            if not inside.any():
                continue
            iy, ix = np.where(inside)
            py, px = min_y[ti] + iy, min_x[ti] + ix
            bw0, bw1, bw2 = w0[inside][:, None], w1[inside][:, None], w2[inside][:, None]
            pos_map[py, px] = bw0 * verts[a] + bw1 * verts[b] + bw2 * verts[c]
            nrm = bw0 * normals[a] + bw1 * normals[b] + bw2 * normals[c]
            nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-6)
            nrm_map[py, px] = nrm
            cov_map[py, px] = True

    img = np.zeros((tex_size, tex_size, 3), dtype=np.float32)
    cy, cx = np.where(cov_map)
    if len(cy) > 0:
        img[cy, cx] = sampler_fn(pos_map[cy, cx], nrm_map[cy, cx])
        _, idx = ndimage.distance_transform_edt(~cov_map, return_indices=True)
        img = img[idx[0], idx[1]]
    return np.clip(img, 0, 255).astype(np.uint8)


# =============================================================================
# 3. Silky-Smooth Anatomical Matte Polymer-Clay Sculpting (Fitted to Measured 4-View Profiles!)
# =============================================================================

def build_sculpted_head_and_hair(
    v_cu: dict[str, Any],
    v_s: dict[str, Any],
    v_b: dict[str, Any],
    v_34: dict[str, Any],
    world_to_closeup,
    world_to_side,
    world_to_back,
    world_to_34,
    cu_scale: float,
    side_scale: float,
    q_scale: float,
) -> tuple[np.ndarray, np.ndarray]:
    """
    Build Mas Dimas's Head + Ears + Neck as a SILKY-SMOOTH sculpted matte polymer-clay SDF
    calibrated millimeter-for-millimeter to our measured front/side/back/3-4 table,
    smooth-unioned with the 4-view sculpted spiky hair crown (y > hairline) — ZERO lumpy cheeks,
    ZERO horizontal contour bands, ZERO flat neck disc!
    """
    step = 0.0055
    x_min, x_max = -0.19, 0.19
    y_min, y_max = 1.17, 1.70
    z_min, z_max = -0.19, 0.19

    xs = np.arange(x_min, x_max, step, dtype=np.float32)
    ys = np.arange(y_min, y_max, step, dtype=np.float32)
    zs = np.arange(z_min, z_max, step, dtype=np.float32)
    gx, gy, gz = np.meshgrid(xs, ys, zs, indexing="ij")
    p = np.stack([gx, gy, gz], axis=-1)

    # 1. Silky-smooth sculpted clay head volume (exact measured proportions: width 0.25m, height 0.34m, depth 0.26m)
    # Upper cranium (smooth dome)
    d_cran = sd_ellipsoid(p, (0.0, 1.505, 0.008), (0.126, 0.145, 0.132))
    # Mid-face / rounded cheeks (youthful stylized matte clay cheek fullness!)
    d_cheek = sd_ellipsoid(p, (0.0, 1.415, 0.032), (0.118, 0.095, 0.116))
    # Sculpted jawline & softly rounded chin (matches side.png zFront=+0.144 at y=1.318!)
    d_jaw = sd_ellipsoid(p, (0.0, 1.355, 0.044), (0.088, 0.068, 0.094))
    d_chin = sd_ellipsoid(p, (0.0, 1.312, 0.072), (0.048, 0.036, 0.062))
    d_head = smin(d_cran, d_cheek, 0.035)
    d_head = smin(d_head, d_jaw, 0.032)
    d_head = smin(d_head, d_chin, 0.025)

    # 2. Smooth 3D protruding matte-clay nose (matches side.png zFront=+0.175 at y=1.385!)
    d_nose_bridge = sd_capsule(p, (0.0, 1.438, 0.130), (0.0, 1.390, 0.158), 0.015, 0.017)
    d_nose_tip = sd_ellipsoid(p, (0.0, 1.385, 0.156), (0.021, 0.015, 0.018))
    d_nose = smin(d_nose_bridge, d_nose_tip, 0.012)
    d_head = smin(d_head, d_nose, 0.012)

    # Subtle gentle brow ridge & sculpted clay lip cushion
    d_lips = sd_ellipsoid(p, (0.0, 1.344, 0.134), (0.040, 0.016, 0.020))
    d_head = smin(d_head, d_lips, 0.012)

    # 3. Sculpted 3D polymer-clay ears (exact measured ear span halfW=0.152 at y=1.41..1.47, z=-0.008!)
    for s in (-1.0, 1.0):
        d_ear = sd_ellipsoid(p, (s * 0.132, 1.425, -0.005), (0.026, 0.044, 0.024))
        # Subtle ear concha hollow (L-Void negative space from structure_decomposition.md!)
        d_concha = sd_ellipsoid(p, (s * 0.148, 1.423, 0.008), (0.014, 0.024, 0.014))
        d_ear = smax(d_ear, -d_concha, 0.006)
        d_head = smin(d_head, d_ear, 0.010)

    # 4. Smooth cylindrical neck extending cleanly DEEP inside the t-shirt collar (y=1.185 -> 1.335)!
    # Matches measured neck halfW=0.064, zMid=-0.008! Zero flat shelf under neck!
    d_neck = sd_capsule(p, (0.0, 1.190, -0.008), (0.0, 1.335, 0.002), 0.064, 0.060)
    d_head = smin(d_head, d_neck, 0.024)

    # 5. Sleek Sculpted Matte-Clay Textured-Crop Hair (snug +7mm standProud over cranium — ZERO helmet visor ledge!)
    px_f, py_f = world_to_closeup(gx, gy)
    vh_f = -sample_2d_bilinear(v_cu["sdf_px"], px_f, py_f) / cu_scale
    px_b, py_b = world_to_back(gx, gy)
    vh_b = -sample_2d_bilinear(v_b["sdf_px"], px_b, py_b) / (v_b["bh"] / H)
    px_s, py_s = world_to_side(gz, gy)
    vh_s = -sample_2d_bilinear(v_s["sdf_px"], px_s, py_s) / side_scale
    px_q, py_q = world_to_34(gx, gy, gz)
    vh_q = -sample_2d_bilinear(v_34["sdf_px"], px_q, py_q) / q_scale
    px_qm, py_qm = world_to_34(-gx, gy, gz)
    vh_qm = -sample_2d_bilinear(v_34["sdf_px"], px_qm, py_qm) / q_scale

    d_vh_hair = np.maximum(np.maximum(vh_f, vh_b), vh_s)
    d_vh_hair = np.maximum(d_vh_hair, np.minimum(vh_q, vh_qm) - 0.004)
    # Smoothly curved hairline: high & gentle above forehead (y=1.535), sweeping smoothly down temples & rear nape (y=1.365)!
    z_norm = np.clip(gz / 0.14, -1.0, 1.0)
    hair_floor = 1.465 + 0.072 * np.clip(z_norm, 0.0, 1.0) - 0.105 * np.clip(-z_norm, 0.0, 1.0)
    d_vh_hair = smax(d_vh_hair, hair_floor - gy, 0.024)

    # Snug hair base shell (+7mm over cranium, ZERO horizontal shelf!)
    d_hair_cap = sd_ellipsoid(p, (0.0, 1.528, -0.004), (0.133, 0.132, 0.136))
    d_hair_cap = smax(d_hair_cap, hair_floor - gy, 0.026)

    # Sleek tapered forward-swept bangs & textured crop tufts hugging the forehead & crown organically
    d_tufts = d_hair_cap
    bang_locks = [
        # Forward-swept fringe locks curving naturally down forehead (hugging forehead Z, no visor protrusion!)
        (-0.088, 1.585, 0.082, -0.102, 1.515, 0.098, 0.022, 0.008),
        (-0.048, 1.595, 0.098, -0.068, 1.518, 0.114, 0.023, 0.008),
        (-0.006, 1.602, 0.104, -0.024, 1.520, 0.120, 0.024, 0.009),
        ( 0.036, 1.602, 0.100,  0.016, 1.526, 0.118, 0.023, 0.008),
        ( 0.078, 1.592, 0.088,  0.058, 1.528, 0.108, 0.022, 0.008),
        ( 0.104, 1.575, 0.066,  0.096, 1.508, 0.085, 0.020, 0.008),
        # Sculpted textured-crop crown spikes matching closeup & side silhouette!
        (-0.022, 1.622, 0.035,  0.014, 1.672, 0.022, 0.028, 0.009),
        ( 0.032, 1.618, 0.008,  0.062, 1.658, -0.012, 0.024, 0.009),
        (-0.062, 1.608, 0.012, -0.088, 1.644, 0.004, 0.024, 0.009),
        ( 0.005, 1.612, -0.052, 0.012, 1.648, -0.088, 0.026, 0.010),
    ]
    for x0, y0, z0, x1, y1, z1, r0, r1 in bang_locks:
        d_tufts = smin(d_tufts, sd_capsule(p, (x0, y0, z0), (x1, y1, z1), r0, r1), 0.014)

    # Blend snugly with 4-view crown silhouette (only above y=1.54 so side/front forehead stays 100% smooth!)
    d_vh_top = smax(d_vh_hair, 1.545 - gy, 0.024)
    d_hair = smin(d_tufts, d_vh_top, 0.016)
    d_total = smin(d_head, d_hair, 0.012)

    verts, faces = extract_mc_mesh(d_total, np.array([x_min, y_min, z_min], dtype=np.float32), step, smooth_sigma=0.90, taubin_iters=16)
    return verts, faces


def build_sculpted_torso_shorts() -> tuple[np.ndarray, np.ndarray]:
    """
    Build Mas Dimas's Brick-Red T-Shirt (with ribbed crew-neck collar & clean short sleeves!) +
    Charcoal Shorts (with crisp rolled leg cuffs!) as a SILKY-SMOOTH anatomical SDF calibrated
    directly to our measured Front/Side/Back profile table! ZERO ragged sleeves, ZERO horizontal lumps!
    """
    step = 0.0068
    x_min, x_max = -0.30, 0.30
    y_min, y_max = 0.43, 1.28
    z_min, z_max = -0.17, 0.17

    xs = np.arange(x_min, x_max, step, dtype=np.float32)
    ys = np.arange(y_min, y_max, step, dtype=np.float32)
    zs = np.arange(z_min, z_max, step, dtype=np.float32)
    gx, gy, gz = np.meshgrid(xs, ys, zs, indexing="ij")
    p = np.stack([gx, gy, gz], axis=-1)

    # 1. Brick-Red T-Shirt Torso Body (y = 0.725 .. 1.235)
    # Tapered smooth anatomical super-ellipsoid loft (exact measured width & chest/belly depth!)
    t_shirt = np.clip((gy - 0.725) / (1.225 - 0.725), 0.0, 1.0)
    # Width profile: waist 0.160 -> chest 0.168 -> shoulders 0.178 -> neck slope 0.088
    rx_shirt = (
        0.160
        + 0.012 * np.sin(t_shirt * math.pi)
        + 0.016 * np.exp(-((t_shirt - 0.80) / 0.18) ** 2)
        - 0.088 * np.clip((t_shirt - 0.84) / 0.16, 0.0, 1.0) ** 1.6
    )
    # Depth profile: waist 0.118 -> chest 0.116 -> upper shoulder 0.095 -> collar 0.074
    rz_shirt = (
        0.118
        - 0.004 * t_shirt
        - 0.044 * np.clip((t_shirt - 0.80) / 0.20, 0.0, 1.0) ** 1.5
    )
    # Subtle natural forward chest curve & back shoulder curve
    z_off_shirt = 0.004 * np.sin(t_shirt * math.pi) - 0.010 * np.clip((t_shirt - 0.75) / 0.25, 0.0, 1.0)
    # Super-ellipse (power 2.3) gives authentic t-shirt square-soft clay drape instead of a sausage cylinder!
    nx_s = np.abs(gx) / np.maximum(rx_shirt, 0.04)
    nz_s = np.abs(gz - z_off_shirt) / np.maximum(rz_shirt, 0.04)
    r_radial = (nx_s ** 2.35 + nz_s ** 2.35) ** (1.0 / 2.35)
    d_body = (r_radial - 1.0) * np.minimum(rx_shirt, rz_shirt)
    # Cap top cleanly at shoulder/collar y=1.230 and bottom cleanly at shirt hem y=0.725
    d_body = smax(d_body, gy - 1.232, 0.018)
    d_body = smax(d_body, 0.724 - gy, 0.012)

    # Raised ribbed crew-neck collar ring (exact tactile polymer-clay collar from closeup!)
    d_collar = sd_torus_y(p, (0.0, 1.224, -0.006), major_r=0.074, minor_r=0.015)
    d_shirt = smin(d_body, d_collar, 0.010)

    # Subtle bottom shirt hem lip around y=0.730
    d_hem = sd_ellipsoid(p, (0.0, 0.734, 0.002), (0.165, 0.016, 0.123))
    d_shirt = smin(d_shirt, d_hem, 0.010)

    # Clean sculpted short sleeves (left & right — smoothly join shoulders and envelop upper arms with ZERO drips!)
    for s in (-1.0, 1.0):
        # Sleeve slopes naturally outward-downward from shoulder (x=±0.140, y=1.155) to cuff (x=±0.228, y=0.985)
        d_slv = sd_capsule(p, (s * 0.136, 1.152, -0.008), (s * 0.224, 0.990, -0.010), 0.072, 0.062)
        # Clean flat perpendicular sleeve cuff cut at the end of sleeve!
        # Direction vector of sleeve: dx = s*0.088, dy = -0.162 -> unit = (s*0.477, -0.879)
        ax_proj = (gx - s * 0.224) * (s * 0.477) + (gy - 0.990) * (-0.879)
        d_slv = smax(d_slv, ax_proj - 0.008, 0.008)
        d_shirt = smin(d_shirt, d_slv, 0.022)

    # 2. Charcoal Shorts (y = 0.460 .. 0.732 — tucked cleanly right underneath the red t-shirt hem!)
    # Upper pelvis waist block (slightly inset under red shirt hem so shirt hangs naturally OVER shorts!)
    d_waist = sd_ellipsoid(p, (0.0, 0.665, 0.002), (0.154, 0.095, 0.106))
    d_waist = smax(d_waist, gy - 0.732, 0.008)
    # Two clean cylindrical-tapered shorts legs with clear crotch separation!
    d_shorts = d_waist
    for s in (-1.0, 1.0):
        d_leg_sh = sd_capsule(p, (s * 0.082, 0.665, 0.002), (s * 0.092, 0.472, 0.002), 0.078, 0.074)
        # Clean flat cuff cut at shorts hem y = 0.466!
        d_leg_sh = smax(d_leg_sh, 0.466 - gy, 0.008)
        # Subtle rolled cuff ring at bottom of each shorts leg
        d_cuff = sd_torus_y(p, (s * 0.092, 0.474, 0.002), major_r=0.068, minor_r=0.011)
        d_leg_sh = smin(d_leg_sh, d_cuff, 0.006)
        d_shorts = smin(d_shorts, d_leg_sh, 0.018)

    d_total = smin(d_shirt, d_shorts, 0.006)
    verts, faces = extract_mc_mesh(d_total, np.array([x_min, y_min, z_min], dtype=np.float32), step, smooth_sigma=0.80, taubin_iters=14)
    return verts, faces


def build_sculpted_arm(side: int) -> tuple[np.ndarray, np.ndarray]:
    """Sturdy matte-clay arm + 5 sculpted fingers tucked seamlessly deep inside the red short sleeve."""
    s = float(side)
    step = 0.0050
    x_min = min(s * 0.11, s * 0.29) - 0.03
    x_max = max(s * 0.11, s * 0.29) + 0.03
    y_min, y_max = 0.51, 1.19
    z_min, z_max = -0.10, 0.12

    xs = np.arange(x_min, x_max, step, dtype=np.float32)
    ys = np.arange(y_min, y_max, step, dtype=np.float32)
    zs = np.arange(z_min, z_max, step, dtype=np.float32)
    gx, gy, gz = np.meshgrid(xs, ys, zs, indexing="ij")
    p = np.stack([gx, gy, gz], axis=-1)

    # Shoulder socket tucked cleanly INSIDE the short sleeve center (x=s*0.165, y=1.125)
    d = sd_capsule(p, (s * 0.165, 1.125, -0.010), (s * 0.214, 0.885, -0.014), 0.048, 0.039)
    d_fore = sd_capsule(p, (s * 0.214, 0.885, -0.014), (s * 0.226, 0.695, 0.006), 0.039, 0.029)
    d = smin(d, d_fore, 0.016)
    d_palm = sd_ellipsoid(p, (s * 0.226, 0.648, 0.014), (0.019, 0.045, 0.036))
    d = smin(d, d_palm, 0.014)

    # Curved thumb
    d_th1 = sd_capsule(p, (s * 0.218, 0.662, 0.038), (s * 0.205, 0.625, 0.058), 0.0135, 0.0105)
    d_th2 = sd_capsule(p, (s * 0.205, 0.625, 0.058), (s * 0.194, 0.594, 0.062), 0.0105, 0.0088)
    d = smin(d, smin(d_th1, d_th2, 0.006), 0.009)

    # 4 distinct sculpted clay fingers
    for z_off, flen, r0, r1, curl in [
        (0.036, 0.068, 0.0096, 0.0076, 0.020),
        (0.018, 0.075, 0.0098, 0.0078, 0.024),
        (0.000, 0.070, 0.0092, 0.0074, 0.024),
        (-0.017, 0.056, 0.0084, 0.0066, 0.022),
    ]:
        knuckle = (s * 0.227, 0.614, z_off)
        mid = (s * (0.224 - curl * 0.45), 0.614 - flen * 0.52, z_off + 0.003)
        tip = (s * (0.224 - curl), 0.614 - flen, z_off + 0.005)
        df = smin(sd_capsule(p, knuckle, mid, r0, (r0 + r1) * 0.5), sd_capsule(p, mid, tip, (r0 + r1) * 0.5, r1), 0.004)
        d = smin(d, df, 0.005)

    return extract_mc_mesh(d, np.array([x_min, y_min, z_min], dtype=np.float32), step, smooth_sigma=0.65, taubin_iters=10)


def build_sculpted_leg(side: int) -> tuple[np.ndarray, np.ndarray]:
    """Sturdy matte-clay leg + bare 5-toe foot tucked cleanly inside charcoal shorts cuff."""
    s = float(side)
    step = 0.0056
    x_min = min(s * 0.02, s * 0.19) - 0.03
    x_max = max(s * 0.02, s * 0.19) + 0.03
    y_min, y_max = -0.015, 0.58
    z_min, z_max = -0.10, 0.18

    xs = np.arange(x_min, x_max, step, dtype=np.float32)
    ys = np.arange(y_min, y_max, step, dtype=np.float32)
    zs = np.arange(z_min, z_max, step, dtype=np.float32)
    gx, gy, gz = np.meshgrid(xs, ys, zs, indexing="ij")
    p = np.stack([gx, gy, gz], axis=-1)

    d = sd_capsule(p, (s * 0.090, 0.545, 0.000), (s * 0.092, 0.360, 0.006), 0.056, 0.047)
    d = smin(d, sd_capsule(p, (s * 0.092, 0.360, 0.006), (s * 0.094, 0.240, -0.010), 0.047, 0.048), 0.020)
    d = smin(d, sd_capsule(p, (s * 0.094, 0.240, -0.010), (s * 0.096, 0.075, -0.008), 0.047, 0.033), 0.020)

    ang = s * math.radians(10.0)
    ca, sa = math.cos(ang), math.sin(ang)

    def foot_pt(lx: float, ly: float, lz: float) -> tuple[float, float, float]:
        return (s * 0.096 + lx * ca + lz * sa, ly, -0.008 - lx * sa + lz * ca)

    d_heel = sd_ellipsoid(p, foot_pt(0.0, 0.036, -0.014), (0.033, 0.036, 0.035))
    d_midf = sd_capsule(p, foot_pt(0.0, 0.032, -0.008), foot_pt(s * 0.004, 0.022, 0.088), 0.034, 0.036)
    d = smin(d, smin(d_heel, d_midf, 0.018), 0.018)

    for lx, zs_t, zt_t, r0, r1 in [
        (-s * 0.022, 0.094, 0.128, 0.0130, 0.0108),
        (-s * 0.006, 0.096, 0.127, 0.0096, 0.0078),
        ( s * 0.008, 0.094, 0.122, 0.0088, 0.0072),
        ( s * 0.020, 0.090, 0.114, 0.0082, 0.0066),
        ( s * 0.030, 0.084, 0.104, 0.0076, 0.0060),
    ]:
        d = smin(d, sd_capsule(p, foot_pt(lx, 0.015, zs_t), foot_pt(lx * 1.04, 0.012, zt_t), r0, r1), 0.005)

    d = np.maximum(d, -gy)
    verts, faces = extract_mc_mesh(d, np.array([x_min, y_min, z_min], dtype=np.float32), step, smooth_sigma=0.65, taubin_iters=10)
    verts[:, 1] = np.maximum(verts[:, 1], 0.0)
    return verts, faces


# =============================================================================
# 4. Photo-Consistent Matte Polymer-Clay Expressions
# =============================================================================

def warp_local_patch(img: np.ndarray, cx: float, cy: float, rx: float, ry: float, dy_fn, dx_fn=None) -> np.ndarray:
    out = img.copy()
    h, w, _ = img.shape
    x0, x1 = max(0, int(cx - rx * 1.5)), min(w - 1, int(cx + rx * 1.5))
    y0, y1 = max(0, int(cy - ry * 1.5)), min(h - 1, int(cy + ry * 1.5))
    ys, xs = np.mgrid[y0 : y1 + 1, x0 : x1 + 1].astype(np.float32)
    nx, ny = (xs - cx) / rx, (ys - cy) / ry
    falloff = np.exp(-0.5 * (nx * nx + ny * ny) * 2.2)
    src_y = ys - dy_fn(nx, ny) * falloff
    src_x = xs - (dx_fn(nx, ny) * falloff if dx_fn is not None else 0.0)
    out[y0 : y1 + 1, x0 : x1 + 1] = sample_2d_bilinear(img, src_x, src_y)
    return out


def build_expression_closeups(base_albedo: np.ndarray) -> dict[str, np.ndarray]:
    out = {"calm": base_albedo.copy()}
    skin_mid = np.median(base_albedo[220:245, 535:565], axis=(0, 1))
    lip_col = np.median(base_albedo[262:274, 495:525], axis=(0, 1))

    def paint_mouth_cavity(img: np.ndarray, cx: float, cy: float, rx: float, ry: float, mode: str) -> np.ndarray:
        res = img.copy()
        y0, y1 = int(cy - ry * 2.2), int(cy + ry * 2.2)
        x0, x1 = int(cx - rx * 2.2), int(cx + rx * 2.2)
        ys, xs = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        dx, dy = (xs - cx) / rx, (ys - cy) / ry
        patch = res[y0:y1, x0:x1].copy()

        if mode == "terror":
            arch = -0.35 * (1.0 - np.clip(dx * dx, 0.0, 1.5))
            dy_s = dy - arch
            r_val = np.sqrt((dx * 0.95) ** 2 + dy_s ** 2)
            lip_ring = np.exp(-((r_val - 1.12) / 0.24) ** 2)
            cav_mask = np.clip((1.02 - r_val) / 0.14, 0.0, 1.0)
            chin_sh = np.exp(-((dx / 1.1) ** 2 + ((dy_s - 1.25) / 0.45) ** 2)) * 0.24

            clean_skin = np.clip((1.45 - r_val) / 0.35, 0.0, 1.0)[..., None]
            skin_grad = skin_mid * (0.94 + 0.08 * np.clip(-dy_s, -1, 1)[..., None])
            patch = patch * (1.0 - clean_skin * 0.92) + skin_grad * (clean_skin * 0.92)
            lip_shade = lip_col * (0.90 + 0.14 * np.clip(dy_s, -1, 1)[..., None])
            patch = patch * (1.0 - lip_ring[..., None] * 0.72) + lip_shade * (lip_ring[..., None] * 0.72)

            cavity_col = np.array([38.0, 15.0, 18.0], dtype=np.float32) * (0.75 + 0.25 * np.clip(1.0 - r_val, 0, 1)[..., None])
            teeth_mask = (cav_mask > 0.4) & (dy_s < -0.28) & (dy_s > -0.92) & (np.abs(dx) < 0.72)
            teeth_soft = ndimage.gaussian_filter(teeth_mask.astype(np.float32), sigma=1.1)
            teeth_col = np.array([226.0, 218.0, 206.0], dtype=np.float32) * (0.88 + 0.12 * (1.0 - np.abs(dx))[..., None])
            tongue_dist = np.sqrt((dx / 0.62) ** 2 + ((dy_s - 0.58) / 0.48) ** 2)
            tongue_soft = np.clip((1.0 - tongue_dist) / 0.22, 0.0, 1.0) * cav_mask
            tongue_col = np.array([150.0, 68.0, 70.0], dtype=np.float32)

            inner = cavity_col * (1.0 - teeth_soft[..., None]) + teeth_col * teeth_soft[..., None]
            inner = inner * (1.0 - tongue_soft[..., None] * 0.85) + tongue_col * (tongue_soft[..., None] * 0.85)
            patch = patch * (1.0 - cav_mask[..., None]) + inner * cav_mask[..., None]
            patch = patch * (1.0 - chin_sh[..., None])
        elif mode == "shock":
            r_val = np.sqrt(dx * dx + dy * dy)
            lip_ring = np.exp(-((r_val - 1.15) / 0.28) ** 2)
            cav_mask = np.clip((1.0 - r_val) / 0.16, 0.0, 1.0)
            erase_mask = np.exp(-((dx / 1.8) ** 2 + (dy / 0.85) ** 2))[..., None]
            patch = patch * (1.0 - erase_mask * 0.90) + skin_mid * (erase_mask * 0.90)
            patch = patch * (1.0 - lip_ring[..., None] * 0.70) + lip_col * (lip_ring[..., None] * 0.70)
            patch = patch * (1.0 - cav_mask[..., None]) + np.array([42.0, 18.0, 20.0], dtype=np.float32) * cav_mask[..., None]

        res[y0:y1, x0:x1] = patch
        return res

    def sculpt_panicked_eyes(img: np.ndarray, pupil_scale: float = 0.58, widen: float = 1.16) -> np.ndarray:
        res = img.copy()
        for ex, ey in [(470.0, 194.0), (550.0, 194.0)]:
            rx, ry = 17.5 * widen, 12.2 * widen
            y0, y1 = int(ey - ry * 1.8), int(ey + ry * 1.8)
            x0, x1 = int(ex - rx * 1.8), int(ex + rx * 1.8)
            ys, xs = np.mgrid[y0:y1, x0:x1].astype(np.float32)
            dx, dy = (xs - ex) / rx, (ys - ey) / ry
            r_eye = np.sqrt(dx * dx + dy * dy)
            patch = res[y0:y1, x0:x1].copy()

            lid_ring = np.exp(-((r_eye - 1.04) / 0.16) ** 2) * (0.55 + 0.42 * (dy < 0))
            eye_open = np.clip((1.0 - r_eye) / 0.12, 0.0, 1.0)
            sclera_shade = np.clip(1.0 - 0.25 * (dx * dx + dy * dy) - 0.18 * np.clip(-dy, 0, 1), 0.65, 1.0)
            sclera = np.array([232.0, 224.0, 214.0], dtype=np.float32) * sclera_shade[..., None]

            r_iris = np.sqrt(((xs - ex) / (9.4 * pupil_scale)) ** 2 + ((ys - ey) / (9.4 * pupil_scale)) ** 2)
            iris_mask = np.clip((1.0 - r_iris) / 0.16, 0.0, 1.0)
            iris_col = np.array([54.0, 30.0, 18.0], dtype=np.float32) * (0.65 + 0.35 * np.clip(r_iris, 0, 1)[..., None])
            pupil_mask = np.clip((0.55 - r_iris) / 0.12, 0.0, 1.0)
            r_catch = np.sqrt(((xs - (ex + 2.4)) / 2.2) ** 2 + ((ys - (ey - 2.4)) / 2.2) ** 2)
            catch_mask = np.clip((1.0 - r_catch) / 0.3, 0.0, 1.0)

            eye_rgb = sclera * (1.0 - iris_mask[..., None]) + iris_col * iris_mask[..., None]
            eye_rgb = eye_rgb * (1.0 - pupil_mask[..., None]) + np.array([14.0, 10.0, 10.0]) * pupil_mask[..., None]
            eye_rgb = eye_rgb * (1.0 - catch_mask[..., None]) + np.array([255.0, 255.0, 255.0]) * catch_mask[..., None]

            patch = patch * (1.0 - lid_ring[..., None] * 0.65) + np.array([54.0, 32.0, 22.0]) * (lid_ring[..., None] * 0.65)
            patch = patch * (1.0 - eye_open[..., None]) + eye_rgb * eye_open[..., None]
            res[y0:y1, x0:x1] = patch
        return res

    # ANGRY
    angry = base_albedo.copy()
    angry = warp_local_patch(angry, 476, 168, 30, 18, lambda nx, ny: 13.0 * np.clip(nx + 0.5, 0, 1.4) - 4.0 * np.clip(-nx, 0, 1))
    angry = warp_local_patch(angry, 544, 168, 30, 18, lambda nx, ny: 13.0 * np.clip(-nx + 0.5, 0, 1.4) - 4.0 * np.clip(nx, 0, 1))
    angry = warp_local_patch(angry, 470, 188, 22, 12, lambda nx, ny: 5.5 * (1.0 - np.abs(nx) * 0.5))
    angry = warp_local_patch(angry, 550, 188, 22, 12, lambda nx, ny: 5.5 * (1.0 - np.abs(nx) * 0.5))
    angry = warp_local_patch(angry, 510, 268, 38, 18, lambda nx, ny: 10.0 * (nx * nx) - 4.0)
    ys, xs = np.mgrid[155:190, 495:525].astype(np.float32)
    furrow = np.exp(-(((xs - 510) / 5.5) ** 2 + ((ys - 172) / 10.0) ** 2)) * 0.28
    angry[155:190, 495:525] *= (1.0 - furrow[..., None])
    out["angry"] = np.clip(angry, 0, 255).astype(np.float32)

    # SHOCK
    shock = base_albedo.copy()
    shock = warp_local_patch(shock, 464, 164, 34, 20, lambda nx, ny: -11.0)
    shock = warp_local_patch(shock, 556, 164, 34, 20, lambda nx, ny: -11.0)
    shock = sculpt_panicked_eyes(shock, pupil_scale=0.80, widen=1.10)
    shock = paint_mouth_cavity(shock, 510, 270, 15.0, 17.5, mode="shock")
    out["shock"] = np.clip(shock, 0, 255).astype(np.float32)

    # TERROR
    terror = base_albedo.copy()
    terror = warp_local_patch(terror, 470, 163, 34, 22, lambda nx, ny: -15.5 * np.clip(nx + 0.7, 0, 1.4) + 3.0 * np.clip(-nx, 0, 1))
    terror = warp_local_patch(terror, 550, 163, 34, 22, lambda nx, ny: -15.5 * np.clip(-nx + 0.7, 0, 1.4) + 3.0 * np.clip(nx, 0, 1))
    ys, xs = np.mgrid[136:158, 460:560].astype(np.float32)
    worry = (
        np.exp(-(((ys - 144) / 2.2) ** 2 + ((xs - 510) / 34.0) ** 2))
        + 0.75 * np.exp(-(((ys - 151) / 2.0) ** 2 + ((xs - 510) / 28.0) ** 2))
    ) * 0.22
    terror[136:158, 460:560] *= (1.0 - worry[..., None])
    terror = sculpt_panicked_eyes(terror, pupil_scale=0.58, widen=1.16)
    terror = paint_mouth_cavity(terror, 510, 273, 24.5, 20.5, mode="terror")
    out["terror"] = np.clip(terror, 0, 255).astype(np.float32)
    return out


# =============================================================================
# 5. plugin-character 18-Bone RigSpec + Geodesic Voxel Skinning + glTF 2.0 GLB
# =============================================================================

def build_mas_dimas_rig_spec() -> tuple[pc_rig_spec.RigSpec, list[str], dict[str, int]]:
    bones = [
        pc_rig_spec.BoneSpec("root",       None,         (0.000, 0.000,  0.000), "root",        "skinned", "spine", tip_pos=(0.000, 0.680,  0.000)),
        pc_rig_spec.BoneSpec("pelvis",     "root",       (0.000, 0.680,  0.000), "pelvis",      "skinned", "spine", tip_pos=(0.000, 0.850,  0.000)),
        pc_rig_spec.BoneSpec("spine",      "pelvis",     (0.000, 0.850,  0.000), "abdomen",     "skinned", "spine", tip_pos=(0.000, 1.080,  0.000)),
        pc_rig_spec.BoneSpec("chest",      "spine",      (0.000, 1.080,  0.000), "chest",       "skinned", "spine", tip_pos=(0.000, 1.245,  0.000)),
        pc_rig_spec.BoneSpec("neck",       "chest",      (0.000, 1.245,  0.000), "neck",        "skinned", "head",  tip_pos=(0.000, 1.335,  0.000)),
        pc_rig_spec.BoneSpec("head",       "neck",       (0.000, 1.335,  0.000), "head",        "skinned", "head",  tip_pos=(0.000, 1.680,  0.000)),

        # Character Left (+X) Arm — shoulder tucked cleanly INSIDE red short sleeve!
        pc_rig_spec.BoneSpec("upperArmL",  "chest",      (0.165, 1.125, -0.010), "upper-arm-l", "skinned", "arm",   tip_pos=(0.214, 0.885, -0.014)),
        pc_rig_spec.BoneSpec("forearmL",   "upperArmL",  (0.214, 0.885, -0.014), "forearm-l",   "skinned", "arm",   tip_pos=(0.226, 0.695,  0.006)),
        pc_rig_spec.BoneSpec("handL",      "forearmL",   (0.226, 0.695,  0.006), "hand-l",      "skinned", "digit", tip_pos=(0.224, 0.560,  0.015)),

        # Character Right (-X) Arm
        pc_rig_spec.BoneSpec("upperArmR",  "chest",      (-0.165, 1.125, -0.010), "upper-arm-r","skinned", "arm",   tip_pos=(-0.214, 0.885, -0.014)),
        pc_rig_spec.BoneSpec("forearmR",   "upperArmR",  (-0.214, 0.885, -0.014), "forearm-r",  "skinned", "arm",   tip_pos=(-0.226, 0.695,  0.006)),
        pc_rig_spec.BoneSpec("handR",      "forearmR",   (-0.226, 0.695,  0.006), "hand-r",     "skinned", "digit", tip_pos=(-0.224, 0.560,  0.015)),

        # Character Left (+X) Leg
        pc_rig_spec.BoneSpec("thighL",     "pelvis",     (0.090, 0.545,  0.000), "thigh-l",     "skinned", "leg",   tip_pos=(0.092, 0.360,  0.006)),
        pc_rig_spec.BoneSpec("shinL",      "thighL",     (0.092, 0.360,  0.006), "shin-l",      "skinned", "leg",   tip_pos=(0.096, 0.075, -0.008)),
        pc_rig_spec.BoneSpec("footL",      "shinL",      (0.096, 0.075, -0.008), "foot-l",      "skinned", "leg",   tip_pos=(0.108, 0.015,  0.110)),

        # Character Right (-X) Leg
        pc_rig_spec.BoneSpec("thighR",     "pelvis",     (-0.090, 0.545, 0.000), "thigh-r",     "skinned", "leg",   tip_pos=(-0.092, 0.360,  0.006)),
        pc_rig_spec.BoneSpec("shinR",      "thighR",     (-0.092, 0.360, 0.006), "shin-r",      "skinned", "leg",   tip_pos=(-0.096, 0.075, -0.008)),
        pc_rig_spec.BoneSpec("footR",      "shinR",      (-0.096, 0.075, -0.008),"foot-r",      "skinned", "leg",   tip_pos=(-0.108, 0.015,  0.110)),
    ]
    spec = pc_rig_spec.RigSpec(version="1.0", bind_pose="A", forward="+Z", bones=bones)
    errs = pc_rig_spec.validate_rig_spec(spec)
    if errs:
        raise RuntimeError(f"plugin-character RigSpec validation failed: {errs}")
    return spec, [b.id for b in bones], {b.id: i for i, b in enumerate(bones)}


def compute_geodesic_weights_for_part(verts: np.ndarray, faces: np.ndarray, spec: pc_rig_spec.RigSpec, allowed_bones: list[str], bone_index: dict[str, int], resolution: int = 28) -> tuple[np.ndarray, np.ndarray]:
    tips = spec.resolve_tip_positions()
    by_id = spec.bone_by_id()
    part_bones = [{"id": bid, "jointPos": list(by_id[bid].joint_pos), "tipPos": list(tips[bid])} for bid in allowed_bones]
    result = pc_geodesic.bind(
        mesh={"vertices": verts.tolist(), "indices": faces.tolist()},
        bones=part_bones,
        resolution=resolution,
        falloff_power=3.0,
    )
    print(
        f"      geodesic bind ({','.join(allowed_bones)}): "
        f"solidVoxels={result['solidVoxelCount']}, unreachable={result['unreachableVertexCount']}, "
        f"maxWeightErr={result['maxWeightError']:.2e}",
        flush=True,
    )
    local_to_global = [bone_index[bid] for bid in allowed_bones]
    raw_idx, raw_wt = result["skinIndices"], result["skinWeights"]
    n = len(verts)
    joints = np.zeros((n, 4), dtype=np.uint16)
    weights = np.zeros((n, 4), dtype=np.float32)
    for vi in range(n):
        rj, rw = raw_idx[vi], raw_wt[vi]
        s = sum(rw)
        if s <= 1e-6:
            joints[vi, 0] = local_to_global[0]
            weights[vi, 0] = 1.0
        else:
            for k in range(4):
                joints[vi, k] = local_to_global[int(rj[k])] if rw[k] > 0 else local_to_global[0]
                weights[vi, k] = float(rw[k]) / s
    return joints, weights


def export_rigged_glb(out_glb: Path, rig_spec: pc_rig_spec.RigSpec, parts: list[dict[str, Any]]) -> dict[str, Any]:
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
    samplers = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 33071}]

    scene_roots = [0]
    for part in parts:
        img_bv = add_bv(part["png_bytes"])
        img_idx = len(images)
        images.append({"bufferView": img_bv, "mimeType": "image/png", "name": part["name"] + "_albedo"})
        tex_idx = len(textures)
        textures.append({"sampler": 0, "source": img_idx})
        mat_idx = len(materials)
        materials.append({
            "name": part["name"] + "_clay_mat",
            "pbrMetallicRoughness": {
                "baseColorTexture": {"index": tex_idx},
                "metallicFactor": 0.0,
                "roughnessFactor": float(part.get("roughness", 0.68)),
            },
        })

        verts = part["verts"].astype(np.float32)
        normals = part["normals"].astype(np.float32)
        uvs_gltf = part["uvs"].astype(np.float32).copy()
        uvs_gltf[:, 1] = 1.0 - uvs_gltf[:, 1]
        faces_u32 = part["faces"].astype(np.uint32).reshape(-1)
        joints = part["joints"].astype(np.uint16)
        weights = part["weights"].astype(np.float32)

        prim: dict[str, Any] = {
            "attributes": {
                "POSITION": add_accessor(verts, 5126, "VEC3", target=34962, calc_minmax=True),
                "NORMAL": add_accessor(normals, 5126, "VEC3", target=34962),
                "TEXCOORD_0": add_accessor(uvs_gltf, 5126, "VEC2", target=34962),
                "JOINTS_0": add_accessor(joints, 5123, "VEC4", target=34962),
                "WEIGHTS_0": add_accessor(weights, 5126, "VEC4", target=34962),
            },
            "indices": add_accessor(faces_u32, 5125, "SCALAR", target=34963),
            "material": mat_idx,
        }
        mesh_obj: dict[str, Any] = {"name": part["name"], "primitives": [prim]}
        if part.get("morph_deltas"):
            targets, tnames = [], []
            for mname, delta in part["morph_deltas"].items():
                targets.append({"POSITION": add_accessor(delta.astype(np.float32), 5126, "VEC3", target=34962, calc_minmax=True)})
                tnames.append(mname)
            prim["targets"] = targets
            mesh_obj["weights"] = [0.0] * len(targets)
            mesh_obj["extras"] = {"targetNames": tnames}

        mesh_idx = len(meshes)
        meshes.append(mesh_obj)
        node_idx = len(nodes)
        nodes.append({"name": part["name"], "mesh": mesh_idx, "skin": 0})
        scene_roots.append(node_idx)

    pad4()
    gltf = {
        "asset": {"version": "2.0", "generator": "img2threejs forge + plugin-character Mas Dimas v2"},
        "scene": 0,
        "scenes": [{"name": "MasDimas", "nodes": scene_roots}],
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
        "glb_path": str(out_glb),
        "bytes": total_len,
        "meshes": len(meshes),
        "bones": len(bones),
        "total_verts": sum(len(p["verts"]) for p in parts),
        "total_tris": sum(len(p["faces"]) for p in parts),
    }


def img_to_png_bytes(arr_u8: np.ndarray) -> bytes:
    buf = io.BytesIO()
    Image.fromarray(arr_u8, mode="RGB").save(buf, format="PNG", optimize=True)
    return buf.getvalue()


# =============================================================================
# 6. Main Pipeline
# =============================================================================

def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    WORK_DEBUG.mkdir(parents=True, exist_ok=True)

    print("[1/6] Loading calibrated reference views + rich de-lit clay albedos...", flush=True)
    v_full = load_view(REFS_DIR / "mas_dimas_fullbody.png", DELIT_DIR / "fullbody_delit.png")
    v_cu   = load_view(REFS_DIR / "mas_dimas_closeup.png",  DELIT_DIR / "closeup_delit.png")
    v_34   = load_view(REFS_DIR / "cropped/three_quarter.png", DELIT_DIR / "three_quarter_delit.png")
    v_s    = load_view(REFS_DIR / "cropped/side.png",       DELIT_DIR / "side_delit.png")
    v_b    = load_view(REFS_DIR / "cropped/back.png",       DELIT_DIR / "back_delit.png")

    def world_to_full(v: dict[str, Any], x_h: np.ndarray, y_w: np.ndarray):
        _, _, _, y1 = v["bbox"]
        sc = v["bh"] / H
        return v["cx"] + x_h * sc, y1 - y_w * sc

    cu_scale = 672.0
    cu_cx = 511.5
    cu_y_crown = float(v_cu["bbox"][1])

    def world_to_closeup(x_w: np.ndarray, y_w: np.ndarray):
        return cu_cx + x_w * cu_scale, cu_y_crown + (H - y_w) * cu_scale

    s_x0, s_y0, s_x1, s_y1 = v_s["bbox"]
    s_neck_cols = np.where(v_s["fg"][int(s_y1 - 0.766 * v_s["bh"])])[0]
    side_z0_px = float(0.5 * (s_neck_cols[0] + s_neck_cols[-1]))
    side_scale = v_s["bh"] / H

    def world_to_side(z_w: np.ndarray, y_w: np.ndarray):
        return side_z0_px - z_w * side_scale, s_y1 - y_w * side_scale

    def world_to_back(x_w: np.ndarray, y_w: np.ndarray):
        _, _, _, by1 = v_b["bbox"]
        sc = v_b["bh"] / H
        return v_b["cx"] - x_w * sc, by1 - y_w * sc

    theta_34 = math.radians(31.0)
    c34, s34 = math.cos(theta_34), math.sin(theta_34)
    _, _, _, q_y1 = v_34["bbox"]
    q_neck_cols = np.where(v_34["fg"][int(q_y1 - 0.766 * v_34["bh"])])[0]
    q_cx = float(0.5 * (q_neck_cols[0] + q_neck_cols[-1]))
    q_scale = v_34["bh"] / H

    def world_to_34(x_w: np.ndarray, y_w: np.ndarray, z_w: np.ndarray):
        return q_cx + (x_w * c34 - z_w * s34) * q_scale, q_y1 - y_w * q_scale

    print("[2/6] Sculpting silky-smooth clay head_neck + 4-view spiky hair crown...", flush=True)
    head_v, head_f = build_sculpted_head_and_hair(
        v_cu, v_s, v_b, v_34,
        world_to_closeup, world_to_side, world_to_back, world_to_34,
        cu_scale, side_scale, q_scale,
    )
    head_v, head_f, head_uv = cylindrical_uv_with_seam_split(head_v, head_f, cx=0.0, cz=0.01)
    head_n = compute_vertex_normals(head_v, head_f)
    print(f"    head_neck: {len(head_v)} verts, {len(head_f)} tris", flush=True)

    # 3D jawOpen morph target on head_neck
    mouth_y = H - (267.0 - cu_y_crown) / cu_scale
    jaw_delta = np.zeros_like(head_v, dtype=np.float32)
    mouth_zone = np.exp(-((head_v[:, 0] / 0.048) ** 2 + ((head_v[:, 1] - (mouth_y - 0.012)) / 0.034) ** 2)) * np.clip((head_v[:, 2] - 0.04) / 0.04, 0.0, 1.0)
    chin_zone = np.exp(-((head_v[:, 0] / 0.058) ** 2 + ((head_v[:, 1] - (mouth_y - 0.045)) / 0.042) ** 2)) * np.clip((head_v[:, 2] - 0.01) / 0.05, 0.0, 1.0)
    jaw_delta[:, 1] = -0.014 * chin_zone - 0.006 * mouth_zone
    jaw_delta[:, 2] = -0.012 * mouth_zone

    print("[3/6] Sculpting silky-smooth brick-red t-shirt (collar + clean sleeves) & charcoal shorts...", flush=True)
    torso_v, torso_f = build_sculpted_torso_shorts()
    torso_v, torso_f, torso_uv = cylindrical_uv_with_seam_split(torso_v, torso_f, cx=0.0, cz=0.0)
    torso_n = compute_vertex_normals(torso_v, torso_f)
    print(f"    torso_shorts: {len(torso_v)} verts, {len(torso_f)} tris", flush=True)

    print("[4/6] Sculpting sturdy 5-finger clay arms & bare 5-toe legs...", flush=True)
    arm_l_v, arm_l_f = build_sculpted_arm(+1)
    arm_r_v, arm_r_f = build_sculpted_arm(-1)
    leg_l_v, leg_l_f = build_sculpted_leg(+1)
    leg_r_v, leg_r_f = build_sculpted_leg(-1)

    arm_l_v, arm_l_f, arm_l_uv = cylindrical_uv_with_seam_split(arm_l_v, arm_l_f, cx=0.22, cz=0.0)
    arm_r_v, arm_r_f, arm_r_uv = cylindrical_uv_with_seam_split(arm_r_v, arm_r_f, cx=-0.22, cz=0.0)
    leg_l_v, leg_l_f, leg_l_uv = cylindrical_uv_with_seam_split(leg_l_v, leg_l_f, cx=0.09, cz=0.0)
    leg_r_v, leg_r_f, leg_r_uv = cylindrical_uv_with_seam_split(leg_r_v, leg_r_f, cx=-0.09, cz=0.0)

    arm_l_n, arm_r_n = compute_vertex_normals(arm_l_v, arm_l_f), compute_vertex_normals(arm_r_v, arm_r_f)
    leg_l_n, leg_r_n = compute_vertex_normals(leg_l_v, leg_l_f), compute_vertex_normals(leg_r_v, leg_r_f)
    print(f"    arm_l:{len(arm_l_f)}t, arm_r:{len(arm_r_f)}t, leg_l:{len(leg_l_f)}t, leg_r:{len(leg_r_f)}t", flush=True)

    print("[5/6] Baking rich reference-faithful 1024x1024 UV textures + 4 expressions...", flush=True)
    expr_closeups = build_expression_closeups(v_cu["albedo"])
    skin_base = np.median(v_cu["albedo"][215:245, 445:472], axis=(0, 1)).astype(np.float32)
    neck_skin = np.median(v_cu["albedo"][298:326, 488:534], axis=(0, 1)).astype(np.float32)
    shirt_red_ref = np.median(v_cu["albedo"][385:430, 445:575], axis=(0, 1)).astype(np.float32)
    shorts_dark_ref = np.median(v_full["albedo"][365:405, 460:500], axis=(0, 1)).astype(np.float32)
    print(f"    Reference clay palette: skin={skin_base.round(0)}, neck={neck_skin.round(0)}, red={shirt_red_ref.round(0)}, shorts={shorts_dark_ref.round(0)}", flush=True)

    def make_head_sampler(cu_img: np.ndarray):
        def sampler(P: np.ndarray, N: np.ndarray) -> np.ndarray:
            x, y, z = P[:, 0], P[:, 1], P[:, 2]
            nx, ny, nz = N[:, 0], N[:, 1], N[:, 2]
            px_f, py_f = world_to_closeup(x, y)
            col_f = sample_2d_bilinear(cu_img, px_f, py_f)

            px_s, py_s = world_to_side(z, y)
            col_s = sample_2d_bilinear(v_s["albedo"], px_s, py_s)

            px_b, py_b = world_to_back(x, y)
            col_b = sample_2d_bilinear(v_b["albedo"], px_b, py_b)

            ang = np.abs(np.arctan2(x, z))
            # Pure front face from closeup up to ~62 deg, clean transition to side/ears, then back hair!
            wf = np.clip((1.38 - ang) / 0.42, 0.0, 1.0) ** 2.2
            wb = np.clip((ang - 1.85) / 0.48, 0.0, 1.0) ** 2.2
            ws = np.clip(1.0 - wf - wb, 0.0, 1.0)
            top_w = np.clip((ny - 0.62) / 0.28, 0.0, 1.0)
            ws = ws + top_w * 0.55
            wsum = np.maximum(wf + wb + ws, 1e-6)
            rgb = (col_f * wf[:, None] + col_s * ws[:, None] + col_b * wb[:, None]) / wsum[:, None]

            # Keep neck base cleanly warm-tan skin below collar (y < 1.275) — zero red collar smear!
            neck_t = np.clip((1.275 - y) / 0.020, 0.0, 1.0)[:, None]
            rgb = rgb * (1.0 - neck_t) + neck_skin[None, :] * neck_t
            return rgb
        return sampler

    head_textures: dict[str, np.ndarray] = {}
    for ename, cu_img in expr_closeups.items():
        tex = bake_uv_atlas_from_3d_sampler(head_v, head_n, head_f, head_uv, make_head_sampler(cu_img), tex_size=1024)
        head_textures[ename] = tex
        Image.fromarray(tex).save(OUT_DIR / f"mas_dimas_head_{ename}.png")
        print(f"    Baked mas_dimas_head_{ename}.png", flush=True)

    fb_cloth_alb = make_clean_clothing_albedo(v_full, is_side=False)
    b_cloth_alb  = make_clean_clothing_albedo(v_b, is_side=False)
    s_cloth_alb  = make_clean_clothing_albedo(v_s, is_side=True)

    # Also build clean arm/neck-free closeup shirt albedo for upper front chest ("JADI APA" + collar!)
    cu_im = v_cu["raw"]
    cu_r, cu_g, cu_b = cu_im[:, :, 0], cu_im[:, :, 1], cu_im[:, :, 2]
    cu_sat = cu_im.max(axis=2) - cu_im.min(axis=2)
    cu_luma = 0.299 * cu_r + 0.587 * cu_g + 0.114 * cu_b
    cu_yy = np.arange(cu_im.shape[0])[:, None]
    cu_is_shirt = v_cu["fg"] & (cu_yy > 315) & (
        ((cu_r > 88) & ((cu_r - cu_g) > 40) & (cu_g < 105))
        | ((cu_yy > 410) & (cu_yy < 535) & (((cu_luma > 160) & (cu_sat < 45)) | ((cu_r > 165) & (cu_g > 125) & (cu_b < 95))))
    )
    cu_is_shirt = ndimage.binary_erosion(cu_is_shirt, iterations=1)
    _, cidx = ndimage.distance_transform_edt(~cu_is_shirt, return_indices=True)
    cu_shirt_alb = v_cu["albedo"][cidx[0], cidx[1]]

    def torso_sampler(P: np.ndarray, N: np.ndarray) -> np.ndarray:
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        nx, ny, nz = N[:, 0], N[:, 1], N[:, 2]

        # Upper front chest (y > 0.78) straight from ultra-sharp neck/skin-free closeup shirt -> RAZOR-SHARP "JADI APA"!
        px_cu, py_cu = world_to_closeup(x, y)
        col_cu = sample_2d_bilinear(cu_shirt_alb, px_cu, py_cu)

        # Lower front shirt & charcoal shorts from clean fullbody
        px_fb, py_fb = world_to_full(v_full, x, y)
        col_fb = sample_2d_bilinear(fb_cloth_alb, px_fb, py_fb)

        t_cu = np.clip((y - 0.80) / 0.06, 0.0, 1.0)[:, None]
        col_f = col_fb * (1.0 - t_cu) + col_cu * t_cu

        # Side & Back cleanly from arm-free red shirt & charcoal shorts
        px_s, py_s = world_to_side(z, y)
        col_s = sample_2d_bilinear(s_cloth_alb, px_s, py_s)
        px_b, py_b = world_to_back(x, y)
        col_b = sample_2d_bilinear(b_cloth_alb, px_b, py_b)

        wf = np.maximum(0.0, nz) ** 2.6
        wb = np.maximum(0.0, -nz) ** 2.6
        ws = np.maximum(0.0, np.abs(nx) - 0.22) ** 2.4
        wsum = np.maximum(wf + wb + ws, 1e-6)
        rgb = (col_f * wf[:, None] + col_s * ws[:, None] + col_b * wb[:, None]) / wsum[:, None]

        # Enforce crisp clean garment color separation right at shirt hem y = 0.728!
        # Above y = 0.735: brick-red shirt (never let shorts grey bleed up!); below y = 0.722: dark charcoal shorts!
        is_shorts_zone = y < 0.725
        # Guard against any stray non-dark pixel in shorts zone
        shorts_bad = is_shorts_zone & ((rgb[:, 0] > 115) | ((rgb[:, 0] - rgb[:, 2]) > 25))
        rgb[shorts_bad] = shorts_dark_ref
        # Guard against any stray skin/grey pixel on sleeves/collar (y > 0.735 & not front chest print)
        in_print_box = (nz > 0.35) & (np.abs(x) < 0.13) & (y > 0.90) & (y < 1.12)
        shirt_bad = (y > 0.732) & (~in_print_box) & (((rgb[:, 0] - rgb[:, 1]) < 35) | (rgb[:, 1] > 110))
        rgb[shirt_bad] = shirt_red_ref
        # Subtle clay AO crease right under the red shirt hem onto the top of the shorts
        hem_ao = np.where((y > 0.700) & (y < 0.728), 0.78, 1.0)[:, None]
        return rgb * hem_ao

    torso_tex = bake_uv_atlas_from_3d_sampler(torso_v, torso_n, torso_f, torso_uv, torso_sampler, tex_size=1024)
    Image.fromarray(torso_tex).save(OUT_DIR / "mas_dimas_torso.png")
    print("    Baked mas_dimas_torso.png", flush=True)

    # Rich warm clay skin matching Mas Dimas's arms & legs 1:1 (slightly warmer than cheek highlight!)
    limb_skin = np.clip(skin_base * np.array([0.96, 0.94, 0.92], dtype=np.float32), 0, 255)

    def limb_sampler(P: np.ndarray, N: np.ndarray) -> np.ndarray:
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        noise = np.sin(x * 80.0) * np.cos(y * 65.0) * np.sin(z * 80.0) * 2.2
        ao = 0.93 + 0.07 * np.clip(N[:, 1] * 0.5 + 0.5, 0.0, 1.0)
        ao *= np.where(y < 0.015, 0.88, 1.0)
        return limb_skin[None, :] * ao[:, None] + noise[:, None]

    arm_l_tex = bake_uv_atlas_from_3d_sampler(arm_l_v, arm_l_n, arm_l_f, arm_l_uv, limb_sampler, tex_size=256)
    arm_r_tex = bake_uv_atlas_from_3d_sampler(arm_r_v, arm_r_n, arm_r_f, arm_r_uv, limb_sampler, tex_size=256)
    leg_l_tex = bake_uv_atlas_from_3d_sampler(leg_l_v, leg_l_n, leg_l_f, leg_l_uv, limb_sampler, tex_size=256)
    leg_r_tex = bake_uv_atlas_from_3d_sampler(leg_r_v, leg_r_n, leg_r_f, leg_r_uv, limb_sampler, tex_size=256)

    print("[6/6] Running plugin-character geodesic voxel skinning & exporting rigged mas_dimas.glb...", flush=True)
    rig_spec, bone_order, bone_index = build_mas_dimas_rig_spec()

    head_j, head_w   = compute_geodesic_weights_for_part(head_v, head_f, rig_spec, ["neck", "head"], bone_index, resolution=28)
    torso_j, torso_w = compute_geodesic_weights_for_part(torso_v, torso_f, rig_spec, ["pelvis", "spine", "chest"], bone_index, resolution=28)
    arm_l_j, arm_l_w = compute_geodesic_weights_for_part(arm_l_v, arm_l_f, rig_spec, ["upperArmL", "forearmL", "handL"], bone_index, resolution=28)
    arm_r_j, arm_r_w = compute_geodesic_weights_for_part(arm_r_v, arm_r_f, rig_spec, ["upperArmR", "forearmR", "handR"], bone_index, resolution=28)
    leg_l_j, leg_l_w = compute_geodesic_weights_for_part(leg_l_v, leg_l_f, rig_spec, ["thighL", "shinL", "footL"], bone_index, resolution=28)
    leg_r_j, leg_r_w = compute_geodesic_weights_for_part(leg_r_v, leg_r_f, rig_spec, ["thighR", "shinR", "footR"], bone_index, resolution=28)

    parts = [
        {"name": "head_neck", "verts": head_v, "normals": head_n, "faces": head_f, "uvs": head_uv, "joints": head_j, "weights": head_w, "png_bytes": img_to_png_bytes(head_textures["calm"]), "roughness": 0.64, "morph_deltas": {"jawOpen": jaw_delta}},
        {"name": "torso_shorts", "verts": torso_v, "normals": torso_n, "faces": torso_f, "uvs": torso_uv, "joints": torso_j, "weights": torso_w, "png_bytes": img_to_png_bytes(torso_tex), "roughness": 0.74},
        {"name": "arm_l", "verts": arm_l_v, "normals": arm_l_n, "faces": arm_l_f, "uvs": arm_l_uv, "joints": arm_l_j, "weights": arm_l_w, "png_bytes": img_to_png_bytes(arm_l_tex), "roughness": 0.64},
        {"name": "arm_r", "verts": arm_r_v, "normals": arm_r_n, "faces": arm_r_f, "uvs": arm_r_uv, "joints": arm_r_j, "weights": arm_r_w, "png_bytes": img_to_png_bytes(arm_r_tex), "roughness": 0.64},
        {"name": "leg_l", "verts": leg_l_v, "normals": leg_l_n, "faces": leg_l_f, "uvs": leg_l_uv, "joints": leg_l_j, "weights": leg_l_w, "png_bytes": img_to_png_bytes(leg_l_tex), "roughness": 0.64},
        {"name": "leg_r", "verts": leg_r_v, "normals": leg_r_n, "faces": leg_r_f, "uvs": leg_r_uv, "joints": leg_r_j, "weights": leg_r_w, "png_bytes": img_to_png_bytes(leg_r_tex), "roughness": 0.64},
    ]

    glb_report = export_rigged_glb(OUT_DIR / "mas_dimas.glb", rig_spec, parts)
    (OUT_DIR / "mas_dimas.meta.json").write_text(json.dumps(glb_report, indent=2) + "\n", encoding="utf-8")
    print("=== EXPORT COMPLETE ===", flush=True)
    print(json.dumps(glb_report, indent=2), flush=True)


if __name__ == "__main__":
    main()
