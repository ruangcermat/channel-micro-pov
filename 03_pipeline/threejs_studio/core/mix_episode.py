#!/usr/bin/env python3
"""
core/mix_episode.py
Reusable 4-layer episode audio mixer for the Lightweight Asset-First Three.js Studio.

Layers:
  1. VO master (cached, NEVER regenerated) .......... e.g. -6 dB
  2. Diegetic SFX cues from `audio_cues.json` ....... timed, optional VO-ducking & looping
  3. Room tone (loop) ............................... e.g. -32 dB, hard cut at ending
  4. BGM bed (loop) ................................. e.g. -22 dB, sidechain-ducked under VO,
                                                      faded/cut to total silence before punchline
Then: digital silence after `silence_from_s`, two-pass FFmpeg loudnorm to -14 LUFS / -1.5 dBTP
(silence region re-zeroed after normalisation), 48 kHz stereo 24-bit WAV.

Usage:
  python3 03_pipeline/threejs_studio/core/mix_episode.py \
      --episode 04_episodes/ep001_kecoak_dapur --out audio/ep001_mix_master.wav
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

STUDIO_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = STUDIO_DIR.parent.parent
SFX_DIR = STUDIO_DIR / "assets" / "sfx_cc0"
SR = 48000

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sfx_library import synth_fallback_sfx  # noqa: E402


def db(x: float) -> float:
    return float(10 ** (x / 20.0))


def load_mono(path: Path) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        check=True, capture_output=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def sfx(name: str) -> np.ndarray:
    p = SFX_DIR / f"{name}.wav"
    if not p.exists():
        synth_fallback_sfx(name, p)
    return load_mono(p)


def envelope(x: np.ndarray, attack_ms: float = 12, release_ms: float = 260) -> np.ndarray:
    """Peak-follower envelope (normalised 0..1) for sidechain ducking."""
    a = np.exp(-1.0 / (SR * attack_ms / 1000.0))
    r = np.exp(-1.0 / (SR * release_ms / 1000.0))
    # downsample for speed (1 ms blocks)
    blk = SR // 1000
    n = len(x) // blk
    rect = np.abs(x[: n * blk]).reshape(n, blk).max(axis=1)
    env = np.zeros(n)
    e = 0.0
    a_b, r_b = a ** blk, r ** blk
    for i, v in enumerate(rect):
        e = a_b * e + (1 - a_b) * v if v > e else r_b * e + (1 - r_b) * v
        env[i] = e
    env = np.repeat(env, blk)
    env = np.pad(env, (0, len(x) - len(env)), mode="edge")
    peak = np.percentile(env, 99) + 1e-9
    return np.clip(env / peak, 0.0, 1.0)


def loop_to(x: np.ndarray, n: int) -> np.ndarray:
    reps = int(np.ceil(n / len(x)))
    return np.tile(x, reps)[:n]


def place(bus: np.ndarray, clip: np.ndarray, t: float, gain: float) -> None:
    i0 = int(round(t * SR))
    if i0 >= len(bus):
        return
    L = min(len(clip), len(bus) - i0)
    bus[i0:i0 + L] += clip[:L] * gain


def fade(n: int, start: int, end: int, length: int) -> np.ndarray:
    g = np.ones(length)
    g[end:] = 0.0
    if end > start:
        g[start:end] *= np.linspace(1.0, 0.0, end - start)
    return g


def loudnorm_two_pass(in_wav: Path, out_wav: Path, I: float = -14.0, TP: float = -1.5, LRA: float = 11.0) -> dict:
    p1 = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(in_wav), "-af",
         f"loudnorm=I={I}:TP={TP}:LRA={LRA}:print_format=json", "-f", "null", "-"],
        capture_output=True, text=True,
    ).stderr
    m = json.loads(re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p1, re.S).group(0))
    af = (
        f"loudnorm=I={I}:TP={TP}:LRA={LRA}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
        f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:"
        f"linear=true:print_format=json"
    )
    p2 = subprocess.run(
        ["ffmpeg", "-y", "-hide_banner", "-nostats", "-i", str(in_wav), "-af", af + ",aresample=48000",
         "-ar", str(SR), "-c:a", "pcm_f32le", str(out_wav)],
        capture_output=True, text=True,
    ).stderr
    m2 = json.loads(re.search(r"\{[^{}]*\"output_i\"[^{}]*\}", p2, re.S).group(0))
    return {"pass1": m, "pass2": m2}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--episode", required=True)
    ap.add_argument("--cues", default="audio_cues.json")
    ap.add_argument("--out", default="audio/mix_master.wav")
    args = ap.parse_args()

    ep = (REPO_ROOT / args.episode).resolve()
    cfg = json.loads((ep / args.cues).read_text(encoding="utf-8"))
    N = int(round(cfg["duration_s"] * SR))

    vo = load_mono(ep / cfg["vo"])
    vo = np.pad(vo, (0, max(0, N - len(vo))))[:N]
    vo_env = envelope(vo)
    vo_bus = vo * db(cfg.get("vo_gain_db", -6.0))

    # SFX bus
    sfx_bus = np.zeros(N)
    for c in cfg["cues"]:
        clip = sfx(c["sfx"])
        if "loop_until" in c:
            L = int(round((c["loop_until"] - c["t"]) * SR))
            clip = loop_to(clip, L)
            fo = int(SR * c.get("fade_out_ms", 60) / 1000)
            if fo > 0:
                clip[-fo:] *= np.linspace(1, 0, fo)
            fi = int(SR * 0.02)
            clip[:fi] *= np.linspace(0, 1, fi)
        tmp = np.zeros(N)
        place(tmp, clip, c["t"], db(c.get("gain_db", -6.0)))
        if "duck_under_vo_db" in c:
            tmp *= 1.0 - (1.0 - db(c["duck_under_vo_db"])) * vo_env
        sfx_bus += tmp

    # Room tone
    rt = cfg["room_tone"]
    room = loop_to(sfx(rt["sfx"]), N) * db(rt["gain_db"])
    cut = int(rt["hard_cut_s"] * SR)
    room[cut:] = 0.0

    # BGM with sidechain duck + fade-out/cut before punchline
    bg = cfg["bgm"]
    bgm = loop_to(sfx(bg["sfx"]), N) * db(bg["gain_db"])
    bgm *= 1.0 - (1.0 - db(bg["duck_db"])) * vo_env
    fi = int(bg.get("fade_in_s", 0.5) * SR)
    bgm[:fi] *= np.linspace(0, 1, fi)
    bgm *= fade(N, int(bg["fade_out_start_s"] * SR), int(bg["cut_s"] * SR), N)

    mix = vo_bus + sfx_bus + room + bgm

    # Hard silence at ending (short anti-click fade)
    s0 = int(cfg["silence_from_s"] * SR)
    fl = int(SR * cfg.get("silence_fade_ms", 40) / 1000)
    mix[s0:s0 + fl] *= np.linspace(1, 0, fl)
    mix[s0 + fl:] = 0.0

    out = (ep / args.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    raw = out.with_suffix(".raw.wav")
    norm = out.with_suffix(".norm.wav")
    stereo = np.stack([mix, mix], axis=1).astype(np.float32)
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_f32le", str(raw)],
        input=stereo.tobytes(), check=True,
    )
    stats = loudnorm_two_pass(raw, norm)

    # Re-load, re-zero silence region (loudnorm must not leak noise into the hard-cut), write 24-bit
    raw2 = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(norm), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"],
        check=True, capture_output=True,
    ).stdout
    y = np.frombuffer(raw2, dtype=np.float32).reshape(-1, 2).copy()
    y = np.pad(y, ((0, max(0, N - len(y))), (0, 0)))[:N]
    y[s0 + fl:] = 0.0
    y = np.clip(y, -0.98, 0.98)
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_s24le", str(out)],
        input=y.astype(np.float32).tobytes(), check=True,
    )
    raw.unlink(missing_ok=True)
    norm.unlink(missing_ok=True)
    print(json.dumps({
        "out": str(out.relative_to(REPO_ROOT)),
        "duration_s": round(len(y) / SR, 3),
        "input_i": stats["pass1"]["input_i"],
        "output_i": stats["pass2"]["output_i"],
        "output_tp": stats["pass2"]["output_tp"],
    }, indent=2))


if __name__ == "__main__":
    main()
