#!/usr/bin/env python3
"""
core/sfx_synth.py
Procedural 48 kHz stereo SFX synthesizer for Pipeline v5.0 (Code-First Three.js Studio).
Generates crisp tactile foley synced deterministically to episode event timestamps
(light switch click, neon buzz, cockroach skitter, sandal whoosh, bullet-time wind,
wet noodle bowl splash, glossy oil slip, buzzing wing flutter, nosedive rush, sandal drop).

Usage (after ACC STORYBOARD):
  python3 03_pipeline/threejs_studio/core/sfx_synth.py \
      --events 04_episodes/ep001_kecoak_dapur/out/sfx_events.json \
      --duration 41.28 \
      --out 04_episodes/ep001_kecoak_dapur/out/sfx_track.wav
"""
import argparse
import json
import math
import struct
import wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000


def _t(dur: float) -> np.ndarray:
    return np.arange(int(round(dur * SR)), dtype=np.float64) / SR


def _env_exp(dur: float, tau: float) -> np.ndarray:
    return np.exp(-_t(dur) / max(tau, 1e-5))


def _bp(x: np.ndarray, lo: float, hi: float, order: int = 2) -> np.ndarray:
    lo = max(20.0, min(lo, SR * 0.45))
    hi = max(lo + 40.0, min(hi, SR * 0.48))
    return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x)


def _lp(x: np.ndarray, freq: float, order: int = 2) -> np.ndarray:
    freq = max(30.0, min(freq, SR * 0.48))
    return sosfilt(butter(order, freq, "low", fs=SR, output="sos"), x)


def _hp(x: np.ndarray, freq: float, order: int = 2) -> np.ndarray:
    freq = max(20.0, min(freq, SR * 0.45))
    return sosfilt(butter(order, freq, "high", fs=SR, output="sos"), x)


def _norm(x: np.ndarray, peak: float = 0.95) -> np.ndarray:
    m = np.max(np.abs(x))
    return (x * (peak / m)) if m > 1e-9 else x


def sfx_switch_click(rng: np.random.Generator) -> np.ndarray:
    """Crisp Broco plastic wall switch snap."""
    d = 0.08
    tt = _t(d)
    snap1 = _hp(rng.standard_normal(len(tt)), 2400) * _env_exp(d, 0.0025)
    body = (
        0.7 * np.sin(2 * np.pi * 2400 * tt) * _env_exp(d, 0.009)
        + 0.45 * np.sin(2 * np.pi * 4300 * tt) * _env_exp(d, 0.006)
        + 0.4 * np.sin(2 * np.pi * 320 * tt) * _env_exp(d, 0.014)
    )
    return _norm(snap1 * 0.9 + body, 0.95)


def sfx_neon_hum(dur: float, rng: np.random.Generator) -> np.ndarray:
    """Fluorescent tube starter ping + subtle 100Hz ballast hum."""
    tt = _t(dur)
    ping = np.sin(2 * np.pi * 1680 * tt) * _env_exp(dur, 0.05) * 0.5
    hum = (
        0.35 * np.sin(2 * np.pi * 100 * tt)
        + 0.18 * np.sin(2 * np.pi * 200 * tt)
        + 0.08 * _bp(rng.standard_normal(len(tt)), 2200, 4800)
    )
    fade = np.minimum(1.0, tt / 0.12) * np.minimum(1.0, (dur - tt) / 0.25)
    return _norm((ping + hum * 0.25) * fade, 0.35)


def sfx_sandal_whoosh(dur: float, rng: np.random.Generator, low_pitch: bool = False) -> np.ndarray:
    """Air swipe from swinging rubber flip-flop (supports bullet-time slow pitch)."""
    n = rng.standard_normal(int(round(dur * SR)))
    tt = _t(dur)
    out = np.zeros_like(n)
    step = 480
    base_f = 220.0 if low_pitch else 520.0
    span_f = 900.0 if low_pitch else 2400.0
    for i in range(0, len(n), step):
        hi = min(len(n), i + step)
        f = base_f + span_f * math.sin(math.pi * i / max(1, len(n)))
        seg = _bp(n[max(0, i - 1600):hi], f * 0.65, f * 1.45)[-(hi - i):]
        out[i:hi] = seg
    env = np.sin(np.pi * tt / dur) ** 1.6
    return _norm(out * env, 0.9)


def sfx_wet_smack(rng: np.random.Generator) -> np.ndarray:
    """Rubber sandal slamming into instant noodle bowl + wet broth splash."""
    d = 0.55
    tt = _t(d)
    thump = np.sin(2 * np.pi * 95 * tt * (1.0 - 0.5 * tt)) * _env_exp(d, 0.055)
    slap = _bp(rng.standard_normal(len(tt)), 450, 2200) * _env_exp(d, 0.025)
    splash = _bp(rng.standard_normal(len(tt)), 1600, 6200) * np.exp(-np.maximum(0, tt - 0.02) / 0.14)
    return _norm(thump * 0.95 + slap * 0.85 + splash * 0.65, 0.98)


def sfx_skitter(dur: float, rng: np.random.Generator, rate_hz: float = 28.0) -> np.ndarray:
    """Rapid tactile insect footsteps climbing ceramic wall."""
    n = int(round(dur * SR))
    out = np.zeros(n, dtype=np.float64)
    t_cur = 0.0
    while t_cur < dur - 0.03:
        idx = int(t_cur * SR)
        cd = 0.022
        ct = _t(cd)
        tick = _hp(rng.standard_normal(len(ct)), 3200) * _env_exp(cd, 0.0025)
        tick += 0.45 * np.sin(2 * np.pi * (3800 + rng.uniform(-600, 900)) * ct) * _env_exp(cd, 0.003)
        end = min(n, idx + len(tick))
        out[idx:end] += tick[: end - idx] * rng.uniform(0.6, 1.0)
        t_cur += (1.0 / rate_hz) * rng.uniform(0.75, 1.25)
    return _norm(out, 0.72)


def sfx_oil_slip(dur: float, rng: np.random.Generator) -> np.ndarray:
    """Comic wet squeak + frantic sliding skid on cooking oil."""
    tt = _t(dur)
    f_sweep = 950 + 550 * np.sin(2 * np.pi * 6.5 * tt) - 350 * (tt / dur)
    squeak = np.sin(2 * np.pi * np.cumsum(f_sweep) / SR) * (0.5 + 0.5 * np.sin(2 * np.pi * 14 * tt))
    wet = _bp(rng.standard_normal(len(tt)), 1200, 4200) * 0.45
    env = np.sin(np.pi * tt / dur) ** 0.7
    return _norm((squeak * 0.65 + wet) * env, 0.85)


def sfx_wing_buzz(dur: float, rng: np.random.Generator, intensity: float = 1.0) -> np.ndarray:
    """Fierce fluttering cockroach wing buzz (modulated saw + filtered flutter)."""
    tt = _t(dur)
    f0 = 78.0 + 18.0 * np.sin(2 * np.pi * 3.2 * tt)
    phase = np.cumsum(f0) / SR
    saw = 2.0 * (phase % 1.0) - 1.0
    buzz = _bp(saw, 140, 2600, order=2) * (0.65 + 0.35 * np.sin(2 * np.pi * 42 * tt))
    air = _bp(rng.standard_normal(len(tt)), 600, 3200) * 0.32
    fade = np.minimum(1.0, tt / 0.12) * np.minimum(1.0, (dur - tt) / 0.15)
    return _norm((buzz + air) * fade, 0.88 * intensity)


def sfx_sandal_drop(rng: np.random.Generator) -> np.ndarray:
    """Rubber flip-flop bouncing on ceramic floor."""
    d = 0.45
    out = np.zeros(int(round(d * SR)), dtype=np.float64)
    for delay, gain in [(0.0, 1.0), (0.14, 0.45), (0.24, 0.22)]:
        cd = 0.08
        ct = _t(cd)
        th = (
            np.sin(2 * np.pi * 165 * ct) * _env_exp(cd, 0.018)
            + _bp(rng.standard_normal(len(ct)), 600, 2800) * _env_exp(cd, 0.008) * 0.65
        )
        s = int(delay * SR)
        e = min(len(out), s + len(th))
        out[s:e] += th[: e - s] * gain
    return _norm(out, 0.82)


def sfx_hard_cut_hit(rng: np.random.Generator) -> np.ndarray:
    """Punchy comedic hard-cut impact sting."""
    d = 0.18
    tt = _t(d)
    hit = np.sin(2 * np.pi * 62 * tt) * _env_exp(d, 0.04) + _lp(rng.standard_normal(len(tt)), 900) * _env_exp(d, 0.025)
    return _norm(hit, 0.92)


def add_stereo(buf: np.ndarray, mono: np.ndarray, at_sec: float, gain: float = 1.0, pan: float = 0.0) -> None:
    s = int(round(at_sec * SR))
    if s >= len(buf) or s + len(mono) <= 0:
        return
    if s < 0:
        mono = mono[-s:]
        s = 0
    e = min(len(buf), s + len(mono))
    l_gain = math.cos((pan + 1.0) * math.pi / 4.0) * 1.4142
    r_gain = math.sin((pan + 1.0) * math.pi / 4.0) * 1.4142
    seg = mono[: e - s] * gain
    buf[s:e, 0] += seg * l_gain
    buf[s:e, 1] += seg * r_gain


def default_ep001_events() -> list:
    return [
        {"t": 1.60, "type": "switch_click", "gain": 0.95, "pan": 0.25},
        {"t": 1.62, "type": "neon_hum", "dur": 4.8, "gain": 0.22, "pan": 0.0},
        {"t": 8.95, "type": "sandal_whoosh", "dur": 0.35, "gain": 0.65, "pan": 0.3},
        {"t": 12.10, "type": "sandal_whoosh_slow", "dur": 1.9, "gain": 0.78, "pan": 0.0},
        {"t": 14.70, "type": "wet_smack", "gain": 1.0, "pan": -0.1},
        {"t": 15.10, "type": "skitter", "dur": 5.5, "gain": 0.75, "pan": 0.0},
        {"t": 22.80, "type": "oil_slip", "dur": 2.3, "gain": 0.82, "pan": 0.0},
        {"t": 25.80, "type": "sandal_whoosh", "dur": 0.55, "gain": 0.75, "pan": 0.0},
        {"t": 30.65, "type": "wing_buzz", "dur": 4.7, "gain": 0.85, "pan": 0.0},
        {"t": 35.45, "type": "wing_buzz", "dur": 5.4, "gain": 0.92, "pan": 0.0},
        {"t": 37.90, "type": "sandal_drop", "gain": 0.72, "pan": 0.2},
        {"t": 41.12, "type": "hard_cut_hit", "gain": 0.9, "pan": 0.0},
    ]


def synthesize_track(events: list, duration: float, out_path: Path) -> None:
    rng = np.random.default_rng(202605)
    buf = np.zeros((int(round(duration * SR)), 2), dtype=np.float64)

    for ev in events:
        t0 = float(ev.get("t", 0.0))
        et = ev.get("type", "")
        gain = float(ev.get("gain", 0.8))
        pan = float(ev.get("pan", 0.0))
        dur = float(ev.get("dur", 0.5))

        if et == "switch_click":
            w = sfx_switch_click(rng)
        elif et == "neon_hum":
            w = sfx_neon_hum(dur, rng)
        elif et == "sandal_whoosh":
            w = sfx_sandal_whoosh(dur, rng, low_pitch=False)
        elif et == "sandal_whoosh_slow":
            w = sfx_sandal_whoosh(dur, rng, low_pitch=True)
        elif et == "wet_smack":
            w = sfx_wet_smack(rng)
        elif et == "skitter":
            w = sfx_skitter(dur, rng)
        elif et == "oil_slip":
            w = sfx_oil_slip(dur, rng)
        elif et == "wing_buzz":
            w = sfx_wing_buzz(dur, rng)
        elif et == "sandal_drop":
            w = sfx_sandal_drop(rng)
        elif et == "hard_cut_hit":
            w = sfx_hard_cut_hit(rng)
        else:
            continue
        add_stereo(buf, w, t0, gain=gain, pan=pan)

    # Soft peak safety limit
    peak = np.max(np.abs(buf))
    if peak > 0.92:
        buf *= 0.92 / peak

    pcm16 = np.clip(buf * 32767.0, -32768, 32767).astype(np.int16)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm16.tobytes())
    print(f"[sfx_synth] Wrote {out_path} ({duration:.2f}s @ {SR}Hz stereo, {len(events)} events)")


def main() -> None:
    p = argparse.ArgumentParser(description="Synthesize procedural SFX WAV track for Jadi Apa v5.0")
    p.add_argument("--events", type=str, default="", help="Optional JSON file of SFX event cues")
    p.add_argument("--duration", type=float, default=41.28, help="Total duration in seconds")
    p.add_argument("--out", type=str, required=True, help="Output stereo WAV path")
    args = p.parse_args()

    if args.events and Path(args.events).exists():
        events = json.loads(Path(args.events).read_text(encoding="utf-8"))
    else:
        events = default_ep001_events()

    synthesize_track(events, args.duration, Path(args.out))


if __name__ == "__main__":
    main()
