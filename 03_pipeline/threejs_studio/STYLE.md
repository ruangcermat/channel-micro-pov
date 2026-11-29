# STYLE.md — Resep Visual Tactile Matte Clay / Stylized Toy 3D (Jadi Apa v5.0)

Dokumen ini mengunci 1 bahasa visual tunggal untuk seluruh 4 semesta channel **Jadi Apa** (**@jadiapa3d**): **Tactile Matte Clay / Stylized Toy 3D** yang hidup, cerah, kontras, dan langsung terbaca di layar ponsel 9:16.

---

## 1. Esensi Visual (dan Apa yang Harus Dihindari)
- **Tactile Matte Clay / Stylized Toy 3D:** Bentuk membulat (kapsul, silinder ber-bevel, bola halus), permukaan *matte polymer clay* lembut dengan *micro-bump* prosedural halus (`roughness: 0.58–0.75`), warna jenuh hangat yang kontras terhadap latar dapur kosan terang-bersih.
- **Bukan Fotorealistis Gelap/Kotor:** Jangan pakai tekstur foto mentah buram atau pencahayaan remang kusam yang sulit dibaca di HP. Bahkan adegan "jam 2 pagi lampu mati" WAJIB memiliki cahaya bulan/jendela biru dingin lembut (`#3b6998` rim + fill terukur) agar siluet `MasDimas`, gelas, dan jari ke saklar terbaca 100% jelas!
- **Bukan Pucat / Washed-Out:** Hindari `AmbientLight` berlebih yang meratakan bayangan. Kunci kontras lewat `AgXToneMapping` (`exposure: 1.05–1.18`), 3-point lighting + *rim light*, serta sedikit *contact shadow* / ambient occlusion geometris.

## 2. Resep Material & Shader (`core/materials_clay.js`)
| Permukaan | Tipe Material | Roughness | Metalness | Catatan Taktil |
|---|---|---|---|---|
| Kulit `MasDimas` | `MeshStandardMaterial` | `0.62` | `0.0` | Hangat Asia Tenggara `#E2A578`, micro clay normal map halus |
| Kaus `"JADI APA"` | `MeshStandardMaterial` | `0.72` | `0.0` | Merah Bata `#A62C2B` + teks putih kapital tebal **`JADI APA`** + garis kuning `#F7C924` tajam (`CanvasTexture` 1024px, `SRGBColorSpace`) |
| Celana Pendek & Rambut | `MeshStandardMaterial` | `0.68–0.75` | `0.0` | Celana navy arang `#243044`; rambut hitam-biru lembut `#1D222B` agar tetap berdimensi saat kena rim light |
| Karapas Kecoak | `MeshStandardMaterial` | `0.42–0.52` | `0.05` | Cokelat karamel cerah `#9E5122` / `#7C3B15` (bukan hitam polos!) agar segmen, mata bulat, dan *cerci* terbaca jelas |
| Sayap Kecoak | `MeshPhysicalMaterial` | `0.24` | `0.0` | Cokelat-amber `#D48A3B` semi-transparan (`opacity: 0.74`, `transparent: true`, `DoubleSide`) dengan `CanvasTexture` urat sayap halus |
| Keramik Dinding & Meja | `MeshStandardMaterial` | `0.38–0.52` | `0.02` | Putih-abu hangat `#ECEBE6` dengan garis nat abu gelap `#9EA4AC` prosedural + normal bevel nat |
| Bercak Minyak Goreng | `MeshPhysicalMaterial` | `0.06` | `0.0` | Kuning-amber mengkilap `#F2B729`, `clearcoat: 1.0`, `clearcoatRoughness: 0.05`, tetesan & lelehan prosedural agar terlihat licin mencolok |
| Bak Wastafel Stainless | `MeshStandardMaterial` | `0.26` | `0.82` | Abu perak `#CFD6DE` dengan brushed grain `CanvasTexture` |
| Sandal Jepit Hijau | `MeshStandardMaterial` | `0.58–0.65` | `0.0` | Sol atas putih bersih `#F4F5F0`, sol bawah & tali Y hijau ikonik Swallow `#23A455` |
| Pintu Kayu Kosan | `MeshStandardMaterial` | `0.66` | `0.0` | Cokelat kayu hangat `#8E5A38` berpanel & serat `CanvasTexture` + gagang logam |

## 3. Resep Pencahayaan Studio 3 Titik + Rim Light
- **Mode Malam Jam 02:00 (`0.00–1.59s`):**
  - `HemisphereLight`: langit biru malam `#4A78B8`, pantulan lantai `#1A2438`, intensitas `0.85`.
  - Moonlight Key (`DirectionalLight` dari jendela kiri-atas): biru perak `#8EC0FF`, intensitas `1.65`, shadow aktif.
  - Warm Rim / Hallway Leak (`PointLight` tipis dekat pintu/saklar): `#A0C8FF` agar siluet jari ke saklar & wajah `MasDimas` tajam terbaca.
- **Mode Lampu Neon Menyala (`1.60–41.28s`):**
  - **Key Light (`DirectionalLight`):** Putih-hangat netral `#FFF9EF`, intensitas `2.4`, shadow map `2048×2048` (`bias -0.0004`, `normalBias 0.02`).
  - **Ceiling Neon Tube (`PointLight` + emissive mesh `#FFFFFF`):** Cahaya atas menyebar rata ke seluruh meja, wastafel, dan dinding keramik, intensitas `3.2`.
  - **Fill Light (`HemisphereLight`):** `#EEF5FF` atas / `#D8C7B2` pantulan hangat bawah, intensitas `1.15`.
  - **Rim Light (`DirectionalLight` dari belakang-samping):** Biru-putih tipis `#CBE4FF`, intensitas `1.15` untuk memisahkan siluet karakter dan kecoak dari latar belakang.
- **Post-Processing (`EffectComposer`):**
  - `RenderPass` -> `UnrealBloomPass(strength: 0.16, radius: 0.35, threshold: 1.05)` (bloom tipis hanya menyentuh tabung neon menyala, kilau minyak, dan garis angin *cyan* bullet-time!) -> `OutputPass` (`AgXToneMapping`, `toneMappingExposure: 1.08`).

## 4. Palet Warna Kontras & Golden Hero Zone
- **Palet Utama:** Crimson `#A62C2B` (kaus), Kuning Emas `#F7C924` (garis kaus, kuah mi, minyak), Hijau Swallow `#23A455` (sandal), Karamel `#9E5122` (kecoak), Cyan Elektrik `#38F0FF` (gelombang angin *cerci* bullet-time), Keramik Terang `#ECEBE6` (latar netral bersih).
- **Golden Hero Zone (`1080×1920`):** `x: 100–900px, y: 260–1250px`. Pastikan wajah ekspresif `MasDimas` di Shot 06 berada pada `y ≈ 420–980px` agar 100% bebas dari subtitle karaoke (`MarginV=380`, pita `y ≈ 1460–1560px`).
