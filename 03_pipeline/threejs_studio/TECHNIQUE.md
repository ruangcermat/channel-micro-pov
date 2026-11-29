# TECHNIQUE.md — Arsitektur Render Deterministik Three.js r186 + Playwright + FFmpeg

Dokumen teknis mesin produksi **Pipeline v5.0** di `03_pipeline/threejs_studio/`. Mengadopsi pola deterministik berbasis waktu (`window.renderFrame(t)`) dan arsitektur modular tanpa ketergantungan Blender maupun AI Video Generator.

---

## 1. Stack & API Three.js r186 Wajib
- **Runtime:** Node.js 20+ (ESM `"type": "module"`), `three@0.186.0`, `playwright-core` + Chromium Headless, `ffmpeg`, Python 3.12 (`numpy`, `scipy`) untuk sintesis SFX prosedural.
- **Standar API Three.js r186 (lihat `skills/threejs-skills/`):**
  - `renderer.toneMapping = THREE.AgXToneMapping`
  - `renderer.outputColorSpace = THREE.SRGBColorSpace`
  - `texture.colorSpace = THREE.SRGBColorSpace` (untuk albedo/emissive `CanvasTexture`) & `THREE.NoColorSpace` (untuk normal/roughness maps)
  - `THREE.Timer` (bukan `Clock` lawas; untuk mode interaktif opsional, sementara render frame offline selalu deterministik memakai argumen `t`)
  - `HDRLoader` (`three/addons/loaders/HDRLoader.js`) / procedural `PMREMGenerator` studio room environment untuk pantulan realistis lembut
  - `EffectComposer` + `RenderPass` + `UnrealBloomPass` + `OutputPass` (urutan wajib r186: `RenderPass` -> linear effects -> `OutputPass` paling akhir agar `AgXToneMapping` + `SRGBColorSpace` dieksekusi tepat 1×)

## 2. Kontrak Halaman Episode (`index.html` / `scene_<ep>.js`)
Setiap episode mengekspos kontrak deterministik global di `window`:

```js
window.EPISODE_META = {
  id: 'ep001',
  duration: 41.28,
  fps: 30,
  styleFrameTime: 11.2,
  storyboardKeyframes: [
    { t: 0.9, shot: 'S01', label: '02:00 Dim + Hand to Switch', subtitleSim: null },
    // ... sebanyak beat yang dibutuhkan
  ]
};
window.READY = true;
window.renderFrame = (t) => { /* render deterministik murni pada detik t */ };
window.auditFrame = (t) => ({ /* metrik geometri, kamera, wajah Golden Hero Zone, kliping */ });
window.getEvents = () => [ /* event cue untuk sfx_synth.py */ ];
```

**Aturan Determinisme Ketat:**
- Dilarang memakai `Date.now()`, `performance.now()`, atau `Math.random()` tak ber-seed. Gunakan `mulberry32(seed)` / `hash1D(n)` dari `core/camera_presets.js`.
- Tidak ada state yang bergantung pada frame sebelumnya — `window.renderFrame(26.5)` harus menghasilkan piksel yang 100% identik baik dipanggil pertama kali maupun setelah 1.000 frame.

## 3. WebGL Headless di Cloud Sandbox (Tanpa GPU Fisik)
Playwright Chromium diluncurkan dengan flag WebGL software ANGLE SwiftShader yang stabil + deteksi `webglcontextlost`:
```text
--no-sandbox
--disable-setuid-sandbox
--use-gl=angle
--use-angle=swiftshader
--enable-webgl
--ignore-gpu-blocklist
--force-color-profile=srgb
--font-render-hinting=none
```
Server HTTP lokal di `core/render_frames.mjs` melayani langsung `node_modules/three/` dan seluruh folder repo agar 100% bebas CDN eksternal dan anti-flaky.

## 4. Dua Mode Render (`core/render_frames.mjs`)
1. **`--storyboard` (Hard Gate 1 — Cepat & Low-Res):**
   - Render `style_frame_<ep>.png` pada `1080×1920` (1 frame hero).
   - Render seluruh daftar `storyboardKeyframes` pada `270×480` per panel.
   - Rakit maksimal **9 panel (`3×3`) per lembar** (`storyboard_sheet_1.png`, `storyboard_sheet_2.png`, ...) dengan header `Shot | Timecode | Beat/Action` dan overlay simulasi kotak subtitle pada panel bertanda `subtitleSim`.
   - Jalankan **Automated Visual & Geometry Audit**:
     * Mean luminance & dark-frame check (tolak frame hitam tak disengaja `< 12/255`).
     * Color vibrancy / saturation check (hindari gambar pucat/tercuci).
     * Geometry audit via `window.auditFrame(t)`: clearance kamera dari dinding/mangkok, jarak tangan-properti (`< 0.08m` saat digenggam, nol penetrasi torso), koordinat proyeksi layar wajah `MasDimas` berada dalam Golden Hero Zone `y: 260–1250px` dan di atas subtitle `MarginV=380`.
2. **`--final` (Hanya Pasca `ACC STORYBOARD`):**
   - Viewport `1080×1920`, loop deterministik `frame = 0 .. Math.round(duration * 30) - 1`, `t = frame / 30`.
   - Tangkap screenshot JPEG kualitas tinggi (`quality: 95`) dan pipe langsung ke `ffmpeg -f image2pipe -framerate 30 -c:v mjpeg -i - -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p video_only.mp4` — **0 file PNG menumpuk di disk**.

## 5. Audio Mastering & Burn-In Subtitle (`core/sfx_synth.py` + `core/mux.sh`)
- **`core/sfx_synth.py`**: Sintesis prosedural 48 kHz stereo (saklar klik, dengung neon, kaki kecoak, ayunan sandal, angin *cerci*, cipratan mi, selip minyak, kepakan sayap, nosedive rush, sandal jatuh).
- **`core/mux.sh`**: Mix VO (`-6 dB`) + SFX (`-10 dB`) + BGM CC0 (`-22 dB`, *sidechain ducking*), normalisasi **two-pass `loudnorm -14 LUFS`** (`TP -1.2 dBTP`), dan burn-in **`subtitles.ass`** (`MarginV=380`) menjadi `final_<ep>.mp4`.
