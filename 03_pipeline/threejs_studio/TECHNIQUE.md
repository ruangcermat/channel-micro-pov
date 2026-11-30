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

## 4. Dua Mode Render (`core/render_pro_storyboard.mjs` & `core/render_frames.mjs`)
1. **Hard Gate 1 — Adaptive Pro Low-Res Storyboard (`core/render_pro_storyboard.mjs`):**
   - Render seluruh daftar `storyboardKeyframes` (adaptif tanpa batas kaku, mis. 20–30+ panel) pada **`270×480`** per panel.
   - Rakit **6–8 panel per lembar** (`storyboard_sheet_1.png`, `storyboard_sheet_2.png`, ...) dengan **Kartu Info Produksi Profesional** di setiap panel (`PANEL #XX | SCENE XX | 00:XX.Xs`, `VO`, `ACTION & POSE`, `CAMERA`, `AUDIO`) dan overlay simulasi **Subtitle Safe-Zone (`MarginV=380`)** pada dialog penting & klimaks ending.
   - Jalankan **Self-Audit Anti-Clipping, Black-Frame Check & Mixamo Reminder**: cek mean luminance (`>= 12/255` kecuali cut-to-black), jarak tangan-properti (`hand_socket_R`), grounding `Box3`, dan posisi wajah di Golden Hero Zone (`y: 260–1250px`).
2. **`--final` (Hanya Pasca `ACC STORYBOARD`):**
   - Viewport `1080×1920`, loop deterministik `frame = 0 .. Math.round(duration * 30) - 1`, `t = frame / 30`.
   - Pipe langsung ke `ffmpeg -f image2pipe -framerate 30 -c:v mjpeg -i - -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p video_only.mp4` — **0 file PNG menumpuk di disk**.

## 5. Hybrid Audio Mastering & Burn-In Subtitle (`core/sfx_library.py` + `core/mux.sh`)
- **`core/sfx_library.py`**: Mengunduh SFX organik gratis CC0 (OpenGameArt/Wikimedia: saklar, tamparan sandal, dengung sayap) + sintesis Python physical-model (room tone malam, whoosh, scurry, gasp, BGM bed `-22 dB`).
- **`core/mux.sh`**: Mix VO `Senandika` (`vo_master.wav`, `-6 dB`) + Hybrid SFX (`-10 dB`) + BGM CC0 (`-22 dB`, *sidechain ducking*), normalisasi **two-pass `loudnorm -14 LUFS`** (`TP -1.2 dBTP`), dan burn-in **`subtitles.ass`** (`MarginV=380`) menjadi `final_<ep>.mp4`.
