# Tahap 0: Baseline Audit & Bukti Terukur (`Aizn Zero: Crossphase`)

Dokumen ini mencatat kondisi aktual build sebelum overhaul visual, UI, cutscene, dan model 3D dimulai. Tidak ada kode produksi yang diubah pada Tahap 0 (`R1`). Seluruh angka di bawah berasal dari pengukuran langsung di browser (`1920x1080` dan `844x390`), skrip proyeksi kamera Three.js, dan audit statis kode sumber.

---

## 1. Keputusan Terkunci dari User (Prasyarat Tahap 0-6)

| Topik | Keputusan Terkunci | Catatan Penerapan |
| :--- | :--- | :--- |
| **Bahasa Game** | **Full English** | Ditulis ulang menjadi kalimat natural, ringkas, dan bebas jargon internal (Kebijakan Informasi 3 Tingkat). |
| **Sumber Model 3D Humanoid** | **Rute C: Hybrid (VRoid Studio + Blender)** | VRoid sebagai dasar wajah/rig/ekspresi/spring bone; Blender untuk perapian kostum 3 lapis, prop/senjata, dan bake `_SMOOTH_NORMAL`. |
| **Anggaran Segitiga (`REQ-MDL-003`)** | **Balanced Tier (Perlu Validasi Profiling)** | Target `<= 8.500` tris/hero (batas keras `<= 10.000` tris/hero), musuh humanoid `<= 6.000` tris, boss `<= 11.000` tris; divalidasi di GPU terintegrasi dengan 8 unit pada Tahap 4 & 6. |
| **Prinsip Visual Inti** | **Dua Cara Memandang Waktu** | *Axiom* memproyeksikan masa depan (lintasan putus-putus, tanda ukur, garis lurus); *Rite* menambatkan masa lalu (segel menetap, cincin, jejak tinta/abu); *Crossphase* adalah titik temu keduanya dengan seam pucat `#CFC6F0`. |
| **Terminologi Kanon** | **Zero Banned Terms** | Tidak menggunakan istilah eksplisit terlarang pada teks game, UI, kode, atau dokumen. |

---

## 2. Daftar Tangkapan Layar Baseline (`docs/08-overhaul/baseline/`)

Sebanyak **14 screenshot** diambil langsung dari dev server (`http://localhost:5179/`) pada viewport desktop `1920x1080` dan mobile landscape `844x390`:

| Layar | Desktop (`1920x1080`) | Mobile Landscape (`844x390`) |
| :--- | :--- | :--- |
| **Title Screen** | [01-title-1920x1080.png](./baseline/01-title-1920x1080.png) | [01-title-844x390.png](./baseline/01-title-844x390.png) |
| **Stage Select** | [02-stage-select-1920x1080.png](./baseline/02-stage-select-1920x1080.png) | [02-stage-select-844x390.png](./baseline/02-stage-select-844x390.png) |
| **Pre-Battle Prep** | [03-prep-1920x1080.png](./baseline/03-prep-1920x1080.png) | [03-prep-844x390.png](./baseline/03-prep-844x390.png) |
| **Cutscene (Stage 1)** | [04-cutscene-1920x1080.png](./baseline/04-cutscene-1920x1080.png) | [04-cutscene-844x390.png](./baseline/04-cutscene-844x390.png) |
| **Battle (Over-the-Shoulder)** | [05-battle-ots-1920x1080.png](./baseline/05-battle-ots-1920x1080.png) | [05-battle-ots-844x390.png](./baseline/05-battle-ots-844x390.png) |
| **Character Codex** | [06-codex-1920x1080.png](./baseline/06-codex-1920x1080.png) | [06-codex-844x390.png](./baseline/06-codex-844x390.png) |
| **Battle (Overview)** | [07-battle-overview-1920x1080.png](./baseline/07-battle-overview-1920x1080.png) | *(cakupan utama pada 1080p)* |
| **Battle (Wireframe Shield)** | [08-battle-wireframe-shield-1920x1080.png](./baseline/08-battle-wireframe-shield-1920x1080.png) | *(cakupan utama pada 1080p)* |

---

## 3. Inventaris Masalah Terukur (Tahap 0.2a - 0.2f)

### 3.1 Audit Ukuran Teks Komputasi di Browser (`0.2a`, Target `>= 14px` di 1080p & `>= 13px` di 844x390)

Diukur langsung melalui `getComputedStyle(el).fontSize` pada seluruh simpul teks aktif yang terlihat di DOM:

| Layar | Viewport | Total Teks Terlihat | Teks `< 14px` | Teks `< 13px` | Ukuran Minimum | Kotak Border Bersarang `>= 3` Lapis |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Title** | `1920x1080` | `50` | **`46` (92.0%)** | `46` | `10px` | `0` |
| **Stage Select** | `1920x1080` | `133` | **`124` (93.2%)** | `124` | `9px` | `0` |
| **Pre-Battle Prep** | `1920x1080` | `162` | **`157` (96.9%)** | `157` | `10px` | **`17`** |
| **Cutscene (Stage 1)** | `1920x1080` | `13` | **`11` (84.6%)** | `11` | `11px` *(dialog body: `16px`)* | `0` |
| **Battle (OTS)** | `1920x1080` | `87` | **`87` (100.0%)** | `87` | `9px` | **`5`** |
| **Character Codex** | `1920x1080` | `116` | **`113` (97.4%)** | `113` | `10px` | **`31`** |
| **Title (Mobile)** | `844x390` | `50` | `46` | **`46` (92.0%)** | `10px` | `0` |
| **Stage Select (Mobile)** | `844x390` | `133` | `124` | **`124` (93.2%)** | `9px` | `0` |
| **Prep (Mobile)** | `844x390` | `162` | `157` | **`157` (96.9%)** | `10px` | `17` |
| **Cutscene (Mobile)** | `844x390` | `13` | `11` | **`11` (84.6%)** | `11px` | `0` |
| **Battle (Mobile)** | `844x390` | `108` | `108` | **`108` (100.0%)** | `9px` *(20 tombol `< 44px`)* | `5` |
| **Codex (Mobile)** | `844x390` | `116` | `113` | **`113` (97.4%)** | `10px` | `31` |

Audit statis kode sumber: ditemukan **215 baris** pemakaian kelas `text-xs` atau `text-[8..13px]` di **17 file `.tsx`** (terbanyak di `PreBattlePrepScreen.tsx`: 42, `BattleScreen.tsx`: 35, `CodexScreen.tsx`: 34, `LocalDraftScreen.tsx`: 29, `TitleScreen.tsx`: 16).

### 3.2 String Angka Internal, Jargon Sistem & Gaya Komentar Kode (`0.2b`)

| File & Baris | Teks yang Tampil ke Pemain Sekarang | Masalah Utama |
| :--- | :--- | :--- |
| [TitleScreen.tsx:125](file:///D:/playground2/aizntbase/src/ui/screens/TitleScreen.tsx#L125) | `Aizn-0 Build` | Label debug tampil di pojok layar pemain. |
| [TitleScreen.tsx:153-163](file:///D:/playground2/aizntbase/src/ui/screens/TitleScreen.tsx#L153-L163) | `3D: Standard`, `BGM: ON` | Kontrol teknis tersebar di Title alih-alih di Settings. |
| [TitleScreen.tsx:277](file:///D:/playground2/aizntbase/src/ui/screens/TitleScreen.tsx#L277) | `Kinetic > Phase > Arcane > Kinetic (+20% Advantage)` | Rumus mekanik mentah ditempel di footer Title. |
| [StageSelectScreen.tsx:96-99](file:///D:/playground2/aizntbase/src/ui/screens/StageSelectScreen.tsx#L96-L99) | `Encounter: W1: 3 \| W2: 3` | Kode internal wave tanpa konteks visual. |
| [StageSelectScreen.tsx:149](file:///D:/playground2/aizntbase/src/ui/screens/StageSelectScreen.tsx#L149) | `Temporary Upgrade Budget: 4 AP` | Istilah sistem internal diulang 8 kali pada grid kartu kosong. |
| [PreBattlePrepScreen.tsx:252](file:///D:/playground2/aizntbase/src/ui/screens/PreBattlePrepScreen.tsx#L252) | `Scale 80%` | Multiplier skala internal tampil mentah. |
| [PreBattlePrepScreen.tsx:336-352](file:///D:/playground2/aizntbase/src/ui/screens/PreBattlePrepScreen.tsx#L336-L352) & [491-616](file:///D:/playground2/aizntbase/src/ui/screens/PreBattlePrepScreen.tsx#L491-L616) | `HP 624 ATK 204 DEF 124 SPD 115`, `EffRES 10%`, `4 / 4 AP`, `1 AP`, `2 AP`, `Branch A`, `Branch B`, `+14 SPD` | Tumpukan angka mentah dan terminologi konfigurasi dalam 3 kolom kotak bersarang. *(Ditemukan juga bug tampilan: `Dr. Renji Takeda` terpotong menjadi `"Dr."` karena `split(' ')[0]`.)* |
| [ActionBar.tsx:22](file:///D:/playground2/aizntbase/src/ui/components/ActionBar.tsx#L22) & [55-68](file:///D:/playground2/aizntbase/src/ui/components/ActionBar.tsx#L55-L68) | `TIMELINE AV`, `0 -> 81`, `-6`, `16 -> 23`, `-3` | Angka Action Value internal mendominasi sisi kiri battle. |
| [TacticalPreviewBar.tsx:58-151](file:///D:/playground2/aizntbase/src/ui/components/TacticalPreviewBar.tsx#L58-L151) | `Est 159 (Crit 239 @ 10%)`, `Advantage +20%`, `Resist -20%`, `Pushback -8%`, `Advance +35%` | Angka kalkulator internal memenuhi bawah tengah arena (berasal dari Pilar C lama). |
| [BattleScreen.tsx:631](file:///D:/playground2/aizntbase/src/ui/screens/BattleScreen.tsx#L631), [1002](file:///D:/playground2/aizntbase/src/ui/screens/BattleScreen.tsx#L1002), [1029-1036](file:///D:/playground2/aizntbase/src/ui/screens/BattleScreen.tsx#L1029-L1036), [1098](file:///D:/playground2/aizntbase/src/ui/screens/BattleScreen.tsx#L1098) | `TAP TO FIRE`, `Stage 1 // Pre-Battle Briefing`, `Campaign Complete // Emblem Unlocked` | Gaya komentar kode `//` dan label mekanik `TAP TO FIRE` tampil di layar pemain. |
| [DialogueOverlay.tsx:184](file:///D:/playground2/aizntbase/src/ui/components/DialogueOverlay.tsx#L184) & [199-203](file:///D:/playground2/aizntbase/src/ui/components/DialogueOverlay.tsx#L199-L203) | `// Carbine Raised`, `Tap / Space to Continue >>`, kartu potret 2D | Label debug mood dan kartu potret 2D menggandakan karakter 3D yang berdiri kaku di belakang. |
| [InspectDrawer.tsx:85-115](file:///D:/playground2/aizntbase/src/ui/components/InspectDrawer.tsx#L85-L115) | `Current AV`, `Crit Rate`, `Effect Hit`, `Effect RES` | Angka mentah terbuka tanpa toggle `Show combat numbers`. |

### 3.3 Chamfer Seragam, Kotak Bersarang & Warna Default Tailwind (`0.2c`)

- **Chamfer chrome:** `80` pemakaian kelas `chamfer-card`, `chamfer-blade`, dan `chamfer-chip` di 12 file `.tsx` (`BattleScreen.tsx`: 30, `CodexScreen.tsx`: 12, `TitleScreen.tsx`: 10, `DialogueOverlay.tsx`: 7, `StageSelectScreen.tsx`: 6).
- **Warna bawaan Tailwind:** **`408` baris** di `src/**/*.tsx` memakai utilitas warna default Tailwind (`sky-*`, `rose-*`, `amber-*`, `slate-*`, `cyan-*`, `emerald-*`, `orange-*`), menghasilkan dominasi seragam biru-gelap + cyan/crimson/amber neon.
- **Kotak bersarang `>= 3` lapis:** terukur di DOM pada `CodexScreen` (`31` elemen), `PreBattlePrepScreen` (`17` elemen), dan `BattleScreen` (`5` elemen).

### 3.4 Pengukuran Oklusi Kamera Over-the-Shoulder (`0.2d`, Target `REQ-CAM-001 <= 12%`)

Diukur dengan proyeksi bounding box 3D aktual dari `CameraRig.focusOverShoulder` (`FOV 39`, posisi `activePos + (-2.25, 1.68, zOffset)`) terhadap seluruh 4 slot `Team A`:

| Unit Aktif (`Team A`) | Oklusi Unit Aktif (`1080p`) | Total Oklusi Sekutu Depan (`1080p`) | Total Oklusi Sekutu Depan (`844x390`) | Status vs Target (`<= 12%`) |
| :--- | :---: | :---: | :---: | :---: |
| **Slot 0 (Kaelen)** | `25.3%` | **`46.7%`** *(Kaelen 25.3% + Sera 12.5% + Lyra 8.9%)* | `47.3%` | **FAIL** |
| **Slot 1 (Sera)** | `21.3%` | **`48.8%`** *(Sera 21.3% + Lyra 27.5%)* | `41.3%` | **FAIL** *(terlihat langsung di [05-battle-ots-1920x1080.png](./baseline/05-battle-ots-1920x1080.png))* |
| **Slot 2 (Lyra)** | `24.8%` | **`101.5%`** *(Dante Slot 3 menutup 74.2% lensa!)* | `92.3%` | **FAIL KRITIS** |
| **Slot 3 (Dante)** | `20.3%` | **`36.8%`** *(Dante 20.3% + Lyra 12.1% + Sera 4.5%)* | `32.5%` | **FAIL** |

### 3.5 Wireframe Debug & Efek Additive Polos (`0.2e`)

- **[AnimeActorUnit.ts:204-210](file:///D:/playground2/aizntbase/src/scene/AnimeActorUnit.ts#L204-L210):** `shieldDome` memakai `new THREE.IcosahedronGeometry(1.12, 1)` dengan **`wireframe: true`** dan `AdditiveBlending`. Hasilnya tampak langsung pada [08-battle-wireframe-shield-1920x1080.png](./baseline/08-battle-wireframe-shield-1920x1080.png) sebagai sangkar garis emas/cyan ala debug collider.
- **[StageBackdropBuilder.ts:146-252](file:///D:/playground2/aizntbase/src/scene/StageBackdropBuilder.ts#L146-L252):** Dekorasi latar memakai 4 `TorusGeometry` polos dengan `AdditiveBlending` + menara `BoxGeometry` homogen tanpa kedalaman 3 lapis.
- **[VfxManager.ts:94-220](file:///D:/playground2/aizntbase/src/scene/VfxManager.ts#L94-L220):** Seluruh pool VFX (`OctahedronGeometry`, `RingGeometry`, `CylinderGeometry`) murni primitif warna datar `AdditiveBlending` tanpa tekstur lukis, pita UV-scroll, atau flipbook.

### 3.6 Font Eksternal CDN Google (`0.2f`)

- **[index.html:9-12](file:///D:/playground2/aizntbase/index.html#L9-L12):** Memuat `Chakra Petch` dan `Plus Jakarta Sans` dari `https://fonts.googleapis.com` dan `https://fonts.gstatic.com`.
- **Risiko:** Gagal total saat perangkat mobile/Capacitor berjalan offline, melanggar `REQ-UI-005`.

### 3.7 Pemeriksaan Visual Tambahan dari Tangkapan Layar

- **Karakter Primitif & Clipping ([01-title-1920x1080.png](./baseline/01-title-1920x1080.png), [05-battle-ots-1920x1080.png](./baseline/05-battle-ots-1920x1080.png)):** Seluruh karakter tampil seperti boneka silinder/kotak; kerudung Lyra memotong area mata; pada Title, Kaelen tertutup di belakang Sera.
- **Cutscene Tidak Saling Bicara ([04-cutscene-1920x1080.png](./baseline/04-cutscene-1920x1080.png)):** Kaelen berbicara mengancam *Rite Wardens* (Lyra & Dante) sementara seluruh 4 karakter berdiri berjajar di sisi kiri menghadap musuh; dialog mengulang potret lewat kartu 2D di bawah.
- **Stage Select & Prep Kosong/Penuh Kotak ([02-stage-select-1920x1080.png](./baseline/02-stage-select-1920x1080.png), [03-prep-1920x1080.png](./baseline/03-prep-1920x1080.png)):** 8 kartu Stage Select didominasi ruang gelap kosong; Prep tampil seperti formulir dashboard 3 kolom.

---

## 4. Status Verifikasi Tahap 0

- **Terverifikasi langsung:** 14 screenshot (`1920x1080` & `844x390`), pengukuran DOM `getComputedStyle` di browser Chromium preview, pengukuran matematis proyeksi bounding box oklusi kamera OTS, serta audit grep statis `src/` dan `index.html`.
- **Belum diuji pada Tahap 0:** Profiling FPS 8 unit di GPU terintegrasi dan uji offline Capacitor (dijadwalkan di Tahap 4 & 6).
- **Kode produksi diubah:** `0` file (100% patuh `R1`).

---

## 5. Langkah Berikutnya: Tahap 1 (Visual Compendium, `DESIGN.md`, `PRODUCT.md`, `palette.json` & `scripts/palette-lint.mjs`)

Setelah ringkasan Tahap 0 ini ditinjau, kita siap masuk ke **Tahap 1 & 1B**:
1. Membangun `docs/08-overhaul/10-visual-compendium/palette.json` + **`scripts/palette-lint.mjs`** (validasi nol warna Tailwind, jarak CIEDE2000 `>= 15` antar karakter, kontras UI `>= 4.5:1`).
2. Menulis `DESIGN.md`, `PRODUCT.md`, `docs/08-overhaul/01-visual-compendium.md` (termasuk revisi Pilar C -> *Readable Outcomes* + uji 3 pasangan font), serta `docs/08-overhaul/10-visual-compendium/lore-change-proposals.md`.
3. Menyusun lembar karakter lengkap (4 starter terlebih dahulu) + papan mood & konsep referensi via `image-generator`.
