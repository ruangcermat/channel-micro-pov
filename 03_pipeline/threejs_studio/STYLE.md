# STYLE.md — Resep Visual Tactile Matte Clay / Stylized Toy 3D (Jadi Apa v5.0 — Anti-Slop Standard)

Dokumen ini mengunci 1 bahasa visual tunggal untuk seluruh 4 semesta channel **Jadi Apa** (**@jadiapa3d**): **Tactile Matte Clay / Stylized Toy 3D** yang taktil, berdimensi, hangat, kontras, dan bebas dari tampilan "AI slop / dinding datar polos".

---

## 1. Standar Anti-Slop (WAJIB Dipatuhi Lintas Episode)
1. **Dinding Bertekstur & Corner Ambient Occlusion (Anti-Dinding Polos):**
   - DILARANG menggunakan warna solid datar untuk dinding ruangan. Gunakan `createPlasterWallMaterial()` (tekstur plester kosan taktil + *micro-stucco normal map* + gradasi AO sudut plafon/lantai/dinding) ditambah strip *contact AO* lembut di pertemuan meja-dinding, bawah kabinet, dan tepi bawah rak piring.
2. **Pencahayaan 3 Titik + Rim Light Kuat + Soft Shadows (`2048×2048`):**
   - **Mode Malam Jam 02:00 (`0.00–1.59s`):** Gelap biru malam safir-indigo dramatis dan kaya (`#07142E`, moonlight key `#2E72FF` + rim biru-perak `#82C8FF`, kontras bayangan dalam — BUKAN abu-abu kusam!).
   - **Mode Lampu Neon Menyala (`1.60–41.28s`):** Kontras tajam seketika saat saklar ditekan — *warm-neutral studio key* (`#FFF6E6`, shadow map `2048×2048` soft), overhead neon fill terukur, dan **rim light tegas (`#BCE0FF`)** untuk memisahkan siluet `MasDimas` dan `KecoakClay` dari latar belakang.
   - **Bloom Terbatas:** `UnrealBloomPass` dengan ambang tinggi (`threshold: 1.55`, `strength: 0.14`) agar HANYA tabung neon menyala & pita angin *cyan* yang berpendar — nol *milky washout* pada keramik atau kulit.
3. **Geometri Karakter Hasil Rekonstruksi `img2threejs` (Bukan Tabung Sosis / Bola Tumpuk):**
   - **`MasDimas`:** Kepala & rahang terpahat, 22 helai rambut *textured crop* meruncing (`buildTaperedLockGeometry`), torso kaus *lofted* kontinyu tanpa garis jahitan UV, lengan meruncing + **telapak tangan lengkap 5 jari** yang menggenggam gelas/sandal bebas kliping, celana pendek charcoal `#363B40`, kaki nyeker 5 jari.
   - **`KecoakClay`:** Kepala bulat karamel + mata putih besar ekspresif + 2 antena melengkung + pronotum & 2 pelat sayap punggung (*elytra*) berjahitan tengah + segmen perut beralur + 6 kaki beruas + 2 *cerci* belakang + 2 sayap dalam amber semi-transparan berurat.
   - **`SandalIjo`:** Alas atas **hijau matte beralur konsentris (`#2B8E5B`)**, sol bawah tebal **putih gading (`#EBE8DF`)**, dan **1 tali Y hijau melengkung mulus menyatu** tanpa patah.
4. **Efek VFX Organik & Ekspresi Klimaks Jujur:**
   - **Efek Angin *Cerci*:** Wajib berupa **pita angin *cyan* tipis, melengkung, semi-transparan** (`createWindRibbonTexture()`) yang menyapu turun dari arah ayunan sandal hijau ke *cerci* kecoak — DILARANG batang kaku lurus.
   - **Celah Gelap Rak Piring:** Berupa **garis bayangan sempit natural (`~2.2 cm`) di tepi atas frame**, bukan balok hitam besar yang memakan tengah layar; keramik putih bernat & bercak minyak kuning *glossy* tetap mendominasi tengah layar.
   - **Ekspresi `terror` Klimaks:** Wajib terbaca 100% **panik ketakutan ekstrem** — mata melotot dengan pupil mengecil titik, alis terangkat panik (`/ \`) + kerut dahi, mulut menganga lebar melengkung turun berteriak ngeri (DILARANG melengkung seperti senyum `:D`!).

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
