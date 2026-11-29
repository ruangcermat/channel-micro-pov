# SERIES UNIVERSE — PETA DUNIA & KONTINUITAS JADI APA (v5.0)

Dokumen ini menjaga agar channel **Jadi Apa** (**@jadiapa3d**) memiliki semesta yang saling terhubung dengan 1 bahasa visual tunggal (**Tactile Matte Clay / Stylized Toy 3D**) menggunakan **aset modular Three.js r186** (`03_pipeline/threejs_studio/core/characters.js`, `core/materials_clay.js`, `core/camera_presets.js`) untuk seluruh 4 semesta.

---

## 0. Profil Maskot Permanen & Unified Look-Dev Lintas Semesta — **`MasDimas`**
- **Master Karakter & Modul Kode:** `buildMasDimas()` di `03_pipeline/threejs_studio/core/characters.js` dipasangkan dengan generator tekstur `03_pipeline/threejs_studio/core/materials_clay.js` (100% deterministik di Three.js r186 — nol *style drift*, nol perubahan wajah/teks antar shot).
- **Bahasa Visual Tunggal (*Tactile Matte Clay / Stylized Toy 3D*):**
  - Diorama miniatur berbahan *matte polymer clay* / *stylized toy vinyl* (`MeshStandardMaterial`, `roughness 0.58–0.75`), pencahayaan 3 titik + *rim light*, `AgXToneMapping`, `SRGBColorSpace`, bloom tipis, warna cerah terbaca (tidak pucat).
  - **Wajah & Rambut `MasDimas`:** Pria muda Indonesia **tanpa kacamata** (mata & alis 100% terbuka ekspresif), **rambut hitam pendek bervolume** (*textured crop*), **kulit hangat Asia Tenggara** bergaya *matte polymer clay*, dengan swap ekspresi `CanvasTexture` deterministik (`calm`, `shock`, `angry`, `terror` + kedipan mata).
  - **Atasan Ikonik:** Kaus oblong **Merah Bata / Crimson (`#A62C2B`)** bertuliskan kapital tebal putih **`JADI APA`** + **garis aksen kuning** tepat di tengah dada (dihasilkan tajam lewat `createMasDimasShirtTexture()`).
- **Konsistensi Episode Non-Manusia & Anchor Opening / Closing:**
  - Seluruh episode objek/organ non-manusia (Sel Darah Putih, Kabel Charger, Uang Dua Ribu, Krakatau 1883, dll.) WAJIB memakai pustaka material `core/materials_clay.js` & preset pencahayaan `STYLE.md` agar 100% seragam dengan dunia `MasDimas`.
  - Episode dalam tubuh atau benda mati WAJIB dibuka **2 detik pertama** (atau ditutup di ending) dengan `buildMasDimas()` sebagai jangkar semesta sebelum/sesudah kamera masuk ke dunia mikro.
- **Aturan Adaptasi Pakaian & Kontinuitas Lokalitas Indonesia:**
  - **Semesta Kosan & Rumah:** Kaus `JADI APA` + **celana pendek rumahan gelap** + **100% nyeker (*barefoot*)** di dalam ruangan. Properti (gelas kosong, sandal jepit hijau bersol putih `buildSandalHijau()`) diambil dari titik statis (meja/lantai dekat pintu) dan terikat bersih ke soket tangan (`leftHandSocket`/`rightHandSocket`) tanpa kliping.
  - **Semesta Jalanan & Keseharian:** Preset varian `buildMasDimas({ outfit: 'street' })` — kaus `JADI APA` + celana panjang santai gelap + sepatu kasual matte clay.
  - **Semesta Dalam Tubuh:** `MasDimas` tampil 2 detik pembuka/penutup sebelum transisi kamera `fluid_float` menembus masuk ke dunia diorama organ *matte clay*.
  - **Semesta Sejarah & Alam Ekstrem:** Diorama miniatur *matte clay / toy* berskala epik berbasis geometri prosedural, instancing, dan shader Three.js r186 (letusan gunung, gelombang laut, kerumunan miniatur) dalam 1 bahasa visual yang sama.

---

## 1. Semesta Kosan & Rumah (Aset Modular `core/characters.js` + `core/materials_clay.js`)
Latar: 1 denah kamar kosan & dapur kontrakan **`MasDimas`** 3D nyata yang konsisten sepanjang episode (meja dapur keramik L + bak wastafel stainless, dinding keramik putih bernat + noda minyak goreng *glossy*, rak piring gantung logam dengan celah gelap sempit, saklar Broco putih di kanan keramik, pintu kamar kayu cokelat tertutup di kanan, jam dinding bulat `02:00`, lampu neon plafon, sandal jepit hijau bersol putih di lantai dekat pintu).
- **Penghuni / Objek Utama:**
  - **`MasDimas`** (`buildMasDimas()`, Debut: `EP001`) — Anak kosan yang suka masak mi jam dua pagi, musuh bebuyutan kecoak dapur.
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
