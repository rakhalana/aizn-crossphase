# Bahasa HUD & Spesifikasi 5 Layar (`Aizn Zero: Crossphase`)

Dokumen ini menetapkan tata letak, ukuran huruf tepat, target sentuh, ikonografi kustom, audio UI, dan motion UI untuk seluruh layar pada resolusi desktop `1920x1080` dan mobile landscape `844x390`.

---

## 1. Standar Tipografi & Keterbacaan Mutlak

- **Font Lokal (`public/fonts/*.woff2`, nol CDN eksternal):**
  - Display / Judul / Nama Tokoh / Subtitle Utama: **`Marcellus`**
  - UI & Tubuh Teks: **`Barlow Semi Condensed`** (400, 500, 600, 700)
  - Angka Teknis (Tier 3 / Codex / Angka Damage Axiom): **`IBM Plex Mono`** (500, 600)

| Peran Teks | Desktop (`1920x1080`) | Mobile (`844x390`) | Aturan Keras |
| :--- | :---: | :---: | :--- |
| Lantai minimum (label kecil / badge) | `14px` | `13px` | **Nol teks `< 14px` (desktop) atau `< 13px` (mobile)** |
| Teks tubuh / deskripsi skill | `18px - 20px` | `14px - 15px` | Maksimal 2 baris di kartu HUD battle |
| Nama skill di tombol aksi | `18px - 20px` | `14px - 15px` | Title Case alami, nol all-caps |
| Subtitle Cutscene 3D | `26px` | `18px` | Di atas scrim `#14131E` (`0.84` alpha), maks 2 baris |
| Judul Layar / Nama Stage | `36px - 44px` | `24px - 28px` | `Marcellus`, kontras `>= 4.5:1` |
| Banner Ultimate Cut-In | `44px - 52px` | `30px - 34px` | `Marcellus` + garis/cincin dialek faksi |
| Target sentuh minimum semua tombol | `>= 44x44px` | `>= 44x44px` | Jarak antar tombol `>= 8px` |

- **Kedalaman Bingkai Bersarang:** Maksimal `1` lapis bingkai bermakna per kartu (turun dari 31 lapis di Codex dan 17 lapis di Prep pada baseline).
- **Nol Dekorasi AI:** Nol sudut `chamfer-*` 45 derajat massal, nol teks komentar `//`, nol emoji, nol pill tag bertumpuk, nol garis pemisah kecil-kapital berkilau.

---

## 2. Sistem Kartu Dua Dialek (`E1` - `E2`)

1. **Dialek Axiom (`Kaelen`, `Sera`, `Renji`, `Mira`, `Noel`):**
   - Permukaan porselen matte `#E9E7DF` (opasitas `0.94`), garis rambut `1px` `#8E979E`, sudut presisi `2px`, tanda ukur vernier tipis di tepi atas, aksen kobalt `#3A5A94` atau teal `#2A7A70`.
   - Teks primer `#262A2E` (rasio kontras `11.67:1`).
2. **Dialek Rite (`Lyra`, `Dante`, `Isolde`, `Malakor`, `Vespera`):**
   - Permukaan tinta indigo `#1B1830` (opasitas `0.94`), garis lengkung tipis perunggu `#B08A4A`, aksen sudut busur astrolab halus, tali merah kecil (*tassel*) sebagai indikator giliran aktif.
   - Teks primer putih hangat `#F4F0E8` (rasio kontras `15.14:1`).
3. **Dialek Choir (Musuh Terkorupsi):**
   - Bingkai patah kaca tipis (`#382D54` dengan retakan `#CFC6F0`), tanpa pendaran merah neon.
4. **Pemisah Regu Campuran (Crossphase Seam):**
   - Apabila regu berisi gabungan unit Axiom dan Rite, muncul garis seam vertikal tipis `2px` berwarna `#CFC6F0` tepat di batas antara kelompok faksi, memvisualisasikan tema utama di dalam HUD itu sendiri.

---

## 3. Ikonografi SVG Kustom Terpadu (`E3`)

Seluruh ikon menggunakan garis vektor tunggal `1.75px` (`round` cap untuk Rite, `square` cap untuk Axiom, terpadu dalam `24x24` viewBox):

- **3 Domain:**
  - `Kinetic` (`#D9772B` / `#9A4B12` di porselen): 3 chevron runcing mengarah ke satu titik benturan.
  - `Phase` (`#2FA39A` / `#1B6B64` di porselen): 2 lingkaran bergeser fase dengan garis potong tipis.
  - `Arcane` (`#B8323B` / `#98222B` di porselen): halo berjari-jari 8 sudut menyerupai astrolab.
- **5 Role:**
  - `Vanguard` (perisai pelat lurus), `Striker` (bilah vektor ganda), `Controller` (jangka kalibrasi), `Support` (cawan/kapsul terbelah), `Specialist` (cincin berpotongan garis lurus).
- **11 Status (Hanya Ikon + Angka Sisa Giliran, Nol Persentase):**
  - `Vector Lock` (retikel 3 titik), `Rite Sigil` (cincin segel), `Hex Burn` (bara tiga lidah), `Shield` (busur lengkung), `Seal` (cap lilin silang), `Channeling` (jam pasir/cincin terbuka), `Staggered` (kaca retak), `Speed Up` (panah maju ganda), `Slow` (jangkar pendek), `Defense Down` (perisai retak), `Regen` (kelopak naik).

---

## 4. Komponen Inti Pertempuran (`E4` - `E12`)

### 4.1 Rel SP: Sempoa + Tasbih (`E4`)
- **Konsep:** Satu batang kuningan ramping di bawah tengah HUD memuat **5 manik besar** (gabungan manik sempoa Axiom dan biji tasbih Rite).
- **Interaksi:**
  - Manik terisi bergeser ke kiri (warna perunggu menyala tenang `#D6B577` bertepi `#F4F0E8`).
  - Manik kosong berada di kanan (redup `#4D565E`).
  - Saat pemain menyorot Skill (`-1 SP`), manik paling kanan yang terisi bergetar lembut menuju kanan sebagai pratinjau biaya.
  - Saat Basic Attack dipilih (`+1 SP`), satu manik kosong menyorot lembut sebagai pratinjau tambahan.

### 4.2 Potret Karakter & Cincin HP/Energi (`E5`)
- **Sumber Gambar:** Potret 2D dihasilkan otomatis dari model `.vrm` final di kamera offscreen (pose bust 3/4), dengan kepala atau bahu **sedikit memotong tepi atas bingkai** (*frame-breaking silhouette*).
- **Cincin Konsentris:**
  - **Cincin Luar (HP):** Tebal `5px`, penuh ke kosong searah jarum jam; berubah menjadi warna bahaya lembut (`#C8402D`) saat `< 30%`.
  - **Cincin Dalam (Energi Ultimate):** Tebal `3px`, tanpa angka persentase! Saat penuh, cincin tertutup sempurna, berbunyi **"klik"** logam-kaca, dan muncul **cap segel aktif** (`ULT`) yang siap ditekan.

### 4.3 Ribbon Giliran Horizontal (`E6`)
- Terletak di **atas kiri** layar (menggantikan kotak vertikal `TIMELINE AV` di baseline).
- Menampilkan maksimal `7` potret bulat berurutan dari kiri (giliran aktif) ke kanan.
- **Nol angka AV.** Saat aksi pemain menggeser urutan giliran (*Advance* / *Pushback*), potret musuh/sekutu meluncur halus secara real-time di dalam ribbon menuju posisi barunya selama pratinjau bidikan.

### 4.4 Dial Aksi Melingkar (`E8`)
- Terletak di **kanan bawah** layar, hanya **3 tombol dial melingkar besar** (tanpa panel daftar skill panjang):
  1. **Basic** (`64px` desktop / `52px` mobile) - label nama skill di bawah dial (`>= 18px` desktop / `14px` mobile), tanda `+1` manik kecil.
  2. **Skill** (`72px` desktop / `56px` mobile) - tombol utama, tanda `-1` manik kecil.
  3. **Ultimate** (`76px` desktop / `60px` mobile) - hanya aktif menyala saat cincin energi penuh; jika belum penuh tampil teredam dengan indikator segmen penuh-belumnya.
- Menahan atau mengarahkan kursor pada dial menampilkan **1 kartu ringkas 2 baris** (efek inti + ikon status, nol rumus matematis) tepat di atas dial.

### 4.5 Pratinjau Bidikan & Bar HP Hantu (`E7`)
- Saat membidik musuh:
  - Muncul **cincin target** di lantai bawah kaki musuh (menggantikan spam teks `TAP TO FIRE`).
  - Pada bar HP di atas musuh, bagian HP yang akan hilang berkedip lembut sebagai **Segmen HP Hantu** (*pulsing ghost bar*).
  - Jika Domain cocok, tampil ikon Domain + kata singkat `Strong` atau `Weak` (nol `+20%` / `-20%`).
  - Jika reaksi Crossphase akan terpicu, nama reaksi (`Phase Fracture` / `Resonant Collapse`) tampil bersih di bawah bar HP target dengan tepi seam `#CFC6F0`.

### 4.6 Tipografi Damage Dua Dialek (`E9`)
- **Serangan Axiom:** `Barlow Semi Condensed` Bold / `IBM Plex Mono`, gerak masuk tegas vertikal lalu mengunci tajam (`0.65s`).
- **Serangan Rite:** `Marcellus` bertepi tinta gelap, gerak naik dengan sedikit ayunan alami (`0.75s`).
- **Critical Hit:** Ukuran `+28%` + kilatan cap segel lilin/retikel singkat di belakang angka.
- **Heal:** Warna `#BFE3C9` bertepi `#1E5E42`, melayang lembut ke atas.

### 4.7 Banner Reaksi & Ultimate Cut-In (`E10` - `E11`)
- **Banner Reaksi (`1.2s`):** Strip tipis atas-tengah beraksen `#CFC6F0` menampilkan nama reaksi (`PHASE FRACTURE` / `RESONANT COLLAPSE`). Penjelasan 1 kalimat singkat **hanya tampil pada pemicuan pertama per sesi/stage**, setelah itu hanya judul reaksi.
- **Ultimate Cut-In (`1.4s - 1.8s`):** Strip diagonal *letterbox* sinematik dengan wajah 3D/bust beresolusi tinggi, komposisi tipografi berbeda per faksi (garis kalibrasi presisi untuk Axiom; busur astrolab dan tinta untuk Rite), dan judul Ultimate `44px - 52px` dalam `Marcellus`.

### 4.8 Telegraf Bos (`E12`)
- Berada **langsung di atas bar HP bos** di tengah atas layar: nama aksi bos dalam bahasa alami (contoh: *"Overcharge Salvo"*), ikon Domain, dan bila *Channeling* tampil ikon **Break** bersama meter segmen pemecah yang mudah dibaca.

---

## 5. Wireframe & Spesifikasi 5 Layar Utama

### 5.1 Layar Title (`C0` - Pylon 3)
```text
+----------------------------------------------------------------------+
| [Shards: 120]                                             [Settings] |
|                                                                      |
|                     (Kamera 3D Penuh: Atap Pylon 3,                  |
|                      4 Tokoh Utama Berdiri di Tepi                   |
|                      Langit Senja Menuju Pylon Putus)                |
|                                                                      |
|   AIZN ZERO                                                          |
|   Crossphase                                                         |
|   ----------------------------------------                           |
|   [ Continue ]   [ New Operation ]   [ Codex ]                       |
+----------------------------------------------------------------------+
```
- **Hapus dari Title:** Badge `AIZN-0 BUILD`, `3D: Standard`, `BGM: ON`, daftar 3 fitur, dan teks `Kinetic > Phase > Arcane (+20% Advantage)`. Seluruh layar menyerahkan `> 75%` ruang ke panggung 3D.

### 5.2 Peta Kampanye (`Zero-Meridian Map` - Menggantikan `StageSelectScreen`)
```text
+----------------------------------------------------------------------+
| [<- Title]     ZERO-MERIDIAN SECTOR MAP          [Shards] [Settings] |
+----------------------------------------------------------------------+
|                                      |  STAGE 1                      |
|      (Peta Garis Kota Kanvas         |  Axiom Calibration Yard       |
|       berbasis Sungai Cinder         |  [2 Waves]  [Threat: II]      |
|       & 8 Titik Lokasi Berjalur      |  Siluet musuh: [o] [o] [O]    |
|       dengan Seam Pucat #CFC6F0)     |                               |
|                                      |  "Directorate range deck by   |
|     (1)*---(2)---(3)                 |   Cinder Canal. Expect rigid  |
|             \                        |   gunline suppression."       |
|             (4)---(5)---(6)          |                               |
|                          \           |  [ Deploy to Safehouse -> ]   |
|                          (7)---(8)   |                               |
+----------------------------------------------------------------------+
```
- **Hapus dari Stage Select:** `Encounter: W1: 3 | W2: 3`, `Scale 80%`, dan `Temporary Upgrade Budget: 4 AP`.

### 5.3 Hub Persiapan (`Seam Safehouse` - Menggantikan `PreBattlePrepScreen`)
```text
+----------------------------------------------------------------------+
| [<- Map]    SEAM SAFEHOUSE  -  Stage 1: Axiom Calibration Yard       |
+----------------------------------------------------------------------+
|                                       |  KAELEN VANCE  (Kinetic)     |
|                                       |  Guard  [####.]              |
|      (Panggung 3D Penuh:              |  Power  [#####]              |
|       Interior Depot Trem Cinder      |  Tempo  [###..]              |
|       Kamera Bergeser ke Sudut        |                              |
|       Personal Tokoh Terpilih!)       |  FIELD MODULES (Choose 2/4)  |
|                                       |  [Card 1]  [Card 2]          |
|                                       |  [Card 3]  [Card 4]          |
|                                       |                              |
|  [Kaelen] [Sera] [Lyra] [Dante] [+]   |          [ Start Mission ]   |
+----------------------------------------------------------------------+
```
- Menggantikan teks `HP 624 ATK 204 DEF 124 SPD 115`, `EffRES 10%`, `4/4 AP`, dan `Branch A/B` dengan **3 Meter Pip** (*Guard / Power / Tempo*, 1-5 segmen) serta **"Choose 2 of 4 Field Modules"** berupa 4 kartu taktis ringkas.
- Memperbaiki bug pemotongan nama `"Dr."` menggunakan properti eksplisit `shortName: "Renji"`.
- Saat pemain memilih karakter di dok bawah, kamera 3D meluncur halus (`0.6s`, `cubic-bezier(0.22, 1, 0.36, 1)`) menuju sudut personal karakter tersebut di dalam depot trem.

### 5.4 Battle HUD (`1920x1080` & `844x390`)
```text
+----------------------------------------------------------------------+
| [Turn Ribbon: (K)(S)(E1)(L)(D)(E2)]       [Boss/Target Bar + Break]  |
|                                                        [Auto][2x][||]|
|                                                                      |
|                     (Panggung 3D Pertempuran OTS /                   |
|                      Overview Bersih: >= 75% Ruang                   |
|                      Terbuka, Oklusi Kamera <= 12%)                  |
|                                                                      |
| [Kaelen][Sera] | [Lyra][Dante]     (O)(O)(O)( )( )    (Bas)(Skl)(Ult)|
|   (Axiom)    seam    (Rite)         SP Abacus-Bead      Action Dials |
+----------------------------------------------------------------------+
```
- **Mobile `844x390`:** Kartu regu bawah dikompakkan menjadi 4 cincin potret (`52px`) dengan nama pendek muncul pada unit aktif; Ribbon Giliran menampilkan 5 potret terdepan; Dial Aksi menjaga diameter `>= 48px` dengan jarak `10px`.
- **Opsi Tier 3 (`Show combat numbers`):** Default **MATI** di Settings. Bila dihidupkan, Inspect Drawer menampilkan angka mentah (`HP`, `ATK`, `DEF`, `SPD`, `AV`, `Crit`, `EffRES`).

### 5.5 Cutscene 3D (`E13`)
- Dua bilah *letterbox* tipis (`7%` atas dan `7%` bawah) membingkai adegan 3D ber-kamera *shot-reverse-shot*.
- Area bawah dilapisi gradien *scrim* gelap `#14131E` (`0% -> 86%` alpha) tanpa kotak bingkai kaku.
- Nama pembicara memakai dialek faksi (`Marcellus` + garis tipis kobalt/perunggu); dialog memakai `26px` desktop (`18px` mobile), maksimal 2 baris, kontras `16.18:1`.
- **Hapus total:** label debug `Stage 1 // Pre-Battle Briefing`, `// Carbine Raised`, dan `Tap / Space >>` (ganti dengan indikator kelopak kecil diam di sudut kanan bawah).

### 5.6 Codex Dossier & Settings
- **Codex Dossier:** Tampilan 2 kolom berkonsep arsip fisik (kiri: indeks 10 Tokoh, Faksi, Dunia, Reaksi; kanan: lembaran porselen untuk Axiom atau perkamen `#EFE8DA` untuk Rite). Angka statistik mentah penuh (Tier 3) tersedia secara wajar di halaman profil tokoh.
- **Settings:** Drawer bersih berisi: Kualitas Grafis (`Low / Standard / High`), Volume BGM & SFX, Bahasa (`English`), dan sakelar **`Show combat numbers` (Default: OFF)**.

---

## 6. Audio UI (`E15`) & Motion UI (`E16`)

### Audio UI (Dua Dialek Sintesis/Foley)
- **Tombol Axiom:** Klik mekanis kering (*relay/caliper tick*), frekuensi bersih tanpa dengung panjang.
- **Tombol Rite:** Ketukan kayu-kertas ringan atau denting perunggu lembut dengan ekor gema `120ms`.
- **Perubahan Manik SP:** Bunyi gesekan manik kayu/kuningan pendek (*clack*).
- **Ultimate Siap:** Bunyi kunci logam bertemu denting kaca tinggi (`180ms`).
- **Transisi Layar Crossphase:** Desis tipis membelah layar mengikuti garis seam `#CFC6F0`.

### Motion UI (`prefers-reduced-motion` Dihormati)
- Kurva utama: `cubic-bezier(0.22, 1, 0.36, 1)` (presisi cepat melambat halus, nol memantul kartun).
- Transisi antar layar: garis seam pucat `#CFC6F0` menyapu layar selama `240ms`.
- Penggeseran potret di Ribbon Giliran: `220ms` transformasi GPU (`transform` & `opacity` saja, nol animasi layout `width/top`).
- Jika `prefers-reduced-motion: reduce` aktif, seluruh transisi berubah ke *crossfade* `120ms` tanpa guncangan kamera atau geser cepat.
