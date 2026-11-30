# DIRECTOR.md — Penyutradaraan Micro-POV 3D Shorts (Jadi Apa v5.1)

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

## 4. Safe-Zone Short-Form (TikTok / Shorts / Reels) & Zona Subtitle (`1080×1920`)
- **Safe Hero Zone WAJIB:** `x: 80–880px, y: 260–1300px`. Seluruh objek kunci cerita (wajah/ekspresi manusia, badan belakang & *cerci* `KecoakClay` pada cutaway, serta aksi prop utama) WAJIB berada di dalam kotak aman ini agar **0% elemen penting tertutup UI platform**.
- **Zona Terlarang UI Platform:**
  - **22% Bawah (`y > 1500px`):** Tertutup profil/caption/audio bar TikTok, Shorts, dan Reels.
  - **16% Kanan (`x > 907px`, `y: 800–1500px`):** Tertutup tombol Like/Comment/Share/Remix.
- **Zona Subtitle Karaoke (`MarginV=420`):** Subtitle karaoke ditempatkan di **`MarginV=420`** (`y ≈ 1340–1500px`), aman tepat di atas zona caption 22% bawah sekaligus di bawah Safe Hero Zone (`y ≤ 1300px`), sehingga tidak pernah menabrak wajah/subjek utama.
- **Foreground True FPV Safe-Zone:** Ujung antena dan 2 kaki depan beruas kecoak dinaikkan cukup tinggi ke area kiri-tengah bawah yang aman agar tetap terbaca jelas meski 22% terbawah tertutup UI platform.
- **Verifikasi Storyboard:** Pada Hard Gate 1, overlay tipis semi-transparan simulasi UI Short-Form (22% bawah + 16% kanan + Safe Hero Zone + kotak subtitle `MarginV=420`) WAJIB ditampilkan pada panel-panel kunci dialog/cutaway/klimaks.

## 5. Arsitektur Lightweight Asset-First Multi-Sumber & Lived-In World (WAJIB)
- **Asset-First Multi-Sumber (Tanpa Login):** Untuk SEMUA objek di episode (properti ruangan, furnitur, kendaraan, makanan, hewan, dsb.), WAJIB cari & unduh aset gratis CC0/bebas komersial tanpa login lewat `core/asset_fetcher.py` dari **multi-sumber** (**Poly Haven API**, **Kenney.nl**, **Quaternius**, **Poly Pizza**, **OpenGameArt / Wikimedia**, dan **MakeHuman/MPFB2** untuk karakter manusia tambahan). Hanya buat prosedural lewat kode jika objek benar-benar tidak tersedia di sumber CC0 (mis. kuah mi, bercak minyak, efek angin *cerci*, atau rig antena/sayap POV).
- **Material Unifier (`core/material_unifier.js`):** Seluruh aset `.glb`/`.gltf` dari berbagai sumber wajib dilewatkan ke `unifyMaterial(root)` agar tampil seragam bergaya **Stylized Semi-Matte** (`roughness` `0.55–0.75`, `metalness` dibatasi ringan, tekstur maks `512–1024px`).
- **Lived-In World & Pencahayaan Ringan:** Setiap ruangan wajib terasa hidup dengan **~12–18 properti pendukung** yang wajar & ringan (bumbu, piring/gelas, spons/sabun, panci/wajan, kardus/galon, jam, saklar, pintu) di bawah **1 HDRI + 1 key light + 1 rim light + `AgXToneMapping`**.
- **Anti-Clipping & Grounding Presisi:** Semua benda pegangan (gelas/sandal/alat) wajib di-*parent* ke `hand_socket_R` / `hand_socket_L` tulang tangan; seluruh kaki karakter & furnitur wajib menapak presisi pada `y = 0` (atau permukaan meja `y = tableTopY`) dengan verifikasi `Box3` (*bounding box*).
- **Pengingat Mixamo Otomatis (`MIXAMO REMINDER`):** Untuk gerak dasar (berdiri, jalan santai, mengayun tangan, menoleh, ekspresi wajah ARKit), gunakan animasi tulang kode / Quaternius CC0. **ATURAN KERAS:** Jika naskah/adegan episode membutuhkan gerakan manusia kompleks (*lari, jatuh, terpeleset, melompat ekstrem, joget, berguling*, dll.), sutradara WAJIB menampilkan blok **`MIXAMO REMINDER`** di laporan episode berisi daftar nama animasi Mixamo gratis yang perlu diunduh user ke `02_assets/animations/`.

## 6. Hard Gate 1 — Adaptive Pro Studio Storyboard (WAJIB)
- **In-Action Storyboard Rule (Permanen EP002+):** Untuk seluruh episode **EP002+**, setiap panel storyboard **WAJIB menangkap momen *in-action* / puncak kontak aksi** (misal jari benar-benar sedang menyentuh saklar, tangan sedang menggenggam prop, atau momen tumbukan), **bukan** frame tanggung sebelum/sesudah aksi, agar logika gerakan langsung terverifikasi dari gambar diam.
- Sebelum menjalankan `--final` (render video 30fps 1080p), wajib jalankan `core/render_pro_storyboard.mjs` untuk menghasilkan:
  1. **`storyboard_sheet_1.png`, `storyboard_sheet_2.png`, ...** (`270×480` per panel, maks **6–8 panel per lembar** agar teks sangat tajam & terbaca, jumlah lembar adaptif sesuai kepadatan cerita).
  2. **Production Info Card lengkap** di samping setiap panel: Header (`PANEL #XX | SCENE XX | 00:XX.Xs`), `VO:`, `ACTION & POSE:`, `CAMERA:`, dan `AUDIO:`.
  3. **Simulasi Zona Subtitle (`MarginV=420`)** + overlay Safe Hero Zone pada dialog penting & klimaks (membuktikan wajah/mulut 100% aman dari subtitle & UI platform).
  4. **`storyboard_audit.json`** hasil Anti-Clipping, Grounding (`Box3`), Golden Hero Zone, dan Black-Frame Self-Audit.
- Loloskan seluruh panel melalui **Automated + Visual Audit**, perbaiki semua cacat, unggah ke Drive, push kode ke `main`, lalu **STOP TOTAL** menunggu balasan **`ACC STORYBOARD`**.
