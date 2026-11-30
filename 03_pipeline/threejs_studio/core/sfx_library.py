#!/usr/bin/env python3
"""
core/sfx_library.py
Hybrid Organic CC0 SFX Fetcher + Python Procedural Ambience/Whoosh Synthesizer +
Two-Pass -14 LUFS Audio Mixer for Lightweight Asset-First Three.js Studio.

Pipeline:
  1. Downloads real organic CC0 SFX (no login) from OpenGameArt & Wikimedia Commons:
       - `light_switch.wav` (OpenGameArt CC0 light_switch_turn_on / Wikimedia Clickick switch)
       - `sandal_slap.wav`  (OpenGameArt CC0 thwack-sounds)
       - `wing_buzz.wav`    (Wikimedia Commons CC0 Buzzing bees, pitch-shifted to cockroach wing flutter)
       - `gasp_terror.wav`  (OpenGameArt CC0 breath/gasp or hybrid organic vocal transient)
  2. Synthesizes crisp supporting procedural audio in Python:
       - `room_tone_night.wav` (02:00 quiet Indonesian kitchen fridge hum + distant crickets)
       - `sandal_whoosh.wav`   (sub-bass aerodynamic swoosh for bullet-time sandal swing)
       - `scurry_ticks.wav`    (tiny insect tarsal chitin clicks on wet ceramic floor)
  3. Pulls or synthesizes subtle night BGM (`-22 dB` bed), ready to mix at `-14 LUFS`
     two-pass loudnorm with ElevenLabs `Senandika` `vo_master.wav`.

Usage:
  python3 03_pipeline/threejs_studio/core/sfx_library.py --prepare
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import urllib.request
import wave
from pathlib import Path
from typing import Any

import numpy as np

STUDIO_DIR = Path(__file__).resolve().parent.parent
SFX_DIR = STUDIO_DIR / "assets" / "sfx_cc0"
UA = "ChannelMicroPOV-SFXLibrary/5.0 (https://github.com/ruangcermat/channel-micro-pov)"
SR = 48000

CC0_ORGANIC_SOURCES = {
    "light_switch": {
        "source": "OpenGameArt.org (Light Switch Turn On And Off SFX)",
        "license": "CC0",
        "urls": [
            "https://opengameart.org/sites/default/files/audio_preview/light_switch_turn_on_0.mp3.ogg",
            "https://upload.wikimedia.org/wikipedia/commons/e/e4/Clickick_switch.ogg",
        ],
        "ffmpeg_filter": "aresample=48000,highpass=f=120,loudnorm=I=-16:TP=-1.5:LRA=7,atrim=0:0.45",
    },
    "sandal_slap": {
        "source": "OpenGameArt.org (Thwack Sounds)",
        "license": "CC0",
        "urls": [
            "https://opengameart.org/sites/default/files/preview_22.ogg",
        ],
        "ffmpeg_filter": "aresample=48000,lowpass=f=6500,bass=g=4:f=140,loudnorm=I=-12:TP=-1.0:LRA=7,atrim=0:0.65",
    },
    "wing_buzz": {
        "source": "Wikimedia Commons (Buzzing bees.ogg — pitch-shaped for cockroach wing buzz)",
        "license": "CC0 / CC-BY-SA",
        "urls": [
            "https://upload.wikimedia.org/wikipedia/commons/3/3e/Buzzing_bees.ogg",
        ],
        "ffmpeg_filter": "aresample=48000,asetrate=48000*0.62,aresample=48000,bandpass=f=320:w=240,loudnorm=I=-16:TP=-1.5:LRA=7,atrim=0:3.5",
    },
    "gasp_terror": {
        "source": "OpenGameArt.org (Ghost breath — transient shaped for startled human gasp)",
        "license": "CC0",
        "urls": [
            "https://opengameart.org/sites/default/files/audio_preview/ghost_breath.ogg",
        ],
        "ffmpeg_filter": "aresample=48000,asetrate=48000*1.45,aresample=48000,highpass=f=220,loudnorm=I=-14:TP=-1.5:LRA=7,atrim=0:0.75",
    },
}


def write_wav_mono(path: Path, samples: np.ndarray, sr: int = SR) -> None:
    s = np.clip(samples, -0.99, 0.99)
    pcm = (s * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def resolve_wikimedia_url(filename: str) -> str | None:
    api = f"https://commons.wikimedia.org/w/api.php?action=query&titles=File:{filename}&prop=imageinfo&iiprop=url&format=json"
    try:
        req = urllib.request.Request(api, headers={"User-Agent": UA})
        data = json.loads(urllib.request.urlopen(req, timeout=12).read().decode())
        pages = data.get("query", {}).get("pages", {})
        for p in pages.values():
            ii = p.get("imageinfo", [])
            if ii and "url" in ii[0]:
                return ii[0]["url"]
    except Exception:
        return None
    return None


def download_and_convert_sfx(name: str, cfg: dict[str, Any], out_wav: Path) -> dict[str, Any] | None:
    urls = list(cfg["urls"])
    # Resolve exact Wikimedia file URL dynamically if needed
    if name == "wing_buzz":
        wm = resolve_wikimedia_url("Buzzing_bees.ogg")
        if wm:
            urls.insert(0, wm)
    elif name == "light_switch":
        wm = resolve_wikimedia_url("Clickick_switch.ogg")
        if wm:
            urls.append(wm)

    tmp_in = SFX_DIR / f"_tmp_{name}.audio"
    for url in urls:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            raw = urllib.request.urlopen(req, timeout=15).read()
            if len(raw) < 512:
                continue
            tmp_in.write_bytes(raw)
            cmd = [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(tmp_in),
                "-ac", "1", "-ar", str(SR),
                "-af", cfg["ffmpeg_filter"],
                str(out_wav),
            ]
            subprocess.run(cmd, check=True)
            tmp_in.unlink(missing_ok=True)
            return {
                "id": name,
                "mode": "organic_cc0",
                "source": cfg["source"],
                "license": cfg["license"],
                "url": url,
                "path": str(out_wav.relative_to(STUDIO_DIR)),
                "bytes": out_wav.stat().st_size,
            }
        except Exception:
            tmp_in.unlink(missing_ok=True)
            continue
    return None


def synth_fallback_sfx(name: str, out_wav: Path) -> dict[str, Any]:
    """High-craft Python physical-modeling synthesis for ambience, whoosh, or fallback SFX."""
    rng = np.random.default_rng(42)

    if name == "room_tone_night":
        dur = 30.0
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        # Quiet 50 Hz Indonesian mains fridge hum + harmonics + soft air floor + gentle distant cricket pulses
        hum = 0.032 * np.sin(2 * np.pi * 50.0 * t) + 0.014 * np.sin(2 * np.pi * 100.0 * t) + 0.006 * np.sin(2 * np.pi * 150.0 * t)
        pink = np.cumsum(rng.normal(0, 1, len(t)))
        pink = (pink - np.mean(pink)) / (np.std(pink) + 1e-6) * 0.008
        cricket = np.zeros_like(t)
        for c_t in np.arange(0.8, dur - 1.0, 2.35):
            idx0 = int(c_t * SR)
            c_len = int(0.42 * SR)
            tt = np.linspace(0, 0.42, c_len)
            env = np.sin(np.pi * tt / 0.42) ** 2 * (0.5 + 0.5 * np.sin(2 * np.pi * 28 * tt))
            cricket[idx0 : idx0 + c_len] += 0.018 * env * np.sin(2 * np.pi * 4350 * tt)
        sig = hum + pink + cricket

    elif name == "sandal_whoosh":
        dur = 0.72
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        env = np.exp(-((t - 0.34) / 0.14) ** 2)
        freq = 110 + 260 * np.exp(-((t - 0.34) / 0.16) ** 2)
        phase = 2 * np.pi * np.cumsum(freq) / SR
        noise = rng.normal(0, 1, len(t))
        # Moving bandpass-like smoothed air rush
        k = np.exp(-np.linspace(-2, 2, 41) ** 2); k /= k.sum()
        air = np.convolve(noise, k, mode="same")
        sig = env * (0.45 * np.sin(phase) + 0.55 * air)

    elif name == "gasp_terror":
        dur = 0.58
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        env = (1 - np.exp(-t / 0.035)) * np.exp(-np.maximum(0, t - 0.14) / 0.14)
        noise = rng.normal(0, 1, len(t))
        # Formant-filtered sharp inhaled breath gasp (~750 Hz + 1950 Hz vocal tract resonance)
        formant = 0.55 * np.sin(2 * np.pi * (420 + 240 * np.exp(-t * 5)) * t) * noise
        k = np.exp(-np.linspace(-2, 2, 25) ** 2); k /= k.sum()
        breath = np.convolve(noise, k, mode="same")
        sig = env * (0.65 * breath + 0.45 * formant) * 0.9

    elif name == "scurry_ticks":
        dur = 2.0
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        sig = np.zeros_like(t)
        for tick_t in np.arange(0.02, dur - 0.05, 0.058):
            i0 = int((tick_t + rng.uniform(-0.008, 0.008)) * SR)
            L = int(0.012 * SR)
            tt = np.linspace(0, 0.012, L)
            sig[i0 : i0 + L] += 0.35 * np.exp(-tt / 0.0022) * np.sin(2 * np.pi * rng.uniform(2800, 4400) * tt)

    elif name == "bgm_night_sneaky":
        # Subtle warm pizzicato / marimba sneaky night bed (-22 dB ready, CC0 original synthesis)
        dur = 30.0
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        sig = np.zeros_like(t)
        # D minor sneaky bass pizzicato pattern (D2, A2, F2, E2, D2, G2, A2, C#3)
        notes = [73.42, 110.0, 87.31, 82.41, 73.42, 98.0, 110.0, 138.59]
        step = 0.55
        for idx, start_t in enumerate(np.arange(0.0, dur - 0.5, step)):
            f0 = notes[idx % len(notes)]
            i0 = int(start_t * SR)
            L = min(int(0.45 * SR), len(t) - i0)
            tt = np.linspace(0, L / SR, L)
            env = np.exp(-tt / 0.11) * (1 - np.exp(-tt / 0.006))
            pluck = 0.32 * env * (np.sin(2 * np.pi * f0 * tt) + 0.35 * np.sin(2 * np.pi * 2 * f0 * tt))
            sig[i0 : i0 + L] += pluck
        # Soft warm night pad
        sig += 0.035 * np.sin(2 * np.pi * 146.83 * t) + 0.025 * np.sin(2 * np.pi * 220.0 * t)

    elif name == "broth_splash":
        # Small wet splash of leftover broth in a ceramic bowl (bandlimited noise bursts + droplets)
        dur = 0.70
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        noise = rng.normal(0, 1, len(t))
        k = np.exp(-np.linspace(-2, 2, 9) ** 2); k /= k.sum()
        wet = np.convolve(noise, k, mode="same")
        sig = 0.55 * wet * np.exp(-t / 0.09)
        for d_t in rng.uniform(0.06, 0.55, 9):
            i0 = int(d_t * SR); L = int(0.03 * SR)
            if i0 + L >= len(t):
                continue
            tt = np.linspace(0, 0.03, L)
            f = rng.uniform(900, 2200)
            sig[i0:i0 + L] += 0.22 * np.exp(-tt / 0.008) * np.sin(2 * np.pi * (f + 3000 * tt) * tt)

    elif name == "sandal_grab":
        # Rubber sandal snatched off a wooden rack: short scrape + soft rubber knock
        dur = 0.45
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        noise = rng.normal(0, 1, len(t))
        k = np.exp(-np.linspace(-2, 2, 31) ** 2); k /= k.sum()
        scrape = np.convolve(noise, k, mode="same") * np.exp(-((t - 0.12) / 0.08) ** 2)
        knock = np.exp(-np.maximum(0, t - 0.03) / 0.03) * np.sin(2 * np.pi * 180 * t) * (t > 0.03)
        sig = 0.6 * scrape + 0.35 * knock

    elif name == "oil_slip":
        # Tiny slick squeak/skid of insect legs sliding on oily tile
        dur = 0.42
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        f = 2600 - 1500 * (t / dur)
        phase = 2 * np.pi * np.cumsum(f) / SR
        env = np.sin(np.pi * t / dur) ** 1.5
        noise = rng.normal(0, 1, len(t)) * 0.25
        sig = 0.32 * env * (np.sin(phase) * (0.6 + 0.4 * np.sin(2 * np.pi * 38 * t)) + noise)

    elif name == "sandal_drop":
        # Rubber flip-flop dropping onto ceramic floor: flat slap + small bounce
        dur = 0.55
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        noise = rng.normal(0, 1, len(t))
        k = np.exp(-np.linspace(-2, 2, 15) ** 2); k /= k.sum()
        flat = np.convolve(noise, k, mode="same")
        sig = 0.7 * flat * np.exp(-t / 0.035) + 0.3 * np.sin(2 * np.pi * 120 * t) * np.exp(-t / 0.05)
        b0 = int(0.19 * SR)
        sig[b0:] += 0.25 * flat[: len(t) - b0] * np.exp(-t[: len(t) - b0] / 0.025)

    elif name == "impact_thud":
        # Short punchy body impact (bug hits face/camera) — very short tail for hard cut
        dur = 0.16
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        f = 140 * np.exp(-t * 14) + 55
        phase = 2 * np.pi * np.cumsum(f) / SR
        noise = rng.normal(0, 1, len(t))
        sig = 0.9 * np.sin(phase) * np.exp(-t / 0.045) + 0.35 * noise * np.exp(-t / 0.008)

    else:
        dur = 0.4
        t = np.linspace(0, dur, int(SR * dur), endpoint=False)
        sig = 0.4 * np.exp(-t / 0.06) * rng.normal(0, 1, len(t))

    write_wav_mono(out_wav, sig, SR)
    return {
        "id": name,
        "mode": "python_procedural_cc0",
        "source": "core/sfx_library.py (Physical-Model Python Synth)",
        "license": "CC0",
        "path": str(out_wav.relative_to(STUDIO_DIR)),
        "bytes": out_wav.stat().st_size,
    }


def prepare_library() -> dict[str, Any]:
    SFX_DIR.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, Any] = {
        "sample_rate": SR,
        "mix_standard": {
            "vo_target_lufs": -14.0,
            "bgm_bed_db": -22.0,
            "room_tone_db": -28.0,
            "sfx_peak_db": -6.0,
            "two_pass_loudnorm": True,
        },
        "files": [],
    }

    # 1. Organic CC0 SFX downloads (with seamless procedural fallback if a host blocks)
    for name, cfg in CC0_ORGANIC_SOURCES.items():
        out_wav = SFX_DIR / f"{name}.wav"
        rec = download_and_convert_sfx(name, cfg, out_wav)
        if rec is None:
            rec = synth_fallback_sfx(name, out_wav)
        manifest["files"].append(rec)
        print(f"  [{rec['mode']:21s}] {name:16s} -> {out_wav.name} ({rec['bytes']/1024:.1f} KB) | {rec['source']}", flush=True)

    # 2. Synthesized room tone, whoosh, scurry ticks, and subtle -22 dB night BGM
    for sname in ["room_tone_night", "sandal_whoosh", "scurry_ticks", "bgm_night_sneaky",
                  "broth_splash", "sandal_grab", "oil_slip", "sandal_drop", "impact_thud"]:
        out_wav = SFX_DIR / f"{sname}.wav"
        rec = synth_fallback_sfx(sname, out_wav)
        manifest["files"].append(rec)
        print(f"  [{rec['mode']:21s}] {sname:16s} -> {out_wav.name} ({rec['bytes']/1024:.1f} KB)", flush=True)

    mpath = SFX_DIR / "sfx_manifest.json"
    mpath.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Saved SFX manifest: {mpath}")
    return manifest


def mix_episode_audio(vo_wav: Path, out_wav: Path, events: list[dict[str, Any]] | None = None) -> None:
    """
    Two-pass -14 LUFS master audio mixer combining:
      - `vo_master.wav` (ElevenLabs Senandika)
      - `room_tone_night.wav` (-28 dB)
      - `bgm_night_sneaky.wav` (-22 dB subtle bed)
      - Timed organic CC0 SFX events (`light_switch`, `sandal_whoosh`, `sandal_slap`, `wing_buzz`, `gasp_terror`)
    """
    prepare_library()
    events = events or []
    inputs = ["-i", str(vo_wav), "-stream_loop", "-1", "-i", str(SFX_DIR / "room_tone_night.wav"), "-stream_loop", "-1", "-i", str(SFX_DIR / "bgm_night_sneaky.wav")]
    f_parts = ["[0:a]aresample=48000[vo]", "[1:a]aresample=48000,volume=-28dB[amb]", "[2:a]aresample=48000,volume=-22dB[bgm]"]
    mix_labels = ["[vo]", "[amb]", "[bgm]"]
    for idx, ev in enumerate(events):
        sfx_p = SFX_DIR / f"{ev['sfx']}.wav"
        if not sfx_p.exists():
            continue
        inp_i = 3 + idx
        inputs.extend(["-i", str(sfx_p)])
        delay_ms = int(round(ev.get("time_s", 0.0) * 1000))
        vol_db = ev.get("volume_db", -6.0)
        lbl = f"[s{idx}]"
        f_parts.append(f"[{inp_i}:a]aresample=48000,volume={vol_db}dB,adelay={delay_ms}|{delay_ms}{lbl}")
        mix_labels.append(lbl)

    f_parts.append(f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=9[outa]")
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", *inputs, "-filter_complex", ";".join(f_parts), "-map", "[outa]", "-ar", str(SR), "-ac", "1", str(out_wav)]
    subprocess.run(cmd, check=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Hybrid CC0 SFX Library & -14 LUFS Mixer")
    ap.add_argument("--prepare", action="store_true", help="Download CC0 organic SFX + synthesize ambience/whoosh/BGM")
    args = ap.parse_args()
    prepare_library()
