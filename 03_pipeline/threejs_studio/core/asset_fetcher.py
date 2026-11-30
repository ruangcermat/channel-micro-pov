#!/usr/bin/env python3
"""
core/asset_fetcher.py
Multi-Source CC0 Asset Fetcher (No Login Required) for Lightweight Asset-First Three.js Studio.

Supported Free CC0 Sources:
  1. Poly Haven API (https://api.polyhaven.com) — 3D models (1K GLTF), PBR textures (1K), HDRIs (1K)
  2. Kenney.nl CC0 packs (Furniture Pack OBJ/MTL -> converted cleanly to lightweight GLB)
  3. Quaternius CC0 packs (Furniture Pack FBX/OBJ -> converted cleanly to lightweight GLB)
  4. OpenGameArt CC0 (https://opengameart.org) — specialty props (e.g. slipper check)

Every downloaded asset is normalized for lightweight Three.js rendering:
  - Textures downscaled to <= 512px (small props) or <= 1024px (surfaces/walls) as JPEG/PNG
  - Poly Haven GLTFs rewritten cleanly or kept lightweight with local relative textures
  - Full attribution, source, license, triangle count, and byte size written to `manifest.json`

Usage:
  python3 03_pipeline/threejs_studio/core/asset_fetcher.py --episode ep001
"""

from __future__ import annotations

import argparse
import io
import json
import os
import shutil
import subprocess
import sys
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path
from typing import Any

from PIL import Image

STUDIO_DIR = Path(__file__).resolve().parent.parent
ASSETS_ROOT = STUDIO_DIR / "assets" / "ep001_props"
UA = "ChannelMicroPOV-AssetFetcher/5.0 (https://github.com/ruangcermat/channel-micro-pov)"


def http_get_bytes(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def http_get_json(url: str, timeout: int = 20) -> Any:
    return json.loads(http_get_bytes(url, timeout=timeout).decode("utf-8"))


def downscale_image_inplace(path: Path, max_dim: int = 512, jpeg_quality: int = 84) -> None:
    if not path.exists():
        return
    try:
        im = Image.open(path)
        w, h = im.size
        if max(w, h) > max_dim:
            sc = max_dim / max(w, h)
            im = im.resize((max(1, int(round(w * sc))), max(1, int(round(h * sc)))), Image.Resampling.LANCZOS)
            if path.suffix.lower() in (".jpg", ".jpeg"):
                im.convert("RGB").save(path, format="JPEG", quality=jpeg_quality, optimize=True)
            else:
                im.save(path, optimize=True)
    except Exception as e:
        print(f"    [warn] downscale skipped for {path.name}: {e}")


# =============================================================================
# 1. Poly Haven API Fetcher (Models 1K GLTF, Textures 1K, HDRIs 1K)
# =============================================================================

def fetch_polyhaven_model(asset_id: str, out_dir: Path, tex_max_px: int = 512) -> dict[str, Any]:
    target = out_dir / "models" / asset_id
    gltf_path = target / f"{asset_id}_1k.gltf"
    if gltf_path.exists():
        return inspect_gltf_stats(asset_id, gltf_path, source="Poly Haven API", license_str="CC0")

    files = http_get_json(f"https://api.polyhaven.com/files/{asset_id}")
    gltf_1k = files.get("gltf", {}).get("1k", {}).get("gltf")
    if not gltf_1k:
        raise RuntimeError(f"Poly Haven model {asset_id} has no 1k gltf entry")

    target.mkdir(parents=True, exist_ok=True)
    main_url = gltf_1k["url"]
    gltf_path.write_bytes(http_get_bytes(main_url))

    for rel_path, info in gltf_1k.get("include", {}).items():
        dst = target / rel_path
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_bytes(http_get_bytes(info["url"]))
        if dst.suffix.lower() in (".jpg", ".jpeg", ".png"):
            downscale_image_inplace(dst, max_dim=tex_max_px)

    return inspect_gltf_stats(asset_id, gltf_path, source="Poly Haven API", license_str="CC0")


def fetch_polyhaven_texture(asset_id: str, out_dir: Path, max_px: int = 1024) -> dict[str, Any]:
    target = out_dir / "textures" / asset_id
    target.mkdir(parents=True, exist_ok=True)
    diff_out = target / "diff.jpg"
    nor_out = target / "nor.jpg"
    rough_out = target / "rough.jpg"

    if not diff_out.exists():
        files = http_get_json(f"https://api.polyhaven.com/files/{asset_id}")
        for key, out_f in [("Diffuse", diff_out), ("nor_gl", nor_out), ("Rough", rough_out)]:
            entry = files.get(key, {}).get("1k", {})
            chosen = entry.get("jpg") or entry.get("png")
            if chosen:
                out_f.write_bytes(http_get_bytes(chosen["url"]))
                downscale_image_inplace(out_f, max_dim=max_px)

    total_b = sum(p.stat().st_size for p in target.glob("*") if p.is_file())
    return {
        "id": asset_id,
        "type": "pbr_texture",
        "source": "Poly Haven API",
        "license": "CC0",
        "path": str(target.relative_to(STUDIO_DIR)),
        "bytes": total_b,
        "max_px": max_px,
    }


def fetch_polyhaven_hdri(asset_id: str, out_dir: Path) -> dict[str, Any]:
    target = out_dir / "hdri"
    target.mkdir(parents=True, exist_ok=True)
    hdr_path = target / f"{asset_id}_1k.hdr"
    if not hdr_path.exists():
        files = http_get_json(f"https://api.polyhaven.com/files/{asset_id}")
        hdr_1k = files.get("hdri", {}).get("1k", {}).get("hdr")
        if not hdr_1k:
            raise RuntimeError(f"Poly Haven HDRI {asset_id} has no 1k hdr entry")
        hdr_path.write_bytes(http_get_bytes(hdr_1k["url"]))
    return {
        "id": asset_id,
        "type": "hdri",
        "source": "Poly Haven API",
        "license": "CC0",
        "path": str(hdr_path.relative_to(STUDIO_DIR)),
        "bytes": hdr_path.stat().st_size,
    }


# =============================================================================
# 2. Kenney.nl & Quaternius CC0 Fetchers (FBX/OBJ -> Lightweight GLB)
# =============================================================================

def convert_to_glb(src_path: Path, glb_out: Path) -> None:
    """Convert an FBX or OBJ+MTL CC0 model into a clean single-file GLB2 via assimp or Blender 5.x."""
    assimp_bin = shutil.which("assimp")
    if assimp_bin:
        res = subprocess.run(
            [assimp_bin, "export", str(src_path), str(glb_out), "-fglb2"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        if res.returncode == 0 and glb_out.exists() and glb_out.stat().st_size > 128:
            return
    blender_bin = "/tmp/blender5/blender" if Path("/tmp/blender5/blender").exists() else shutil.which("blender")
    if not blender_bin:
        raise RuntimeError("Neither assimp nor Blender binary available for FBX/OBJ -> GLB conversion")
    ext = src_path.suffix.lower()
    imp_cmd = f"bpy.ops.import_scene.fbx(filepath={str(src_path)!r})" if ext == ".fbx" else f"bpy.ops.wm.obj_import(filepath={str(src_path)!r})"
    py = f"""
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
{imp_cmd}
for o in list(bpy.data.objects):
    if o.type != 'MESH':
        bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(
    filepath={str(glb_out)!r},
    export_format='GLB',
    export_yup=True,
    export_materials='EXPORT',
    export_apply=True,
)
"""
    subprocess.run([blender_bin, "--background", "--python-expr", py], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def fetch_kenney_furniture_models(model_names: list[str], out_dir: Path) -> list[dict[str, Any]]:
    """Fetch individual lightweight stylized CC0 models (.fbx -> .glb) from Kenney.nl Furniture Pack."""
    results = []
    base_raw = "https://raw.githubusercontent.com/beep2bleep/FreeAssetsByKenneyNLandQuaternius/master/Kenny%20NL%20Assets/Furniture%20Pack%20(1.0)/Models"
    tmp_dir = Path("/tmp/ep001_kenney_tmp")
    tmp_dir.mkdir(parents=True, exist_ok=True)
    dst_dir = out_dir / "models" / "kenney"
    dst_dir.mkdir(parents=True, exist_ok=True)

    for wanted in model_names:
        glb_out = dst_dir / f"{wanted}.glb"
        if glb_out.exists() and glb_out.stat().st_size > 128:
            rec = inspect_glb_stats(f"kenney_{wanted}", glb_out, source="Kenney.nl (Furniture Kit)", license_str="CC0")
            results.append(rec)
            print(f"  [OK] Kenney CC0: {wanted:22s} tris={rec['tris']:5d} size={rec['bytes']/1024:5.1f} KB")
            continue

        fbx_name = f"{wanted}.fbx"
        fbx_p = tmp_dir / fbx_name
        try:
            if not fbx_p.exists() or fbx_p.stat().st_size < 128:
                fbx_p.write_bytes(http_get_bytes(f"{base_raw}/{urllib.parse.quote(fbx_name)}"))
            convert_to_glb(fbx_p, glb_out)
            rec = inspect_glb_stats(f"kenney_{wanted}", glb_out, source="Kenney.nl (Furniture Kit)", license_str="CC0")
            results.append(rec)
            print(f"  [OK] Kenney CC0: {wanted:22s} tris={rec['tris']:5d} size={rec['bytes']/1024:5.1f} KB")
        except Exception as e:
            print(f"  [warn] Kenney {wanted} failed: {e}")
    return results


def fetch_quaternius_furniture_models(model_names: list[str], out_dir: Path) -> list[dict[str, Any]]:
    """Fetch individual lightweight stylized CC0 models (.fbx -> .glb) from Quaternius Furniture Pack (March 2019)."""
    results = []
    sub = "FreeModels by Quaternius[Patreon]/Home and Buildings/Furniture Pack - March 2019/FBX"
    base_raw = f"https://raw.githubusercontent.com/beep2bleep/FreeAssetsByKenneyNLandQuaternius/master/{urllib.parse.quote(sub)}"
    tmp_dir = Path("/tmp/ep001_quaternius_tmp")
    tmp_dir.mkdir(parents=True, exist_ok=True)
    dst_dir = out_dir / "models" / "quaternius"
    dst_dir.mkdir(parents=True, exist_ok=True)

    for wanted in model_names:
        stem = Path(wanted).stem
        glb_out = dst_dir / f"{stem}.glb"
        if glb_out.exists() and glb_out.stat().st_size > 128:
            rec = inspect_glb_stats(f"quaternius_{stem}", glb_out, source="Quaternius (Furniture Pack)", license_str="CC0")
            results.append(rec)
            print(f"  [OK] Quaternius CC0: {stem:18s} tris={rec['tris']:5d} size={rec['bytes']/1024:5.1f} KB")
            continue
        fbx_name = f"{stem}.fbx"
        fbx_p = tmp_dir / fbx_name
        try:
            if not fbx_p.exists() or fbx_p.stat().st_size < 128:
                fbx_p.write_bytes(http_get_bytes(f"{base_raw}/{urllib.parse.quote(fbx_name)}"))
            convert_to_glb(fbx_p, glb_out)
            rec = inspect_glb_stats(f"quaternius_{stem}", glb_out, source="Quaternius (Furniture Pack)", license_str="CC0")
            results.append(rec)
            print(f"  [OK] Quaternius CC0: {stem:18s} tris={rec['tris']:5d} size={rec['bytes']/1024:5.1f} KB")
        except Exception as e:
            print(f"  [warn] Quaternius {stem} failed: {e}")
    return results


# =============================================================================
# 3. Stats & Manifest Helpers
# =============================================================================

def inspect_gltf_stats(asset_id: str, gltf_path: Path, source: str, license_str: str) -> dict[str, Any]:
    g = json.loads(gltf_path.read_text(encoding="utf-8"))
    tris = 0
    for mesh in g.get("meshes", []):
        for prim in mesh.get("primitives", []):
            if "indices" in prim:
                tris += g["accessors"][prim["indices"]]["count"] // 3
            elif "POSITION" in prim.get("attributes", {}):
                tris += g["accessors"][prim["attributes"]["POSITION"]]["count"] // 3
    folder = gltf_path.parent
    total_bytes = sum(p.stat().st_size for p in folder.rglob("*") if p.is_file())
    return {
        "id": asset_id,
        "type": "model_gltf",
        "source": source,
        "license": license_str,
        "path": str(gltf_path.relative_to(STUDIO_DIR)),
        "tris": tris,
        "bytes": total_bytes,
    }


def inspect_glb_stats(asset_id: str, glb_path: Path, source: str, license_str: str) -> dict[str, Any]:
    import struct
    raw = glb_path.read_bytes()
    jlen, _ = struct.unpack_from("<II", raw, 12)
    g = json.loads(raw[20 : 20 + jlen].decode("utf-8"))
    tris = 0
    for mesh in g.get("meshes", []):
        for prim in mesh.get("primitives", []):
            if "indices" in prim:
                tris += g["accessors"][prim["indices"]]["count"] // 3
            elif "POSITION" in prim.get("attributes", {}):
                tris += g["accessors"][prim["attributes"]["POSITION"]]["count"] // 3
    return {
        "id": asset_id,
        "type": "model_glb",
        "source": source,
        "license": license_str,
        "path": str(glb_path.relative_to(STUDIO_DIR)),
        "tris": tris,
        "bytes": len(raw),
    }


# =============================================================================
# 4. EP001 Lived-In Kosan Kitchen Manifest
# =============================================================================

EP001_POLYHAVEN_MODELS = [
    ("electric_stove", 512),          # Kompor meja
    ("brass_pan_01", 512),            # Wajan masak
    ("pot_enamel_01", 512),           # Panci enamel
    ("vintage_electric_kettle", 512), # Teko/ceret air panas
    ("wooden_bowl_01", 512),          # Mangkuk dapur/mi
    ("carved_wooden_plate", 512),     # Piring di rak
    ("tea_set_01", 512),              # Gelas & cangkir
    ("wine_bottles_01", 512),         # Botol bumbu / kecap / minyak
    ("small_oil_can_01", 512),        # Botol minyak goreng
    ("all_purpose_cleaner", 512),     # Botol sabun cuci piring
    ("bleach_bottle", 512),           # Botol pembersih dekat wastafel
    ("wooden_cutting_board", 512),    # Talenan kayu
    ("wooden_spoon", 512),            # Sendok masak kayu
    ("cardboard_box_01", 512),        # Kardus mi instan di sudut
    ("plastic_bottle_gallon", 512),   # Galon air kosan di sudut!
    ("wall_clock", 512),              # Jam dinding 02:00!
    ("metal_trash_can", 512),         # Tempat sampah sudut
    ("plastic_monobloc_chair_01", 512), # Kursi plastik kosan
]

EP001_POLYHAVEN_TEXTURES = [
    ("blue_floor_tiles_01", 1024),    # Keramik lantai dapur kosan
    ("clay_plaster", 1024),           # Dinding plaster dapur
    ("brown_planks_04", 1024),        # Pintu kayu & rak dapur
]

EP001_POLYHAVEN_HDRIS = [
    "small_empty_room_3",             # 1K Interior HDRI ringan
]

EP001_KENNEY_MODELS = [
    "kitchenSink",
    "kitchenCabinet",
    "kitchenCabinetDrawer",
    "kitchenCabinetUpper",
    "kitchenFridge",
    "lampSquareCeiling",
]

EP001_QUATERNIUS_KEYWORDS = [
    "Door1",
    "Bookcase",
    "Stool",
    "Table",
]


def main():
    parser = argparse.ArgumentParser(description="Multi-Source CC0 Asset Fetcher (Lightweight Asset-First Studio)")
    parser.add_argument("--episode", default="ep001")
    parser.add_argument("--out", default=str(ASSETS_ROOT))
    args = parser.parse_args()

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, Any] = {"episode": args.episode, "assets": [], "procedural_fallbacks": []}

    print(f"=== [1/4] Fetching Poly Haven CC0 Models ({len(EP001_POLYHAVEN_MODELS)} kitchen props) ===", flush=True)
    for aid, tpx in EP001_POLYHAVEN_MODELS:
        try:
            rec = fetch_polyhaven_model(aid, out_dir, tex_max_px=tpx)
            manifest["assets"].append(rec)
            print(f"  [OK] Poly Haven: {aid:26s} tris={rec['tris']:6d} size={rec['bytes']/1024:6.1f} KB", flush=True)
        except Exception as e:
            print(f"  [ERR] Poly Haven {aid}: {e}", flush=True)

    print(f"=== [2/4] Fetching Poly Haven CC0 PBR Textures & 1K HDRI ===", flush=True)
    for tid, tpx in EP001_POLYHAVEN_TEXTURES:
        try:
            rec = fetch_polyhaven_texture(tid, out_dir, max_px=tpx)
            manifest["assets"].append(rec)
            print(f"  [OK] Poly Haven PBR: {tid:22s} size={rec['bytes']/1024:6.1f} KB", flush=True)
        except Exception as e:
            print(f"  [ERR] Poly Haven tex {tid}: {e}", flush=True)

    for hid in EP001_POLYHAVEN_HDRIS:
        try:
            rec = fetch_polyhaven_hdri(hid, out_dir)
            manifest["assets"].append(rec)
            print(f"  [OK] Poly Haven HDRI: {hid:21s} size={rec['bytes']/1024:6.1f} KB", flush=True)
        except Exception as e:
            print(f"  [ERR] Poly Haven HDRI {hid}: {e}", flush=True)

    print("=== [3/4] Fetching Kenney.nl CC0 Stylized Kitchen Furniture ===", flush=True)
    manifest["assets"].extend(fetch_kenney_furniture_models(EP001_KENNEY_MODELS, out_dir))

    print("=== [4/4] Fetching Quaternius CC0 Interior Props ===", flush=True)
    manifest["assets"].extend(fetch_quaternius_furniture_models(EP001_QUATERNIUS_KEYWORDS, out_dir))

    # Document transparent Asset-First fallback audit for objects unavailable in no-login CC0 libraries
    manifest["procedural_fallbacks"] = [
        {
            "id": "kecoak_clay",
            "reason": "No rigged CC0 cockroach GLB found across Poly Haven / Kenney.nl / Quaternius / OpenGameArt; using stylized segmented procedural KecoakClay with animated legs, antennae, cerci & POV translucent veined wings.",
        },
        {
            "id": "sandal_ijo",
            "reason": "OpenGameArt CC0 Slipper 3 is a closed house slipper, not an Indonesian green Y-strap flip-flop (sandal jepit hijau); using precision stylized procedural SandalIjo parented cleanly to hand_socket_R.",
        },
        {
            "id": "oil_stain_noodle_broth_sponge_switch",
            "reason": "Episode-specific micro-POV props (bercak minyak goreng, mangkuk kuah mi instan, spons cuci piring, saklar lampu animasi) built cleanly in Three.js.",
        },
    ]

    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"\n=== DONE: {len(manifest['assets'])} CC0 assets saved to {out_dir} ===")
    print(f"Manifest: {manifest_path}")


if __name__ == "__main__":
    main()
