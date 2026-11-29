# PIPELINE SOP — JADI APA CODE-FIRST 3D STUDIO ENGINE (v5.0)

Dokumen ini adalah SOP produksi permanen **100% Code-First Cloud Sandbox** untuk channel **Jadi Apa** (**@jadiapa3d**) menggunakan **Three.js r186 + Playwright Headless Chromium + FFmpeg** (`EP001–EP100+`). Seluruh panduan artistik & teknis studio tersimpan modular di `03_pipeline/threejs_studio/` (`DIRECTOR.md`, `TECHNIQUE.md`, `STYLE.md`).

---

## 1. Arsitektur Modular Pipeline v5.0 (Zero Google Flow, Zero Blender)

```text
[1] VO Spec + ElevenLabs Senandika (eleven_v4 1-Take) + faster-whisper
      └──► vo_master.wav + vo_timing_manifest.json + subtitles.ass (MarginV=380)
[2] Code-First 3D Scene (Three.js r186, Tactile Matte Clay / Stylized Toy 3D)
      ├──► 03_pipeline/threejs_studio/core/camera_presets.js  (5 POV archetypes + shake/whip/tilt)
      ├──► 03_pipeline/threejs_studio/core/materials_clay.js  (CanvasTexture + procedural normals)
      ├──► 03_pipeline/threejs_studio/core/characters.js      (MasDimas, KecoakClay, props)
      └──► 04_episodes/<ep>/scene_<ep>.js                     (window.renderFrame(t) deterministik)
[3] HARD GATE 1 — Adaptive Multi-Keyframe Low-Res Studio Storyboard (--storyboard)
      ├──► storyboard_sheet_1.png, storyboard_sheet_2.png, ... (270×480/panel, maks 9 panel/lembar)
      ├──► style_frame_<ep>.png                                (1080×1920 penuh, cek shader/warna)
      └──► Automated Visual & Geometry Audit ──► STOP & TUNGGU "ACC STORYBOARD"
[4] Render Final Deterministik (--final, HANYA setelah ACC STORYBOARD)
      ├──► playwright-core Headless Chromium -> window.renderFrame(t) 1080×1920 @ 30fps
      └──► Direct pipe ke FFmpeg (tanpa tumpukan PNG di disk) -> video_only.mp4
[5] Procedural SFX & Audio Mastering (core/sfx_synth.py + core/mux.sh)
      └──► VO (-6 dB) + SFX (-10 dB) + BGM CC0 (-22 dB, ducking) -> two-pass -14 LUFS + burn subtitles.ass -> final_<ep>.mp4
```

### Modul Inti `03_pipeline/threejs_studio/`
- **`DIRECTOR.md` / `TECHNIQUE.md` / `STYLE.md`:** Pemisahan ketat antara penyutradaraan Micro-POV, arsitektur render deterministik Three.js r186 (`AgXToneMapping`, `SRGBColorSpace`, `Timer`, `HDRLoader`, `EffectComposer`, `CanvasTexture`), dan resep visual **Tactile Matte Clay / Stylized Toy 3D** (`MeshStandardMaterial` roughness `0.58–0.75`, pencahayaan 3 titik + rim light, bloom tipis, warna cerah kontras, Golden Hero Zone `y: 260–1250px`).
- **`core/camera_presets.js`:** 5 arketipe POV (`insect_ground`, `aerial_erratic`, `fluid_float`, `static_object_pov`, `human_first_person`) + PRNG deterministik (`mulberry32`), *easing*, *micro-shake*, *whip-pan*, *Dutch tilt*, dan proyeksi `worldToScreen()`.
- **`core/materials_clay.js`:** Generator `CanvasTexture` & normal-map prosedural (keramik bernat, noda minyak goreng *glossy*, kuah & mi instan, jam dinding `02:00`, kaus merah bata `#A62C2B` bertuliskan `"JADI APA"` + garis kuning, swap ekspresi wajah Mas Dimas `calm`/`shock`/`angry`/`terror` + mata berkedip).
- **`core/characters.js`:**
  - `buildMasDimas()`: Anggota badan kapsul membulat + sendi lengkap, tanpa kacamata, rambut hitam bervolume, kaus `"JADI APA"`, celana pendek gelap, telapak kaki nyeker (`100% barefoot`), soket tangan kiri/kanan bebas kliping untuk gelas & sandal hijau.
  - `buildKecoakClay()`: Cokelat karamel bersegmen, mata bulat, 2 antena depan lentur, 6 kaki, 2 antena sensor belakang (*cerci*), dan 2 sayap cokelat-amber semi-transparan berurat yang bisa membuka & mengepak + rig foreground FPV.
- **`core/render_frames.mjs`:** Runner Playwright Headless Chromium (`--use-gl=angle --use-angle=swiftshader --enable-webgl --ignore-gpu-blocklist` saat tanpa GPU fisik) dengan 2 mode: `--storyboard` dan `--final`.
- **`core/sfx_synth.py` & `core/mux.sh`:** Sintesis SFX prosedural berbasis numpy/scipy + mixing 3-layer (`VO -6 dB`, `SFX -10 dB`, `BGM -22 dB`), two-pass `loudnorm -14 LUFS`, dan burn-in `subtitles.ass` (`MarginV=380`).

---

## 2. Hard Gate 1 — Adaptive Multi-Keyframe Low-Res Studio Storyboard (WAJIB!)
1. Setiap episode WAJIB menjalankan `--storyboard` sebelum render video final:
   - Render seluruh beat & transisi gerak penting pada resolusi **`270×480` per panel**, ditata maksimal **9 panel (3×3) per lembar** (`storyboard_sheet_1.png`, `storyboard_sheet_2.png`, dst. — jumlah lembar adaptif tanpa batas kaku).
   - Setiap panel memuat header **`Shot | Timecode | Beat/Action`**, dan panel klimaks ending memuat **overlay simulasi kotak subtitle** (`MarginV=380`) untuk membuktikan wajah aman di Golden Hero Zone.
   - Render **1 `style_frame_<ep>.png` resolusi penuh (`1080×1920`)** untuk verifikasi shader, tekstur, pencahayaan, dan keterbacaan warna.
2. **Automated Visual & Geometry Audit:**
   - Cek nol frame hitam/kosong (kecuali *hard cut to black* di akhir), luminans & saturasi sehat (tidak pucat/gelap), kamera tidak menembus tembok/objek, tangan & properti tidak kliping/melayang, teks `"JADI APA"` terbaca tajam, serta wajah ending di dalam Golden Hero Zone `y: 260–1250px`.
3. **ATURAN KERAS:** Unggah `style_frame_<ep>.png` dan seluruh `storyboard_sheet_*.png` ke Google Drive `04_episodes/<ep>/`, commit & push kode ke `main`, lalu **STOP TOTAL** hingga user membalas **`ACC STORYBOARD`**.

---

## 3. Spesifikasi Render Final & Audio Mastering (Pasca `ACC STORYBOARD`)
- **Video:** `1080×1920` (9:16), **30 fps**, piping langsung `playwright-core` -> FFmpeg `libx264` (`-crf 18`, `-pix_fmt yuv420p`, `-movflags +faststart`), nol tumpukan PNG di disk.
- **VO Master:** ElevenLabs `Senandika` (`eleven_v4`, 1-Take) + `faster-whisper` (`condition_on_previous_text=False`). **Dilarang regenerasi VO** yang sudah terverifikasi.
- **Audio Mix:** VO `-6 dB`, SFX prosedural `-10 dB`, BGM CC0 `-22 dB` (auto-ducking), two-pass `loudnorm -14 LUFS` / True Peak `≤ -1.2 dBTP`, AAC 192–256 kbps @ 48 kHz stereo.
- **Subtitle `.ass`:** `PlayResX: 1080`, `PlayResY: 1920`, `MarginL/R: 95`, `MarginV: 380`, Bold `56pt`, `Outline=5`, karaoke bawah tanpa *top badge* kuning ganda.

---

## 4. Referensi Teknis Terpasang di Repo
- `skills/threejs-skills/` — Referensi resmi API Three.js r186 (`AgXToneMapping`, `SRGBColorSpace`, `Timer`, `HDRLoader`, `EffectComposer`, `CanvasTexture`, lighting, materials, postprocessing).
- Pola arsitektur render deterministik & pemisahan `DIRECTOR.md` / `TECHNIQUE.md` / `STYLE.md` diadopsi dari `lemo-opuscar`, serta generator tekstur/normal prosedural diadopsi dari `koi-pond-garden` (hanya kode & dokumentasi ringan, nol file media berat eksternal di Git).
