# STYLE.md — Resep Visual Stylized Semi-Matte / Asset-First 3D (Jadi Apa v5.1)

Dokumen ini mengunci 1 bahasa visual tunggal untuk seluruh 4 semesta channel **Jadi Apa** (**@jadiapa3d**): **Stylized Semi-Matte 3D** berbasis **Multi-Source CC0 Assets** yang disatukan lewat `core/material_unifier.js` (`roughness 0.55–0.75`) dan karakter hero **MPFB2 + 52 ARKit**.

---

## 1. Standar Anti-Slop v5.1 (WAJIB Dipatuhi Lintas Episode)
1. **Lived-In World & Penyatuan Material (`unifyMaterial()`):**
   - Setiap ruangan wajib hidup dengan ~12–18 properti CC0 (Poly Haven, Kenney.nl, Quaternius) yang disatukan melalui `core/material_unifier.js` (`roughness 0.55–0.75`, mata/kaca tetap glossy `0.08–0.18`, logam satin-matte) plus *contact AO* pada pertemuan dinding/meja/rak.
2. **Pencahayaan Sinematik Ringan (1 HDRI + 1 Key + 1 Rim + Soft Face Bounce):**
   - **Mode Malam Jam 02:00 (`0.00–1.59s`):** Biru malam safir-indigo dramatis (`#091632`, moonlight key `#356CE8` + rim biru-perak `#4A86FF`, lampu plafon OFF, LED saklar Broco menyala).
   - **Mode Lampu Plafon Menyala (`1.60–41.28s`):** **1 Poly Haven 1K HDRI** (`small_empty_room_3_1k.hdr`) + **1 Warm Overhead Key Light** (`#FFE3B5`, PCF soft shadows) + **1 Cool Midnight Rim Light** (`#6CA3FF`) + **Soft Face Bounce Fill** (`#FFE8CC`) agar wajah & ekspresi ARKit Mas Dimas selalu cerah terbaca.
3. **Karakter Hero MPFB2 + Properti Anti-Clipping:**
   - **`MasDimas` (`assets/mas_dimas/mas_dimas.glb`):** `23.4K` tris, `163` bones, **52 Apple ARKit `morphTargets`** serempak di wajah, alis, dan bulu mata (`calm`, `shock`, `angry`, `terror` + retraksi lidah — 0% stiker 2D), rambut matte (`roughness = 0.85`) bervolume di mahkota atas-depan, kaus `"JADI APA"` + garis kuning tajam (`anisotropy = 8`), nyeker di `y = 0.0`, serta grip properti di sisi dalam telapak tangan (`hand_socket_R`, `attachSandalToRightHand()`).
   - **`KecoakClay`:** Karapas karamel bersegmen, mata glossy, 2 antena lentur, 6 kaki beruas, 2 *cerci* belakang, dan 2 sayap amber semi-transparan berurat.
   - **`SandalIjo`:** Alas atas hijau beralur (`#2B8E5B`), sol bawah tebal putih gading (`#EBE8DF`), dan tali Y hijau mulus.
4. **Efek VFX Organik & Ekspresi Klimaks Jujur:**
   - **Efek Angin *Cerci*:** Pita angin *cyan* tipis, melengkung, semi-transparan (`createWindRibbonTexture()`) menyapu dari ayunan sandal ke *cerci* kecoak.
   - **Celah Gelap Rak Piring:** Garis bayangan sempit natural (`2.4 cm`) di tepi atas keramik putih bernat; bercak minyak goreng kuning *glossy* (`clearcoat: 1.0`) tepat di tengah jalur lari vertikal 90°.
   - **Ekspresi `terror` Klimaks:** `mouthFunnel = 0.0`, bukaan `jaw` + `mouthStretch` lebar + `eyeWide` + `browInnerUp` + retraksi lidah ke dalam mulut — terlihat panik ketakutan secara alami.

---

## 2. Resep Material & Shader (`core/materials_clay.js`)
| Permukaan | Tipe Material | Roughness | Metalness | Catatan Taktil |
|---|---|---|---|---|
| Kulit `MasDimas` | `MeshStandardMaterial` | `0.62` | `0.0` | Hangat Asia Tenggara `#DDA074`, clay micro-normal map |
| Kaus `"JADI APA"` | `MeshStandardMaterial` | `0.72` | `0.0` | Merah Bata `#A62C2B` kontinyu pada torso *lofted*, teks putih tebal **`JADI APA`** + garis kuning `#F5C62E` |
| Celana Pendek & Rambut | `MeshStandardMaterial` | `0.62–0.76` | `0.0` | Celana charcoal `#363B40`; rambut hitam berhelai `#1C1F24` + aksen gelap `#16191E` |
| Karapas `KecoakClay` | `MeshStandardMaterial` | `0.54–0.60` | `0.0` | Cokelat karamel hangat `#A65D34` / `#B56B3E`, alur segmen gelap `#562810`, mata putih glossy `#FAF8F4` |
| Sayap Dalam Kecoak | `MeshPhysicalMaterial` | `0.25` | `0.0` | Cokelat-amber semi-transparan berurat (`DoubleSide`) |
| Dinding Plester Kosan | `MeshStandardMaterial` | `0.78` | `0.0` | Plester krem hangat bertekstur trowel + gradasi AO sudut |
| Keramik Dinding & Meja | `MeshStandardMaterial` | `0.42–0.50` | `0.03` | Putih-abu `#EFEFE9` + nat tegas `#697380` + bevel normal map |
| Bercak Minyak Goreng | `MeshPhysicalMaterial` | `0.05` | `0.02` | Kuning-amber `#F0AC14`, `clearcoat: 1.0`, tetesan 3D mengkilap |
| `SandalIjo` | `MeshStandardMaterial` | `0.56–0.68` | `0.0` | Alas atas hijau beralur `#2B8E5B` + tali Y hijau berusuk `#288554` + sol bawah putih gading `#EBE8DF` |

---

## 3. Golden Hero Zone 9:16 (`1080×1920`)
- **Golden Hero Zone:** `x: 100–900px, y: 260–1250px`.
- Wajah panik `MasDimas` di klimaks Shot 06 wajib berada di tengah-atas Golden Hero Zone (`y ≈ 520–800px`), 100% aman di atas pita subtitle karaoke (`MarginV=380`, `y ≈ 1460–1540px`).
