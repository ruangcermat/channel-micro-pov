# CHANNEL BIBLE — JADI APA (LIGHTWEIGHT ASSET-FIRST THREE.JS STUDIO, v5.1)

## 1. Identitas & Konsep Inti (RESMI DIKUNCI — v5.1)
- **Nama Channel:** **Jadi Apa** (handle cadangan: **@jadiapa3d**)
- **Pipeline Resmi Permanen:** **Pipeline v5.1 — Lightweight Asset-First Three.js Studio (Three.js r186 + Playwright Headless Chromium + FFmpeg)** yang berjalan 100% di cloud sandbox Antigravity Remote (nol render Blender, nol AI video generator).
- **Asset-First Multi-Sumber & Unified Look-Dev:** Seluruh properti ruangan wajib dicari & diunduh dulu dari sumber gratis CC0 tanpa login (**Poly Haven API**, **Kenney.nl**, **Quaternius**, **OpenGameArt**, **Wikimedia**, **MPFB2**) via `core/asset_fetcher.py`, lalu disatukan ke bahasa visual **Stylized Semi-Matte** (`roughness 0.55–0.75`, mata/kaca tetap glossy) melalui `core/material_unifier.js` di bawah **1 HDRI 1K + 1 Key Light + 1 Rim Light + Soft Face Bounce + `AgXToneMapping` + `SRGBColorSpace`**.
- **Karakter Maskot Permanen (`MasDimas` di `assets/mas_dimas/mas_dimas.glb` + `core/mas_dimas_glb.js`):**
  - Pria muda anak kosan Indonesia berbasis **MPFB2 v3.0 ringan (`23.4K` tris, `5.21 MB`, `163` bones, tekstur `≤1024px`)**, **tanpa kacamata**, dengan **52 Apple ARKit `morphTargets`** aktif serempak di wajah, alis, dan bulu mata (`calm`, `shock`, `angry`, `terror` — 0% stiker 2D).
  - **Ciri Visual Permanen:** Rambut hitam pendek matte bervolume (`roughness = 0.85`), kulit hangat Asia Tenggara, kaus oblong **Merah Bata (`#A62C2B`)** bertuliskan tajam **`JADI APA`** + **garis aksen kuning**, celana pendek charcoal gelap, **100% nyeker (*barefoot*)** menapak eksak di `y = 0.0`, serta grip properti anti-kliping di sisi dalam telapak tangan (`hand_socket_R`/`hand_socket_L`).
  - **Anchor Opening / Closing (Wajib Episode Non-Manusia):** Untuk episode dalam tubuh (mis. Sel Darah Putih) atau benda mati (mis. Kabel Charger), WAJIB membuka **2 detik pertama** (atau menutup di ending) dengan **`MasDimas`** sebagai jangkar semesta sebelum/sesudah kamera masuk ke dunia mikro.
- **Format:** Faceless 3D Micro-POV Edutainment (Sudut Pandang Orang Pertama / Kedua: *"Bayangin kamu jadi..."*).
- **Premis Utama:** Memasukkan penonton langsung ke dalam tubuh, objek, hewan, atau situasi tertentu selama **30–42 detik** (naskah padat **70–95 kata**). Penonton tidak menonton ceramah, melainkan "menjadi" tokoh utama dalam diorama 3D mini-film yang lucu, tegang, sekaligus membuka wawasan.
- **Target Audiens:** Audiens Indonesia lintas usia (15–35 tahun) di YouTube Shorts, TikTok, dan Instagram Reels.
- **Posisi Unik (Pembeda dari Zack D. Films & Odd Tilt):**
  - Bukan anatomi klinis/ngilu ala Zack D. Films; bukan pula komedi sejarah penemuan benda ala Odd Tilt.
  - Fokus pada **pengalaman imersif Micro-POV bergaya Tactile Matte Clay / Stylized Toy 3D**, observasi keseharian autentik Indonesia bersama **`MasDimas`**, dan fakta sains/logika yang menyatu alami dengan cerita.

---

## 2. Gaya Bahasa & Standar Naskah & VO (70–95 Kata | 30–42 Detik)
- **Mesin VO Permanen (Audio-First 1-Take):** **ElevenLabs** suara permanen **`Senandika`** (`voice_id: eESTQeTcGUli0jYysKtx`), model **`eleven_v4`** mode **1-Take** (`vo_speed: 1.0`, `trailing_silence_sec: 1.2`) + **`faster-whisper`** (`condition_on_previous_text=False`, anti-ekor nol-durasi `>= 0.015s`) untuk menghasilkan `vo_master.wav`, `vo_timing_manifest.json`, dan `subtitles.ass` (`MarginV=380`, **TANPA top badge kuning**).
- **Auto Verbatim & Speed QC Gate:** Setiap VO WAJIB lolos audit mentah `faster-whisper` (`1.7–2.9 kata/detik` rata-rata natural, kesamaan teks `≥ 0.85`, kata ganti POV seperti `kamu`/`kakimu`/`pantatmu`/`ukuranmu` 100% utuh, nol tag ekspresi yang terbaca). Setelah `vo_master.wav` terverifikasi di Drive, **JANGAN regenerasi VO** saat membangun/merevisi visual!
- **Wajib Eja Angka Lisan:** Semua angka di naskah VO WAJIB dieja sebagai kata Indonesia alami (*"jam dua pagi"*, *"tiga ratus kilometer per jam"*, *"lima setengah sentimeter"* — BUKAN `02:00`, `300 km/jam`, atau `5,5 cm`).
- **Persona Narator:** Teman nongkrong yang cerdas, ekspresif, agak nyeleneh, dan jago mendramatisasi hal sepele. Wajib pakai kata **"kamu"** sejak detik pertama.
- **Aturan Anti-Kaku:**
  - ❌ DILARANG buka video dengan: *"Halo guys"*, *"Tahukah kamu"*, *"Pernahkah kalian berpikir"*, atau *"Secara ilmiah..."*.
  - ❌ DILARANG memakai bahasa terjemahan kaku (*"Anda kemudian mengalami..."*).
  - ✅ Kalimat pendek lisan (maksimal 10–14 kata/kalimat) + fakta sains sebagai **alasan kejadian di dalam cerita**.

---

## 3. Rumus Retensi v5.0, Rotasi 4 Hook, Curiosity-Loop & Tes Private Share
1. **Rotasi 4 Arketipe Hook (Detik 0–3 + Lolos *Mute Test*):**
   Wajib rotasi lintas episode agar pembukaan tidak terasa repetitif:
   - **Hook 1 — Krisis *In-Media-Res*:** Langsung lempar penonton ke detik bahaya/kaget tanpa pengantar (*"Jam dua pagi, lampu dapur nyala..."*).
   - **Hook 2 — Ironi / Kontras Absurd:** Pertentangan lucu antara ekspektasi dan nasib sial subjek POV (*"Kerjamu cuma satu, tapi majikanmu maksa..."*).
   - **Hook 3 — Ancaman Sains / Countdown Nyata:** Fakta biologis/fisika ekstrem yang langsung memicu ketegangan detik itu juga.
   - **Hook 4 — *Relatable* Keseharian Indonesia:** Situasi kosan/jalanan super akrab yang langsung bikin penonton merasa *"anjir ini gue banget"*.
   - Setiap hook wajib lolos ***Mute Test*** (`silent_readability`): bahkan tanpa suara, subjek POV dan bahayanya terbaca dalam 0,5–1 detik pertama.
2. **Curiosity-Loop ("Tapi / Akibatnya"):**
   - **DILARANG** menyusun alur datar bertipe *"Lalu... Lalu... Kemudian..."*.
   - Setiap transisi antar-beat WAJIB dihubungkan sebab-akibat/hambatan berantai memakai logika **"Tapi..."** (hambatan baru/twist) atau **"Akibatnya..."** (konsekuensi langsung).
3. **Visual Pattern Interrupt Tiap 2–4 Detik via Timecode Manifest:**
   - Koreografi 3D WAJIB diikat persis ke timestamp word-level di `vo_timing_manifest.json` — pastikan ada perubahan visual nyata (perubahan cahaya, ganti sudut kamera, *whip-tilt*, ekspresi wajah swap, *bullet-time*, *Dutch tilt*, atau aksi fisik) setiap **2–4 detik**.
4. **Mid-Video Re-Hook (Detik 14–22) & Ending Tajam (`ending_type`):**
   - Wajib ada lonjakan ketegangan/twist baru di pertengahan video dan ending **`hard_cut_punchline`** atau **`seamless_loop`**. **Tanpa Top Badge Kuning** agar tidak pernah bertabrakan dengan subtitle karaoke bawah.
5. **Tes Private Share WA/DM (Wajib Lolos Sebelum Finalisasi Naskah):**
   - Uji setiap naskah dengan 1 pertanyaan keras: *"Apakah penonton bakal nge-forward video ini ke grup WA atau DM teman dengan komentar 'gue banget' / 'gila baru tahu'?"*

---

## 4. Alur Produksi Baku — Pipeline v5.1 Lightweight Asset-First Three.js Studio (100% Cloud Sandbox)
Seluruh produksi episode (`EP001–EP100+`) berjalan deterministik 100% via kode di Antigravity Remote:

1. **Tahap 1 — Writer's Room & VO Spec (70–95 Kata | 30–42 Detik):**
   - Rancang premis, rotasi hook, rantai *Curiosity-Loop*, *Mid-Video Re-Hook*, *Mute Test*, dan hasilkan `04_episodes/<ep_id>/<ep_id>_vo_spec.json`.
2. **Tahap 2 — Generate VO 1-Take Audio-First (ElevenLabs `Senandika` `eleven_v4` + `faster-whisper`):**
   - Hasilkan `vo_master.wav`, `vo_timing_manifest.json` (timestamp segmen & word-level), serta `subtitles.ass` (`MarginV=380`, karaoke bawah, tanpa *top badge* kuning) dan simpan permanen ke Google Drive `04_episodes/<ep_id>/`.
3. **Tahap 3 — Asset-First 3D Staging (`04_episodes/<ep_id>/scene_<ep_id>.js`):**
   - Unduh aset pendukung gratis CC0 via `core/asset_fetcher.py`, satukan material lewat `core/material_unifier.js`, dan bangun **1 denah ruangan hidup (*lived-in*) konsisten** memakai modul reusable (`core/sets/kitchen_kosan.js`, `core/mas_dimas_glb.js`, `core/characters.js`, `core/camera_presets.js`).
   - Evaluasi **Mixamo Reminder**: animasi dasar memakai tulang kode + 52 ARKit morphs; jika episode memerlukan gerak manusia kompleks (lari, jatuh, terpeleset, menari), cantumkan daftar rekomendasi klip Mixamo gratis di laporan.
   - Ekspos fungsi deterministik murni `window.renderFrame(t)` tanpa ketergantungan frame sebelumnya.
4. **Tahap 4 — HARD GATE 1: Adaptive Pro Low-Res Studio Storyboard (`core/render_pro_storyboard.mjs`):**
   - Render seluruh beat perubahan aksi, ekspresi, kamera, & efek pada resolusi cepat **`270×480` per panel** (jumlah panel adaptif tanpa batas kaku, mis. 20–30+ panel), dibagi rapi **6–8 panel per lembar** (`storyboard_sheet_1.png`, `storyboard_sheet_2.png`, dst.).
   - Setiap panel WAJIB memiliki **Kartu Info Produksi Profesional** (`PANEL #XX | SCENE XX | 00:XX.Xs`, `VO`, `ACTION & POSE`, `CAMERA`, `AUDIO`) serta kotak simulasi **Subtitle Safe-Zone (`MarginV=380`)** pada dialog penting & klimaks ending.
   - Jalankan **Self-Audit Anti-Clipping, Black-Frame Check & Mixamo Reminder**.
   - **ATURAN KERAS:** **DILARANG** menjalankan render final 1080p sebelum user membalas secara eksplisit: **`ACC STORYBOARD`**.
5. **Tahap 5 — Render Final Deterministik & Hybrid Audio Mastering (`--final` + `core/sfx_library.py` + `mux.sh`):**
   - Hanya dijalankan **setelah `ACC STORYBOARD`**:
   - `playwright-core` + Headless Chromium merender `window.renderFrame(t)` pada **`1080×1920 @ 30fps`** dan mem-pipe langsung ke **FFmpeg** (`image2pipe` -> H.264 `yuv420p`).
   - Campurkan **VO `Senandika` (`vo_master.wav`) + Hybrid SFX CC0 (`core/sfx_library.py`) + BGM CC0 (`-22 dB`)** dengan **two-pass `loudnorm -14 LUFS`** dan burn-in **`subtitles.ass` (`MarginV=380`)** menjadi **`final_<ep>.mp4`** di Google Drive `04_episodes/<ep_id>/`.

---

## 5. Golden Hero Zone 9:16 & Standar Framing Mobile (`1080×1920`)
- **Golden Hero Zone:** Wajah ekspresif `MasDimas` & aksi utama WAJIB berada di **`x: 100–900px, y: 260–1250px`** agar 100% aman dari bar atas, tombol UI kanan TikTok/Shorts/Reels, dan zona subtitle bawah (`MarginV = 380`).
- **Teks Layar Tunggal:** Hanya subtitle karaoke bawah (2–3 kata per chunk, ≤ 18 karakter, putih tebal beroutline hitam + sorotan kuning). Nol *top badge* kuning ganda.
