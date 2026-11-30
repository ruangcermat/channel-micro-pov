# AGENT_HANDOFF.md — Panduan Portabel Channel Micro-POV "Jadi Apa" (`@jadiapa3d`)

Dokumen ini **100% agent-agnostic** (siap langsung dilanjutkan oleh Opus 5.5, Gemini, atau agen/akun Google baru tanpa kehilangan konteks). Bacalah dokumen ini + `01_brain/CHANNEL_BIBLE.md` + `03_pipeline/threejs_studio/DIRECTOR.md` sebelum mengeksekusi tugas apa pun.

---

## 1. Arsitektur Resmi Permanen — Pipeline v5.1 (Lightweight Asset-First Three.js Studio)
- **Mesin Visual (100% Cloud Sandbox Linux):** **Three.js r186** (`AgXToneMapping`, `SRGBColorSpace`, `Timer`, `HDRLoader`, `EffectComposer`, `CanvasTexture`) + **Playwright Headless Chromium** (`playwright-core`) + **FFmpeg** (`image2pipe` -> H.264 `1080×1920 @ 30fps`, nol tumpukan PNG di disk).
- **BUKAN Blender Render & BUKAN AI Video Generator:** Blender 5.x hanya dipakai satu kali offline untuk konversi aset `.blend`/`.fbx` -> `.glb`. Seluruh rendering frame dan animasi berjalan 100% di Three.js r186.
- **Prinsip Asset-First Multi-Sumber (Gratis CC0, Tanpa Login):**
  - Cari & unduh dulu aset gratis CC0 dari multi-sumber (**Poly Haven API**, **Kenney.nl**, **Quaternius**, **OpenGameArt**, **Wikimedia Commons**, dan **MPFB2/MakeHuman** untuk manusia) via `03_pipeline/threejs_studio/core/asset_fetcher.py`.
  - Seluruh aset lintas sumber WAJIB disatukan tampilannya ke **Stylized Semi-Matte** (`roughness 0.55–0.75`, bola mata/kaca tetap glossy) melalui `03_pipeline/threejs_studio/core/material_unifier.js` (`unifyMaterial()`).
  - Buat prosedural lewat kode HANYA jika aset tidak ditemukan di sumber CC0 tanpa login (mis. `KecoakClay`, `SandalIjo`, bercak minyak goreng, kuah mi instan, spons, efek pita angin *cerci*).
- **Lived-In World & Pencahayaan Ringan:** Setiap ruangan wajib terasa hidup (~12–18 properti pendukung CC0 di pinggir ruangan tanpa menghalangi kamera) di bawah **1 HDRI 1K + 1 Key Light + 1 Rim Light + Soft Face Bounce Fill + `AgXToneMapping`**.

---

## 2. Lokasi Exact Aset Reusable & VO Cache (WAJIB DIPATUHI!)

### A. Reusable Studio Engine & Assets (`03_pipeline/threejs_studio/`)
| Komponen | Path di Repo | Catatan Teknis |
| :--- | :--- | :--- |
| **Mas Dimas Master GLB** | `03_pipeline/threejs_studio/assets/mas_dimas/mas_dimas.glb` | **23,379 tris**, **5.21 MB**, **163 bones**, **52 Apple ARKit `morphTargets`** (sinkron pada `Kid_body`, `Human.eyebrow001`, `Human.eyelashes01.001`), tekstur `≤1024px`, rambut matte `roughness=0.85`, nol kacamata, kaus merah bata `"JADI APA"` + garis kuning, nyeker. Backup di Google Drive `02_assets/models_3d/mas_dimas.glb`. |
| **Mas Dimas Controller** | `03_pipeline/threejs_studio/core/mas_dimas_glb.js` | `loadMasDimasGLB()`, `setMasDimasGLBExpression()` (`calm`/`shock`/`angry`/`terror` via ARKit morphs + retraksi lidah), `setMasDimasGLBPose()` (bahu terdistribusi anti-glitch ketiak), dan **`attachSandalToRightHand()`** (grip telapak tangan `hand_socket_R`). |
| **Set Dapur Kosan Reusable** | `03_pipeline/threejs_studio/core/sets/kitchen_kosan.js` | `buildKosanKitchenSet(scene, renderer)` + `setLightState(0..1)`. Lengkap dengan wastafel stainless berisi mangkok mi instan, dinding keramik putih bernat + noda minyak kuning glossy + rak piring gantung logam bercelah gelap `2.4 cm`, lantai keramik kosan, pintu kamar kayu tertutup, saklar Broco, jam `02:00`, rak sandal rendah, & 19+ properti CC0. |
| **Karakter & Properti Prosedural** | `03_pipeline/threejs_studio/core/characters.js` | `buildKecoakClay()`, `updateKecoakClay()`, `buildCockroachPovRig()`, `updateCockroachPovRig()`, `buildSandalHijau()`, `buildGelasKosong()`. |
| **Multi-Source Asset Fetcher** | `03_pipeline/threejs_studio/core/asset_fetcher.py` | Pengunduh otomatis Poly Haven + Kenney.nl + Quaternius CC0 + downscaler tekstur (`≤512px` prop, `≤1024px` permukaan). Katalog lengkap di `02_assets/asset_catalog.json`. |
| **Material Unifier & Box3 Grounding** | `03_pipeline/threejs_studio/core/material_unifier.js` | `unifyMaterial(root, opts)` & `fitAndGroundProp(obj, opts)`. |
| **Hybrid Audio & SFX Library** | `03_pipeline/threejs_studio/core/sfx_library.py` | 3 SFX organik CC0 (OpenGameArt/Wikimedia) + 5 sintesis Python (`assets/sfx_cc0/`) siap mix two-pass `-14 LUFS` (`BGM -22 dB`). |
| **Pro Storyboard Renderer** | `03_pipeline/threejs_studio/core/render_pro_storyboard.mjs` | Render adaptif `270×480` per panel, maks 6–8 panel per sheet dengan kartu info produksi lengkap (`PANEL/SCENE/TIME`, `VO`, `ACTION & POSE`, `CAMERA`, `AUDIO`), simulasi subtitle `MarginV=380`, dan self-audit otomatis. |

### B. VO Cache EP001 (DILARANG REGENERASI VO!)
- **Lokasi Lokal & Google Drive (`04_episodes/ep001_kecoak_dapur/`):**
  - `vo_master.wav` (ElevenLabs **`Senandika`**, `voice_id: eESTQeTcGUli0jYysKtx`, `eleven_v4`, 1-Take, `41.28s`, lulus QC `faster-whisper`)
  - `vo_timing_manifest.json` (timestamp exact segmen & word-level untuk sinkronisasi 100% koreografi)
  - `subtitles.ass` (`MarginV=420`, karaoke bawah, nol *top badge* kuning)
- **ATURAN KERAS:** WAJIB memakai cache VO `Senandika` yang sudah ada. **JANGAN PERNAH regenerasi VO** saat membangun atau merevisi visual!

---

## 3. Aturan Wajib Produksi (Non-Negotiable Rules)
1. **Anti-Clipping & Hand Socket:**
   - Semua benda pegangan (sandal/gelas) WAJIB di-*parent* ke `hand_socket_R` (`wrist.R`, sisi dalam telapak tangan `-X`) atau `hand_socket_L` (`wrist.L`) memakai helper terverifikasi (`attachSandalToRightHand`).
   - Semua kaki karakter & properti lantai/meja WAJIB menapak eksak via `Box3` (`minY = 0.000` atau `counterY`).
2. **Aturan Mixamo Reminder (`MIXAMO REMINDER`):**
   - Gerakan dasar (berdiri, menoleh, membungkuk, ayun tangan, ambil sandal, ekspresi wajah) gunakan animasi tulang kode + 52 ARKit morphs (atau Quaternius CC0).
   - Jika episode membutuhkan gerakan manusia kompleks (berlari, jatuh, terpeleset, melompat, menari, dll.), agen WAJIB mencantumkan bagian **`MIXAMO REMINDER`** di laporan storyboard dengan nama klip gratis Mixamo (*FBX without Skin, 30 fps*) untuk diunduh user ke `02_assets/animations/`.
3. **Safe-Zone Short-Form (TikTok / Shorts / Reels) & Subtitle `MarginV=420`:**
   - Seluruh objek kunci (wajah karakter, tubuh & *cerci* kecoak di cutaway, prop penting) WAJIB berada di dalam **Safe Hero Zone (`x: 80–880px, y: 260–1300px`)** — bebas dari **22% zona caption bawah (`y > 1500px`)** dan **16% zona tombol kanan (`x > 907px`)**.
   - Posisi subtitle karaoke resmi adalah **`MarginV=420`** (aman tepat di atas 22% caption UI dan di bawah subjek `y ≤ 1300px`).
   - Pada adegan True FPV darat/memanjat, ujung antena & 2 kaki depan beruas wajib naik cukup tinggi ke area aman agar tetap terbaca walau 22% terbawah tertutup UI.
4. **Hard Gate 1 — Adaptive Pro Storyboard Gate & In-Action Rule:**
   - **In-Action Storyboard Rule (Permanen EP002+):** Untuk seluruh episode EP002+, setiap panel storyboard WAJIB menangkap momen **in-action / puncak kontak aksi** (misal jari benar-benar sedang menyentuh saklar, tangan sedang menggenggam prop, atau momen tumbukan), bukan frame tanggung sebelum/sesudah aksi, agar logika gerakan langsung terverifikasi dari gambar diam.
   - Sebelum render video final `1080×1920 @ 30fps`, WAJIB render **Storyboard Profesional Low-Res (`270×480` per panel, 6–8 panel/sheet, jumlah panel adaptif tanpa batas kaku)** lengkap dengan kartu info produksi + **overlay simulasi UI Short-Form (`22% bawah`, `16% kanan`, `Safe Hero Zone`, & kotak subtitle `MarginV=420`)** pada panel kunci & klimaks.
   - **DILARANG KERAS** menjalankan render video final `--final` sebelum user membalas secara eksplisit: **`ACC STORYBOARD`**.
5. **Keamanan & Rahasia:**
   - DILARANG keras menulis atau men-commit token rahasia (`HF_TOKEN`, API key ElevenLabs, dll.) ke file mana pun di repo GitHub.

---

## 4. Status Terkini Proyek & Backlog
- **Episode Aktif:** `EP001 — Tragedi Wastafel Jam 2 Pagi` (`04_episodes/ep001_kecoak_dapur/`)
  - ✅ VO `Senandika` 1-Take (`41.28s`) + `vo_timing_manifest.json` + `subtitles.ass` (`MarginV=420`) terkunci.
  - ✅ Karakter `mas_dimas.glb` (`23.4K` tris, 52 ARKit morphs, grip telapak tangan `hand_socket_R`) resmi **ACC**.
  - ✅ Set dapur kosan reusable `core/sets/kitchen_kosan.js` (wastafel stainless + mangkok mi + sisa bumbu/minyak dinding mangkok + `KecoakClay`, dinding keramik + noda minyak + rak piring gantung, lantai keramik, pintu kayu + saklar Broco + jam `02:00` + rak sandal) resmi **ACC**.
  - ✅ Storyboard ACC + Render Final `1080×1920 @ 30fps` (`final_ep001.mp4`, 4-layer audio `-14 LUFS`, burn-in `subtitles.ass` `MarginV=420`).
- **Backlog Minor (Pasca-EP001):**
  - Polesan ekstra siluet/helai rambut `Mas Dimas` (`Human.short01`) — simpan untuk iterasi setelah EP001 tayang, JANGAN ubah model saat EP001 masih tahap storyboard/render.
