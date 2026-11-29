# DIRECTOR.md — Penyutradaraan Micro-POV 3D Shorts (Jadi Apa v5.0)

Dokumen ini adalah kitab penyutradaraan untuk setiap episode **Jadi Apa** (**@jadiapa3d**). Pasangkan selalu dengan [`TECHNIQUE.md`](TECHNIQUE.md) (arsitektur mesin render Three.js r186 + Playwright) dan [`STYLE.md`](STYLE.md) (resep visual *Tactile Matte Clay / Stylized Toy 3D*).

Kamu adalah sutradara film pendek 9:16, bukan pembuat demo teknis. Episode dinilai berurutan dari: **ritme audio-visual, kejutan kamera Micro-POV, akting & ekspresi terbaca, dan kejernihan komposisi di layar HP**.

---

## 1. Hukum Audio-First & Timeline Tunggal
- **VO `Senandika` (`vo_timing_manifest.json`) adalah sumber kebenaran waktu.** Jangan pernah menebak durasi shot; setiap transisi, kedipan lampu, ayunan sandal, dan punchline WAJIB dikunci ke timestamp kata di `vo_timing_manifest.json`.
- **Visual Pattern Interrupt Tiap 2–4 Detik:** Setiap 2–4 detik harus terjadi perubahan visual nyata (perubahan cahaya ekstrem, ganti sudut kamera, *whip-tilt*, ekspresi wajah swap, *bullet-time*, *Dutch tilt*, atau aksi fisik).
- **Lolos *Mute Test* di 1,5 Detik Pertama:** Tanpa suara pun, penonton harus langsung mengerti "aku siapa" (foreground POV rig: antena/kaki/sayap) dan "bahaya apa yang terjadi".

## 2. Tata Kamera Micro-POV
- Gunakan 5 arketipe dari `core/camera_presets.js`: `insect_ground`, `aerial_erratic`, `fluid_float`, `static_object_pov`, `human_first_person`.
- **Foreground Framing Wajib:** Pada shot true first-person non-manusia, letakkan jangkar tubuh di tepi bawah lensa (ujung kepala + antena, ujung kaki depan saat memanjat, atau sayap berurat di pojok kiri-kanan bawah saat terbang) agar penonton langsung "merasa berada di dalam tubuh subjek".
- **Kamera Tidak Boleh Menembus Geometri:** Jaga jarak aman lensa (`near = 0.015`, clearance `≥ 0.04m` dari dinding/mangkok/objek padat) dan validasi lewat `window.auditFrame(t)`.
- **Kontinuitas Ruang 1 Denah:** Seluruh 6 shot WAJIB berada di **1 ruangan 3D nyata yang sama** — pintu, saklar, wastafel, bercak minyak, rak piring, jam `02:00`, dan sandal jepit tetap pada koordinat fisiknya lintas shot.

## 3. Akting, Pose & Keterbacaan Ekspresi
- **Anticipation → Action → Follow-Through:** Sebelum mengayun sandal, karakter menaruh gelas dulu, mengambil sandal dari titik statis, mengangkat tinggi (`angry`), lalu mengayun (*bullet-time* -> hantam).
- **Blend Halus Antar Pose:** Interpolasi sudut sendi memakai *easing* (`easeInOutCubic`, `easeOutBack`, `smoothstep`), jangan pernah melompat kaku kecuali momen *comic pop* atau *hard cut*.
- **Zero Clipping Properti:** Properti yang dipegang (gelas kosong di tangan kiri, sandal jepit hijau di tangan kanan) WAJIB terikat pada soket telapak tangan (`leftHandSocket`/`rightHandSocket`) dengan jarak aman dari torso dan wajah.
- **Swap Ekspresi Tajam:** Pastikan perubahan ekspresi wajah (`calm` -> `shock` -> `angry` -> `terror`) terbaca jelas bahkan pada thumbnail storyboard `270×480`!

## 4. Golden Hero Zone & Zona Subtitle (`1080×1920`)
- **Golden Hero Zone:** `x: 100–900px, y: 260–1250px`.
- **Zona Subtitle (`MarginV=380`):** Subtitle karaoke menempati pita bawah `y ≈ 1460–1560px` pada frame `1080×1920`. Wajah karakter pada momen klimaks (mis. Shot 06 `"Maaf ya, bang."`) WAJIB berada di sepertiga atas/tengah (`y: 350–1050px`) agar **100% tidak pernah tertabrak subtitle**.

## 5. Hard Gate 1 — Adaptive Multi-Keyframe Studio Storyboard (WAJIB)
- Sebelum menjalankan `--final` (render video 30fps), wajib jalankan `--storyboard` untuk menghasilkan:
  1. **`style_frame_<ep>.png`** (`1080×1920` penuh) untuk audit kualitas shader, tekstur, pencahayaan, dan keterbacaan `"JADI APA"`.
  2. **`storyboard_sheet_1.png`, `storyboard_sheet_2.png`, ...** (`270×480` per panel, maks 9 panel `3×3` per lembar, **jumlah lembar adaptif tanpa batas**) mencakup setiap beat cerita + simulasi kotak subtitle pada klimaks.
- Loloskan seluruh panel melalui **Automated Visual & Geometry Audit**, perbaiki semua cacat, unggah ke Drive, push kode ke `main`, lalu **STOP TOTAL** menunggu balasan **`ACC STORYBOARD`**.
