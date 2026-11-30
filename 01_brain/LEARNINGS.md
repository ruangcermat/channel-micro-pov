# LEARNINGS — KITAB PELAJARAN & ATURAN PERMANEN JADI APA (v5.1)

File ini menyimpan aturan permanen hasil pelajaran produksi dan diperbarui setiap selesai audit 5 episode berdasarkan data di `PERFORMANCE_LOG.csv`. Setiap aturan di sini **WAJIB dipatuhi** pada semua episode **Pipeline v5.1 — Lightweight Asset-First Three.js Studio** (`EP001–EP100+`).

---

## A. Pelajaran Permanen Arsitektur Pipeline v5.1 (Lightweight Asset-First Three.js Studio)

1. **(a) AI Video Generator (Google Flow / Veo) & Image-to-3D AI (TRELLIS/Hunyuan3D) Rawan Slop / Artefak Wajah:**
   - AI video generator rawan *style drift* & duplikasi ruang; Image-to-3D (TRELLIS/Hunyuan3D) menghasilkan topologi wajah berat/buram tanpa rig ekspresi bersih.
   - **Keputusan Permanen:** Karakter manusia utama memakai **MPFB2 v3.0 ringan (`.glb` ~18K–25K tris, 163 bones, 52 ARKit `morphTargets`, tekstur `≤1024px`)** yang diekspor 1× dari Blender lalu dirender 100% di Three.js r186. Untuk properti ruangan, WAJIB **Asset-First Multi-Sumber CC0** (Poly Haven, Kenney.nl, Quaternius, OpenGameArt, Wikimedia) disatukan lewat `core/material_unifier.js` (`roughness 0.55–0.75`).

2. **(b) Blender di Colab / Kaggle Terlalu Lambat — Blender Hanya Untuk Konversi Offline 1×:**
   - Render video penuh di Blender terlalu lambat dan memecah alur kerja. Render frame 100% dijalankan di **Three.js r186 + Playwright Headless Chromium + FFmpeg** langsung di cloud sandbox.

3. **(c) Three.js r186 + MPFB2 ARKit + Palmar Hand Socket Mengunci Kontinuitas & Anti-Clipping:**
   - `mas_dimas.glb` (23.4K tris, 52 ARKit morphTargets pada wajah + alis + bulu mata) menghilangkan 100% stiker 2D kasar dan mengunci teks `"JADI APA"` tajam.
   - Semua benda pegangan WAJIB di-*parent* ke sisi dalam telapak tangan (`hand_socket_R` `-X` lokal `wrist.R`, mis. `attachSandalToRightHand()`), seluruh furniture & kaki di-ground via `Box3`, dan wajah diberi *soft face bounce light* agar tetap terbaca jelas di bawah lampu plafon.
   - **Aturan Mixamo Reminder:** Gerakan dasar memakai animasi tulang kode; jika episode membutuhkan gerak manusia kompleks (lari, jatuh, terpeleset, menari), agen WAJIB menuliskan `MIXAMO REMINDER` di laporan storyboard.

4. **(d) Adaptive Pro Low-Res Storyboard Gate (Hard Gate 1) & In-Action Storyboard Rule WAJIB Permanen:**
   - Sebelum render video final 1080p, setiap episode WAJIB melewati **Hard Gate 1: Adaptive Pro Low-Res Storyboard** (`270×480` per panel, 6–8 panel per lembar, jumlah panel adaptif tanpa batas kaku) lengkap dengan **Kartu Info Produksi** (`PANEL/SCENE/TIME`, `VO`, `ACTION & POSE`, `CAMERA`, `AUDIO`), **Safe Hero Zone (`x: 80–880, y: 260–1300`)**, dan simulasi kotak subtitle (**`MarginV=420`**, aman di atas 22% caption UI) pada dialog penting & klimaks ending.
   - **In-Action Storyboard Rule (Permanen EP002+):** Untuk seluruh episode EP002+, setiap panel storyboard WAJIB menangkap momen **in-action / puncak kontak aksi** (misal jari benar-benar sedang menyentuh saklar, tangan sedang menggenggam prop, atau momen tumbukan), bukan frame tanggung sebelum/sesudah aksi, agar logika gerakan langsung terverifikasi dari gambar diam.
   - **Larangan Keras:** DILARANG menjalankan render video final 1080p sebelum lulus self-audit dan mendapat persetujuan eksplisit user: **`ACC STORYBOARD`**.

---

## B. Pelajaran Permanen Logika Ruang, Lokalitas & Audio (Warisan Pilot EP001)

5. **Asal-Usul Ruang, Pintu Tertutup & Kunci Tatapan (*Spatial & Eye-Line Lock*):**
   - Setiap ruangan wajib berupa 1 denah 3D utuh dengan pintu masuk/keluar logis yang tertutup rapat di sisi kanan dan konsisten lintas semua 6 shot.
   - Begitu lampu neon menyala pada milidetik tepat jari `MasDimas` menekan saklar Broco (`1.60s` di EP001), tatapan dan arah kepala `MasDimas` langsung terkunci ke target POV.
   - Di dalam rumah/kosan, `MasDimas` selalu **100% nyeker (*barefoot*)**, mengambil properti (gelas kosong, sandal jepit hijau bersol putih) dari titik statis (meja/lantai dekat pintu) dengan soket tangan bebas kliping.
   - Detail lokalitas Indonesia wajib tajam terbaca: jam dinding **`02:00`** (bukan `10:10`), sandal jepit hijau bersol putih, saklar Broco putih, dinding keramik bernat dengan bercak minyak *glossy*, rak piring gantung logam dengan celah gelap sempit, dan mangkok mi instan di bak wastafel stainless.

6. **Audio-First 1-Take (`Senandika` `eleven_v4`) & Anti-Hallucination `faster-whisper`:**
   - Gunakan VO 1-Take ElevenLabs **`Senandika`** (`eleven_v4`) yang sudah lolos audit `faster-whisper` (`condition_on_previous_text=False`, pemotong ekor nol-durasi `<= 0.015s`). **JANGAN regenerasi VO** yang sudah terverifikasi di Google Drive.
   - Semua angka di naskah lisan WAJIB dieja (*"jam dua pagi"*, *"tiga ratus kilometer per jam"*).
   - **Matikan Semua Top Badge Kuning:** Hanya subtitle karaoke bawah (`MarginV=380`) yang dibakar ke video agar tidak pernah bentrok teks ganda maupun membocorkan punchline.

7. **Framing Golden Hero Zone & Audio Mix Bersih (`-14 LUFS`):**
   - Wajah ekspresif `MasDimas` di momen klimaks (mis. Shot 06 EP001) WAJIB berada di **Golden Hero Zone (`y: 260–1250px`)**, diverifikasi dengan overlay simulasi kotak subtitle (`"Maaf ya, bang"`) pada lembar storyboard sehingga 100% bebas tabrakan subtitle (`MarginV=380`).
   - Campurkan 3 layer audio seimbang via `core/sfx_synth.py` + `core/mux.sh`: **VO `-6 dB`** dominan, **SFX prosedural `-10 dB`**, **BGM CC0 `-22 dB`** (+ *sidechain ducking*), lalu **two-pass `loudnorm -14 LUFS`** (`TP ≤ -1.2 dBTP`).

---

## Siklus Audit Performa: Menunggu Batch 1 (`EP001–EP005`)

### Hipotesis Awal yang Sedang Diuji di Batch 1:
1. **Durasi Ideal:** **30–42 detik (70–95 kata)** untuk mengejar *Average Percentage Viewed (APV)* > 95%.
2. **Hook Paling Kuat:** Rotasi 4 Arketipe Hook + visual *Tactile Matte Clay / Stylized Toy 3D* + *Mute Test* di 2,5 detik pertama.
3. **Pemicu Share & Komentar:** Lolos **Tes Private Share WA/DM** + ending `hard_cut_punchline` / `seamless_loop` + *pinned comment* pertanyaan terbuka.

### Format Catatan Audit (Diisi Mulai Audit Batch 1):
- **Yang Terbukti Berhasil (Pertahankan & Gandakan):** *(menunggu data 48 jam & 7 hari EP001–EP005)*
- **Yang Gagal / Bikin Penonton Swipe (Hentikan):** *(menunggu data audit)*
- **Penyesuaian Teknis (Visual / Audio / Pacing):** *(menunggu data audit)*
