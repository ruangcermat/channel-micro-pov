# LEARNINGS — KITAB PELAJARAN & ATURAN PERMANEN JADI APA (v5.0)

File ini menyimpan aturan permanen hasil pelajaran produksi dan diperbarui setiap selesai audit 5 episode berdasarkan data di `PERFORMANCE_LOG.csv`. Setiap aturan di sini **WAJIB dipatuhi** pada semua episode **Pipeline v5.0 — Code-First 3D Studio** (`EP001–EP100+`).

---

## A. Pelajaran Permanen Migrasi Arsitektur ke Pipeline v5.0 (Code-First Three.js Studio)

1. **(a) AI Video Generator (Google Flow / Veo) Rawan *Style Drift* & Duplikasi Ruang:**
   - Generasi video berbasis AI (*image-to-video / text-to-video*) secara struktural rawan mengalami *style drift* dari *matte clay* melenceng ke fotorealistis, menduplikasi properti/ruangan (pintu ganda, wastafel berubah lokasi), merusak tulisan kecil (`"JADI APA"` sering meleset/terbalik), serta gagal mempertahankan kontinuitas 3D nyata pada gerakan ekstrem seperti manjat dinding vertikal 90° dan menukik 180°.
   - **Keputusan Permanen:** Hentikan penggunaan Google Flow sebagai mesin produksi visual utama.

2. **(b) Blender di Colab / Kaggle Terlalu Lambat & Pindah-Pindah Alat:**
   - Pipeline Blender via notebook Colab/Kaggle membutuhkan waktu setup/caching berat, rawan putus sesi/timeout, membebani sinkronisasi file `.blend`/PNG lintas Drive, serta memaksa alur kerja terpecah antar banyak platform.
   - **Keputusan Permanen:** Hentikan ketergantungan pada Blender Colab/Kaggle.

3. **(c) Three.js r186 + Playwright Headless Chromium Mengunci Geometri, Ekspresi, Teks & Kamera 100% Deterministik:**
   - Menjalankan **Three.js r186** (`AgXToneMapping`, `SRGBColorSpace`, `Timer`, `HDRLoader`, `EffectComposer`, `CanvasTexture`) di dalam **Playwright Headless Chromium** langsung di cloud sandbox Antigravity Remote mengunci 100% deterministik:
     * **1 denah ruangan 3D nyata** yang konsisten dari detik `0.00s` sampai akhir episode;
     * **Swap ekspresi wajah `CanvasTexture`** (`calm`, `shock`, `angry`, `terror` + kedipan mata) dan **teks `"JADI APA"` + garis kuning** selalu tajam terbaca;
     * **Kamera Micro-POV presisi matematis** (vertikal 90°, *bullet-time*, *whip-tilt*, *Dutch tilt*, *bird's-eye nosedive*) tersinkron milidetik ke `vo_timing_manifest.json`;
     * **Piping langsung ke FFmpeg** (`--final`) tanpa tumpukan ribuan PNG di disk.

4. **(d) Adaptive Multi-Keyframe Studio Storyboard Gate (Low-Res) WAJIB Permanen di Setiap Episode (`EP001–EP100+`):**
   - Sebelum render video final 30fps, setiap episode WAJIB melewati **Hard Gate 1: Adaptive Multi-Keyframe Studio Storyboard (`--storyboard`)** pada resolusi cepat **`270×480` per panel** (dikelompokkan maks. 9 panel `3×3` per lembar: `storyboard_sheet_1.png`, `storyboard_sheet_2.png`, dst.) + **1 `style_frame_<ep>.png` resolusi penuh (`1080×1920`)**.
   - **Tanpa batas kaku jumlah panel/lembar:** Render sebanyak yang dibutuhkan agar setiap beat gerak, perubahan cahaya, ekspresi, pengambilan properti, dan zona subtitle ending bisa diaudit cepat tanpa pernah merender video preview panjang.
   - **Larangan Keras:** DILARANG menjalankan `--final` sebelum lulus **Automated Visual & Geometry Audit** dan mendapat persetujuan eksplisit user: **`ACC STORYBOARD`**.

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
