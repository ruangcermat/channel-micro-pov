# SERIES UNIVERSE — PETA DUNIA & KONTINUITAS JADI APA (v5.1)

Dokumen ini menjaga agar channel **Jadi Apa** (**@jadiapa3d**) memiliki semesta yang saling terhubung dengan 1 bahasa visual tunggal (**Stylized Semi-Matte / Tactile Clay 3D**) menggunakan **aset reusable Lightweight Asset-First Three.js r186** (`assets/mas_dimas/mas_dimas.glb`, `core/mas_dimas_glb.js`, `core/sets/kitchen_kosan.js`, `core/material_unifier.js`, `core/characters.js`, `core/camera_presets.js`) untuk seluruh 4 semesta.

---

## 0. Profil Maskot Permanen & Unified Look-Dev Lintas Semesta — **`MasDimas`**
- **Master Karakter & Modul Kode:** `assets/mas_dimas/mas_dimas.glb` (`23.4K` tris, `5.21 MB`, `163` bones, **52 Apple ARKit `morphTargets`**, tekstur `≤1024px`, backup Google Drive `02_assets/models_3d/mas_dimas.glb`) dikendalikan lewat `03_pipeline/threejs_studio/core/mas_dimas_glb.js` (`loadMasDimasGLB()` + `attachSandalToRightHand()`).
- **Bahasa Visual Tunggal (*Stylized Semi-Matte*):**
  - Seluruh aset lintas sumber CC0 (Poly Haven, Kenney.nl, Quaternius, MPFB2) disatukan via `unifyMaterial()` (`roughness 0.55–0.75`, mata/kaca tetap glossy) di bawah **1 HDRI 1K + 1 Key Light + 1 Rim Light + Soft Face Bounce + `AgXToneMapping` + `SRGBColorSpace`**.
  - **Wajah & Rambut `MasDimas`:** Pria muda Indonesia **tanpa kacamata**, **rambut hitam pendek matte bervolume** (`roughness = 0.85`), **kulit hangat Asia Tenggara**, ekspresi wajah 3D nyata via 52 ARKit `morphTargets` (`calm`, `shock`, `angry`, `terror` + retraksi lidah — nol stiker 2D). *(Backlog minor pasca-EP001: polesan ekstra detail helai rambut).*
  - **Atasan Ikonik:** Kaus oblong **Merah Bata (`#A62C2B`)** bertuliskan tajam **`JADI APA`** + **garis aksen kuning** di tengah dada (`anisotropy = 8`).
- **Konsistensi Episode Non-Manusia & Anchor Opening / Closing:**
  - Seluruh episode objek/organ non-manusia WAJIB memakai `unifyMaterial()` + preset pencahayaan `STYLE.md` agar 100% seragam dengan dunia `MasDimas`.
  - Episode dalam tubuh atau benda mati WAJIB dibuka **2 detik pertama** (atau ditutup di ending) dengan `MasDimas` sebagai jangkar semesta sebelum/sesudah kamera masuk ke dunia mikro.
- **Aturan Adaptasi Pakaian & Kontinuitas Lokalitas Indonesia:**
  - **Semesta Kosan & Rumah:** Kaus `JADI APA` + **celana pendek charcoal gelap** + **100% nyeker (*barefoot*)** menapak eksak di `y = 0.0`. Properti pegangan (gelas kosong, sandal jepit hijau `buildSandalHijau()`) WAJIB di-*parent* ke sisi dalam telapak tangan (`hand_socket_R` / `hand_socket_L`, `attachSandalToRightHand()`) bebas kliping.
  - **Semesta Jalanan & Keseharian:** Kaus `JADI APA` + celana panjang santai + sepatu kasual matte.
  - **Semesta Dalam Tubuh:** `MasDimas` tampil 2 detik pembuka/penutup sebelum transisi kamera `fluid_float` menembus masuk ke dunia diorama organ *semi-matte*.
  - **Semesta Sejarah & Alam Ekstrem:** Diorama miniatur *semi-matte* berskala epik berbasis CC0 + instancing Three.js r186 dalam 1 bahasa visual yang sama.

---

## 1. Semesta Kosan & Rumah (Aset Reusable `core/sets/kitchen_kosan.js` + `core/mas_dimas_glb.js`)
Latar: 1 denah dapur kosan hidup (*lived-in*) reusable di `core/sets/kitchen_kosan.js` (bak wastafel stainless berisi mangkok mi instan, dinding keramik putih bernat + noda minyak kuning *glossy*, rak piring gantung logam bercelah gelap `2.4 cm`, lantai keramik kosan bersih, pintu kamar kayu tertutup di kanan, saklar Broco putih, jam dinding bulat `02:00`, lampu plafon, rak sandal rendah + sepasang sandal hijau rata di `y = 0`, serta 19+ properti CC0 Poly Haven/Kenney/Quaternius di sisi pinggir).
- **Penghuni / Objek Utama:**
  - **`MasDimas`** (`loadMasDimasGLB()`, Debut: `EP001`) — Anak kosan yang suka masak mi jam dua pagi, musuh bebuyutan kecoak dapur.
  - **Si Kecoak Dapur** (`buildKecoakClay()` + rig FPV, Debut: `EP001`) — Cokelat karamel bersegmen, 2 antena depan lentur, 6 kaki, 2 antena *cerci* belakang, dan 2 sayap cokelat-amber semi-transparan berurat.
  - **Si Cicak Plafon** — Aset modular *clay* pengamat plafon yang sering jatuh tepat di depan `MasDimas`.
  - **Kabel Charger Sekarat** (`EP003` + Anchor `MasDimas`) — Geometri tabung lentur prosedural yang hanya mengisi daya bila ditekuk 45°.
  - **Kulkas Kosan** — Aset modular dapur kosan yang trauma dimasuki panci kuah panas.
  - **Nasi Sisa Kemarin di Rice Cooker** — Instancing butiran nasi *clay* menuju fase kering keras jadi kerupuk.

## 2. Semesta Dalam Tubuh (`MasDimas` Anchor 2d + Preset `fluid_float` Three.js)
Latar: Organ dalam tubuh **`MasDimas`** bergaya diorama *tactile matte clay* (`core/materials_clay.js` + `fluid_float` zero-G camera drift, selalu dibuka/ditutup 2 detik `MasDimas` sebagai jangkar semesta).
- **Ide Episode:**
  - **Sel Darah Putih** (`EP002`) saat `MasDimas` nekat begadang + minum es tiap malam.
  - **Lambung** saat dikasih seblak level lima padahal belum sarapan.
  - **Otak** yang bikin lupa tujuan begitu masuk kamar (*Doorway Effect*).
  - **Saraf Kaget** yang nyetrum badan biar bangun pas baru mau tidur (*Hypnic Jerk*).

## 3. Semesta Jalanan & Keseharian Indonesia (`MasDimas` Street Preset + Diorama Three.js)
Latar: Jalan raya, minimarket, gudang ekspedisi, warung Indonesia bergaya miniatur *matte clay / toy diorama* (`core/materials_clay.js` + `camera_presets.js`).
- **Ide Episode:** Uang Dua Ribu Lusuh, Paket COD, Nyamuk Kamar, Baterai HP Satu Persen.

## 4. Semesta Sejarah & Alam Ekstrem (Diorama Miniatur Prosedural Three.js r186)
Latar: Peristiwa sejarah Nusantara/dunia atau fenomena alam berskala masif bergaya miniatur *tactile matte clay / stylized toy* sinematik (geometri terrain prosedural, shader air/lava bergaya mainan, instanced crowd).
- **Ide Episode:** Warga Pesisir Selat Sunda Agustus 1883 saat Gunung Krakatau meletus, Tetesan Air Hujan, Semut Pekerja.

---

## Aturan Rotasi Kategori (Biar Feed Segar & Anti-Bosan)
1. Semesta Kosan/Benda (Komedi & *Relatable*)
2. Semesta Dalam Tubuh (Sains Ringan + Anchor `MasDimas`)
3. Semesta Jalanan/Keseharian (Observasi Lokal Indonesia)
4. Semesta Sejarah/Alam (Diorama Skala Epik / Ketegangan)
*Sesuaikan porsi kategori berdasarkan pemenang data di `PERFORMANCE_LOG.csv` setelah 5–10 episode.*
