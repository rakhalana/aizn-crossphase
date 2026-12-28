# Master Plan v2: Aizn Zero: Crossphase

**Tujuan:** mengubah *Aizn Zero: Crossphase* dari prototipe greybox menjadi game turn-based anime 3D **"HSR-lite"** yang layak main di mobile landscape (`844x390`) dan web desktop (`1920x1080`), berlandaskan **Standar Karakter & Presentasi Blocky-Stylized v2.4** yang telah terverifikasi pada Kaelen Vance.

> [!NOTE]
> **Status Pembaruan (v1 -> v2):** Dokumen ini memperbarui Master Plan v1 (commit `b167301`) berdasarkan pekerjaan yang sudah selesai di **Fase 0 (`9a5e667`, `f8ba2c5`, `4cdfb1b`)**, penyelesaian dan persetujuan **Prototipe Referensi Kaelen Blocky v2.4 (`?proto=blocky`)**, serta penyatuan seluruh dokumentasi repo pada tahap **M0.5**. Standar teknis karakter dikunci di [06-character-standard-v24.md](./06-character-standard-v24.md).

---

## 0. Ringkasan Status & Keputusan Terkunci

### 0.1 Status Capaian Saat Ini

| Tonggak | Status | Bukti Terverifikasi |
| :--- | :---: | :--- |
| **M0 (`M0-01`..`M0-05`)** | **SELESAI** | Commit `9a5e667`, `f8ba2c5`, `4cdfb1b` (content gate, save guard, `GLOSSARY.md`, `palette-lint.mjs` 0 pelanggaran Tailwind, 15/15 WCAG PASS, font WOFF2 lokal). |
| **Prototipe Referensi Kaelen v2.4 (`M0-07`, `M0-08`)** | **SELESAI & DISETUJUI** | Sandbox `?proto=blocky` (`src/proto/`): `10` draw calls hero (`<= 12`), **`60 FPS avg`** mobile `844x390` (`50-53` DC total), `47/47` unit test lulus, 8 ekspresi UV + `iconMode`, 6 klip grounding `0.05s`, paket 5 aset 2D studio, Skill 1 kamera + `0.08s` hit-stop, Ultimate 2 fase (Cut-In 4-lapis 6-frame + Zoom-Lock + Domain Shift + Total Damage akumulatif + `8` audio `.wav` lokal + `0` tombol DOM). |
| **M0.5 Penyatuan Dokumentasi Repo** | **SELESAI** | Seluruh dokumen VRM/Route C/HUD/font lama ditimpa menjadi 1 sumber kebenaran: `PRODUCT.md`, `DESIGN.md`, `06-character-standard-v24.md`, `03-requirements.md`, `04-model-pipeline.md`, `traceability-matrix.md`, `docs/06-*`, `docs/07-*`, `docs/01-*`, `docs/README.md`, kompendium, 4 lembar hero awal, dan 5 resep produksi. |
| **M1 (Sistem, Progresi, Battle HUD v2.4, Tutorial, i18n)** | **BERIKUTNYA** | Siap dikerjakan begitu M0.5 & (opsional) commit prototipe disetujui. |
| **M2 (Golden Stage 1: Shared Rig Kit + 4 Hero + C1 + Audio)** | **TERJADWAL** | Ekstrak `Shared Blocky Rig Kit` dari `src/proto/` dulu, promosikan Kaelen, baru bangun Sera, Lyra, Dante, dan Choir Stigmatist sesuai standar v2.4. |

### 0.2 Strategi Inti (Diperbarui)

1. **Dokumentasi & Standar Terkunci Dulu, Jangan Terburu-buru Ubah Hero Lain:** Semua hero berikutnya wajib mengikuti [06-character-standard-v24.md](./06-character-standard-v24.md) dan memakai `Shared Blocky Rig Kit` (`src/scene/rig/`) agar konsisten dan hemat biaya.
2. **Satu Stage Memukau Lebih Penting dari Delapan Stage Greybox:** Tutorial `T0` + Stage 1 (`Axiom Yard`) mencapai kualitas final di `M2` sebelum membuka Stage 2-8.
3. **Sistem & HUD v2.4 Dulu (`M1`), Lalu Skala Produksi Hero & Arena (`M2`):** Memastikan seluruh ikon, potret `64x64`, pop-out Kartu Party, dan pratinjau `Stagger` langsung cocok ke layout final.
4. **Nol Aset Placeholder Terlihat Pemain:** Konten hanya terbuka lewat content gate jika aset 3D, 5 aset studio 2D, audio lokal, dan blocking cutscene sudah lulus gate kualitas.

### 0.3 Nasib 10 Perbaikan Cepat dari Kritik 2

| Perbaikan Cepat | Dilebur ke | Alasan |
| :--- | :---: | :--- |
| Konfirmasi Exit di battle | M1 (Pause menu) | Diganti menu pause lengkap |
| Skip cutscene jika stage sudah clear | M1 (Alur replay) | Bagian dari alur replay baru |
| Label "gratis setelah Stage X" di Roster | M4-M5 | Unlock dengan Shards hanya aktif saat 6 hero lain dirilis |
| Samakan nama map dan stage | M0 (`GLOSSARY.md`) + M1 | Ikut aturan 1 tempat = 1 nama |
| Panel log battle | M1 | Bagian pause menu dan layar kalah |
| Penjelas reaksi tidak hilang otomatis | M1 (Tutorial `T0`) | Diganti sistem tutorial bertahap & tooltip |
| Modal hasil 1 tombol utama | M1 (Layar hasil) | Layar hasil didesain ulang penuh |
| Layar loading | M1 | Bagian code-split dan preload aset |
| Tombol Map selalu terlihat | M1 (Map v2) | Map didesain ulang total |
| Hotkey ultimate | M1 (Input) | Bagian skema input keyboard & touch |

### 0.4 Temuan Audit Kode yang Tetap Berlaku

1. Dengan 4 hero awal (`Kaelen`, `Sera`, `Lyra`, `Dante`), pemain Bab 1 tidak memilih komposisi squad; kedalaman berpindah ke **urutan formasi** dan **Build per hero** (`Level`, `Tuning`, `Focus`, `Overdrive`).
2. Regu 4 hero awal selalu campuran (`2 Axiom + 2 Rite`), sehingga istilah *Squad Resonance* disembunyikan di Bab 1 dan kembali sebagai **Team Bonus** di `M5`.
3. Reaksi Crossphase hanya terpicu oleh `Skill` atau `Ultimate` pada target bertanda faksi lawan (`Basic` tidak memicu reaksi); wajib diajarkan tegas di Tutorial `T0`.
4. Boss Stage 3 (*Malakor Veyne, High Adjudicator*) memakai 1 rig karakter yang sama untuk Boss (`M3`) dan Hero unlockable (`M4`).
5. *Local 4v4 Draft* (`1 ban + 4 pick` per sisi) membutuhkan 10 hero final sehingga dijadwalkan kembali pada `M5`.

---

## 1. Visi Produk & Definisi "Layak Main"

### 1.1 Pernyataan Visi

> Game taktik turn-based anime 3D untuk mobile landscape (`844x390`) dan web desktop (`1920x1080`). Pemain memimpin regu kecil dari dua faksi yang saling curiga. Kemenangan lahir dari menggabungkan tanda kedua faksi pada waktu yang tepat, dengan presentasi karakter bergaya *Blocky-Contoured Stylized* yang tajam, Skill satu kamera yang menghentak, dan Ultimate sinematik dua fase.

### 1.2 Pilar Desain (Selaras `PRODUCT.md` Terbaru)

| Pilar (`PRODUCT.md`) | Status | Aturan Kunci v2.4 |
| :--- | :---: | :--- |
| 1. A Living, Rule-Bound World | Aktif | Diukur lewat `G-Visual` (render vs keypaint) dan 2 dialek visual `palette.json`. |
| 2. Memorable Individuals | Diperkuat | Rig Blocky-Stylized 32 tulang, idle pose khas (nol A-pose), 8 ekspresi UV, dan 5 aset 2D studio 3D. |
| 3. Readable Outcomes (`D1`) | Diperbarui | **`Show combat numbers` default `ON`** (AV, HP, damage akumulatif); mode `Ringkas` tersedia di Settings. |
| 4. Living 3D Cutscenes (`D7`) | Diperbarui | Kamera dekat close-up/OTS (`2.0m-3.2m`) + papan nama faksi agar 8 ekspresi UV terbaca jelas; potret studio dipakai di HUD & Cut-In. |
| 5. Stylized 3D at 60 FPS | Diperkuat | **`<= 12` DC per hero** (`10` DC terukur), **`<= 70` DC idle battle**, **`>= 55 FPS`** mobile (`60 FPS avg` terverifikasi di `844x390`). |
| 6. Progresi yang Terasa (`D4`) | Baru | Pertumbuhan permanen `Level + Tuning + Focus + Overdrive` tanpa gacha atau stamina. |
| 7. Mudah Dipelajari, Dalam Dikuasai | Baru | Anggaran istilah bertahap (`<= 16` istilah sampai akhir Bab 1) + Tutorial `T0`. |

### 1.3 Kriteria Kelulusan "Layak Main" (Akhir M2 - Golden Stage)

| Area | Kriteria Kelulusan | Cara Verifikasi |
| :--- | :--- | :--- |
| Kesan pertama | `>= 4` dari `5` penguji luar menilai visual layak dibandingkan game mobile anime modern | Playtest luar, kuesioner tertutup |
| Pemahaman mekanik | `>= 4` dari `5` penguji bisa menjelaskan reaksi Crossphase & Stagger setelah Tutorial `T0` | Wawancara pasca-sesi |
| Minat lanjut | `>= 3` dari `5` penguji ingin lanjut ke Stage 2 | Kuesioner tertutup |
| Waktu ke battle pertama | `<= 3` menit sejak membuka game (tanpa skip) | Stopwatch playtest |
| Keterbacaan & zero-overlap | `0` elemen HUD menimpa wajah karakter; `0%` oklusi senjata pada potret hero/musuh; `0` tombol DOM saat Ultimate | Audit screenshot `844x390` & `1920x1080` |
| Kebersihan konten | `0` aset placeholder/VRoid lama terlihat pemain | Checklist `G-Content` |
| Performa nyata | `60 FPS` desktop iGPU, **`>= 55 FPS` mobile `844x390`**, **`<= 70` DC idle** (`<= 95` peak) | Capture headless & perangkat target |
| Audio | `100%` BGM utama, cue Skill/Ultimate, dan UI foley memakai file `.wav`/`.ogg` lokal (synth hanya fallback) | Audit `public/assets/audio/` |

---

## 2. Tangga Milestone & Jalur Paralel

```mermaid
flowchart LR
  M0["M0 + Kaelen v2.4 + M0.5 Docs Lock (SELESAI)"] --> M1["M1: Sistem, Progresi, HUD v2.4, Tutorial, i18n"]
  M1 --> M2["M2: Golden Stage 1 (Shared Rig Kit, 4 Hero v2.4, C1, Audio)"]
  M2 --> M3["M3: Bab 1 Lengkap (Stage 1-3, C2-C3, Boss Malakor)"]
  M3 --> M4["M4: Free Battle Penuh + Bab 2 (Stage 4-6) + 4 Hero Baru"]
  M4 --> M5["M5: 10 Hero Final + Bab 3 (Stage 7-8) + Local Draft + Anomaly Trial"]
```

| Milestone | Status | Tujuan Utama | Konten Terbuka | Gate Keluar |
| :--- | :---: | :--- | :--- | :--- |
| **M0 + v2.4 + M0.5** | **SELESAI** | Kunci scope, glosarium, prototipe emas Kaelen v2.4, dan penyatuan total dokumentasi repo | Stage 1 + Sandbox `?proto=blocky` | `47/47` test, `60 FPS` mobile, persetujuan user |
| **M1** | **BERIKUTNYA** | Engine v2 (`Stagger Gauge`, progresi, 3 bintang, Auto-battle), Battle HUD v2.4 di `BattleScreen`, Tutorial `T0`, Save v3, i18n EN/ID, Map/Safehouse/Roster/Archive/Settings baru | Tutorial `T0` + Stage 1 | `G-Playtest` (pemahaman sistem), `vitest` + soak test |
| **M2** | **TERJADWAL** | Ekstrak `Shared Blocky Rig Kit`, promosi Kaelen, bangun Sera/Lyra/Dante/Choir Stigmatist ke standar v2.4, pensiunkan VRM hero, arena `C1` final + `C0`/`C0b`, cutscene close-up, audio lokal penuh | Tutorial `T0` + Stage 1 + Free Battle awal | `G-Visual`, `G-Playtest`, `G-Perf`, `G-Content` |
| **M3** | **TERJADWAL** | Bab 1 lengkap: Stage 2-3, musuh *Vector Enforcer* & *Salt-Ward Acolyte*, Boss *Malakor*, arena `C2`/`C3`, Surge Card UI final, mode tantangan | Stage 1-3 + Free Battle | Semua gate per stage |
| **M4** | **TERJADWAL** | Free Battle penuh, Bab 2 (Stage 4-6), produksi 4 hero baru (`Malakor`, `Isolde`, `Renji`, `Mira`) standar v2.4 + pemberian retroaktif | Stage 1-6 + 8 Hero | Semua gate |
| **M5** | **TERJADWAL** | 2 hero akhir (`Vespera`, `Noel`), Bab 3 (Stage 7-8), Team Bonus, Local 4v4 Draft, Anomaly Trial endgame, gamepad & rilis mobile Capacitor | Seluruh konten (10 Hero, 8 Stage) | Release Candidate QA |

---

## 3. Mekanisme Game v2 (`src/engine/` - Tetap 100% Deterministik)

Seluruh mekanik inti dari Master Plan v1 dipertahankan dan diselaraskan dengan standar presentasi v2.4:

1. **Stagger Gauge (Semua Musuh):**
   - Bar Stagger tampil di bawah HP musuh (`Regular 60`, `Elite 120`, `Boss 240`, nilai awal untuk diuji soak test).
   - Serangan Domain unggul mengurangi Stagger (`Basic 10`, `Skill 20`, `Ultimate 30`); reaksi Crossphase selalu mengurangi **`+30` Stagger** apa pun Domain-nya.
   - Bar habis -> status **`Staggered`** (AV mundur `25%`, DEF `-20%` hingga akhir giliran musuh berikutnya, bonus damage break, otomatis membatalkan `Charging`).
2. **Reaksi Crossphase v2 (`Fracture` & `Collapse`):**
   - Tetap dipicu oleh `Skill`/`Ultimate` pada target bertanda faksi lawan (`Rite Sigil` / `Vector Lock`).
   - Memberi `+30` Stagger, tanda ikon jelas di atas target, pratinjau `"Crossphase!"` di tombol Skill, dan efek VFX kaca/retakan `#CFC6F0` tanpa menutup wajah.
3. **Fitur Battle Baru (`M1`):**
   - Objektif **3 bintang** per stage, **Auto-Battle** (terbuka setelah clear pertama, memakai `src/engine/ai.ts`) + kecepatan `1x` / `2x` / `3x (Auto)`, **Retry instan** tanpa cutscene, dan **Mode Tantangan** (di `M3`).
4. **Progresi Permanen (`D4`, Tanpa Gacha & Stamina):**
   - **Level Hero (`1-20` di Bab 1):** XP dari battle, batas naik tiap 5 level memakai Shards + clear stage.
   - **Tuning (`Lv 5`):** Pilih cabang Skill A/B, ganti gratis di Safehouse (`skillBranches` di `upgrades.ts`).
   - **Focus (`Lv 10`):** Pilih *Speed Focus* / *Attack Focus* / *Resist Focus*, ganti gratis.
   - **Overdrive (`Lv 15` + Shards):** Upgrade Ultimate permanen (`ultOverdrive`).
   - Anggaran AP sementara (`4/6 AP`) dihapus; digantikan *Level Rekomendasi* & rekomendasi kelemahan musuh di layar detail stage.
5. **Analisis Kekalahan:** Layar kalah membaca log battle dan memberi `1` saran taktis konkret + tombol utama `Retry`.

---

## 4. Penamaan, Istilah & Bahasa (`D3`, `D6`)

Aturan tetap berlaku: **1 istilah = 1 arti**, **1 tempat = 1 nama**, dan **ubah label UI saja tanpa mengubah ID internal save/engine** (`phase` tetap di data internal, tampil sebagai **`Flux`**).

- **Daftar Ganti Nama Kunci (`GLOSSARY.md`):**
  - Domain `Phase` -> **`Flux`** (`FLX`); `Phase Fracture` -> **`Fracture`**; `Resonant Collapse` -> **`Collapse`**.
  - `Channel` -> **`Charging`**; `Velocity Calibration / Output Overdrive / Phase Firewall` -> **`Speed / Attack / Resist Focus`**; `Overdrive` khusus upgrade Ultimate.
  - `Seam Safehouse / Prep` -> **`Safehouse`**; `Codex` -> **`Roster`** (hero) + **`Archive`** (lore, musuh, glosarium).
  - `Axiom Rail-Hound` -> **`Hijacked Rail-Hound`**; semua antagonis memakai prefix **`Choir`**; Boss Stage 3 & Hero sama-sama bernama **`Malakor Veyne, High Adjudicator`**.
- **Anggaran Istilah Bertahap:** Tutorial `T0` (5 istilah) -> Stage 1 (3) -> Safehouse (2) -> Stage 2 (2) -> Stage 3 (2) -> Lv 15 (2) = total `16` istilah sampai akhir Bab 1.
- **Lokalisasi (`D6`):** Infrastruktur `i18n` di `M1` untuk **English** dan **Bahasa Indonesia** (nama diri/skill tidak diterjemahkan; seluruh UI, tooltip, tutorial, dan deskripsi diterjemahkan).

---

## 5. Alur Pemain (FTUE, Tutorial `T0`, & Loop Inti)

1. **FTUE (`<= 3` menit ke battle pertama):** Loading ber-progress bar -> Title `C0` (*Tap to Start*) -> Prolog `<= 90` detik (bisa di-skip) -> **Tutorial `T0`** (6 langkah berskrip melawan 2 *Hijacked Rail-Hound*: Basic `+1 SP`, Skill `-1 SP`, Weakness + Stagger, Tanda + reaksi *Collapse*, Guard saat musuh *Charging*, tekan tombol Ultimate bulat yang menyala) -> Cutscene pra-Stage 1 -> Stage 1 -> Layar Hasil beranimasi -> Safehouse -> Map.
2. **Aturan Alur Wajib:**
   - `Continue` kembali ke Map/Safehouse terakhir; `Replay` tidak memutar ulang cutscene secara otomatis (tersedia tombol *"Tonton cutscene"*); `Retry` langsung masuk battle.
   - `Esc` / tombol Pause membuka menu lengkap (`Lanjut`, `Retry`, `Settings`, `Log Battle`, `Tinggalkan Battle` dengan konfirmasi).

---

## 6. Spesifikasi UI/UX per Layar (Standar Terverifikasi v2.4)

### 6.1 Battle HUD v2.4 (`844x390` & `1920x1080`)

| Zona | Standar Final v2.4 (Terverifikasi di `?proto=blocky`) |
| :--- | :--- |
| **Kiri Atas (`Turn Order`)** | **Kartu miring vertikal (`-8deg`)**: unit aktif tampil **lebih besar** dengan aksen faksi; crop ketat wajah `64x64` (`hud_portrait.png` hero; crop kepala musuh dengan **0% oklusi senjata**); angka **AV tampil default (`ON`)** + animasi geser pratinjau urutan saat memilih Skill. |
| **Tengah Atas** | Indikator Wave (`Wave 1/2`), papan nama/bar Bos + `Charging` Break cue, dan Banner Reaksi Crossphase. |
| **Kanan Atas** | Tombol `Pause`, `Auto`, `Speed` (`1x`/`2x`/`3x Auto`), masing-masing target sentuh `>= 44x44px`. |
| **Tengah (Panggung 3D)** | `>= 72%` ruang terbuka. Musuh menampilkan nama, level, ikon Weakness, bar HP + Ghost HP preview, bar **Stagger**, dan maks 4 ikon status + `+n`. |
| **Kiri Bawah (`Party Cards`)** | 4 kartu hero dengan **potret setengah badan (`party_bust.png`) keluar sedikit di atas tepi kartu (*pop-out*)**, **bar HP tipis + angka** (termasuk Shield), `2` pip Strain, dan **tombol Ultimate bulat** yang menyala tegas saat Energi `100%` (tap langsung memicu Ultimate). Garis seam `#CFC6F0` `2px` memisahkan Axiom dan Rite. |
| **Tengah Bawah** | Rel SP Sempoa-Tasbih (`5` manik besar) dengan pratinjau `+1` / `-1` saat membidik. |
| **Kanan Bawah (`Action Dials`)** | Tombol `Guard`, `Basic`, `Skill` (+ toggle `Overload` di Kampanye/Anomaly Trial) dengan ikon SVG skill & label SP; *direct-tap* / *double-tap* tanpa tombol Confirm terpisah; tekan tahan menampilkan ringkasan 2 baris. |
| **Angka Damage** | Minimal `28px` (hit biasa) dan `38px+` (Crit) di `1080p` (`>= 20px` di `844x390`). Serangan multi-hit & Ultimate memakai **Total Damage akumulatif** yang naik perlahan dari tembakan pertama hingga ledakan terakhir. |
| **Kebersihan Ultimate** | Saat Ultimate berjalan, seluruh tombol DOM battle hilang (`0` tombol DOM). |

### 6.2 Kamera Battle, Skill 1 Kamera, & Ultimate 2 Fase (Standar v2.4)

- **Pola Gameplay:** Party di kiri-depan, musuh besar dan terbaca di tengah-kanan (Overview tanpa tumpuk siluet musuh).
- **Skill Biasa (`~1.6s-2.0s`, Wajib 1 Kamera Gameplay Kontinu):**
  - Dilarang berpindah-pindah sudut kamera saat Skill biasa.
  - Gunakan sedikit *shake* terarah + **muzzle flash 3D** + **hentakan senjata & badan** + **hit-stop `0.08s`** + **stagger fisik musuh** (terdorong/tersentak selain flash putih).
- **Ultimate (`~5.5s-7.5s`, 2 Fase Sinematik):**
  - **Fase 1 (Cut-In 4-Lapis Frame-Breakout):** `6` frame RGBA hidup dari rig 3D (dorongan kamera pelan, mantel/rambut berkibar, mata menyala, senjata miring diagonal tidak menutupi dada/wajah); kepala menembus garis atas banner tanpa bayangan ganda. Transisi **Zoom-Lock**: retikel `196px` mengunci tepat di mata -> jeda `0.05s` -> zoom agresif `2.95x` + garis tracer moncong tipis -> kilatan `2-3` frame bernuansa teal (dilembutkan jika **`Kurangi Kilatan`** aktif).
  - **Fase 2 (Ultimate Domain Shift):** Arena utama disembunyikan sementara dan diganti **Ultimate Domain** ringan (`15-25` DC) -> **close-up charging rapi** yang memperlihatkan **mata dan inti senjata bersamaan** -> gestur mekanis khas hero (mis. menarik tuas kokang) -> impact frame `2` frame -> hantaman multi-hit dengan Total Damage akumulatif -> kembali mulus ke arena.

### 6.3 Layar Lain & Settings (`D1`, `D6`, `D7`)

- **Title (`C0`):** Diorama 3D 4 hero berpose khas (nol A-pose), logo grafis `Marcellus`, `Continue` / `Start` / `Settings`.
- **Map (`Zero-Meridian`):** Ilustrasi peta kota berbasis Sungai Cinder, node memakai nama tunggal stage + bintang `0-3`, sheet detail menampilkan musuh, weakness, level rekomendasi, objektif, dan tombol Mulai selalu terlihat di `844x390`.
- **Safehouse (`C0b`):** Urutan formasi & Build per hero (`Level`, `Tuning`, `Focus`, `Overdrive`), preview efek 1 kalimat, perbaikan clipping senjata antar-hero.
- **Roster & Archive:** Roster menonjolkan `splash_cutout.png` + `splash_bg.png` (dan tombol inspeksi 3D penuh) + tab `Overview / Skills / Build / Story`; Archive memuat bestiary musuh, glosarium, panduan reaksi, dan cerita.
- **Cutscene 3D (`D7`):** Kamera *establishing -> two-shot -> close-up OTS (`2.0m-3.2m`)* sehingga 8 ekspresi wajah UV terbaca jelas; papan nama beraksen faksi di atas kotak dialog (`<= 22%` tinggi layar); skip konfirmasi di tontonan pertama saja.
- **Settings (6 Kategori, Diperbarui v2.4):**
  1. *Gameplay:* `Show combat numbers` (**Default `ON`** / `Ringkas`), kecepatan default, auto-skip cutscene yang sudah ditonton.
  2. *Tampilan:* Kualitas (`Low / Standard / High`), **`Kurangi Efek` (`Reduced FX`)**, skala HUD, ukuran teks.
  3. *Aksesibilitas:* **`Kurangi Kilatan` (`Reduce Flash`)**, screen shake ON/OFF, hit-stop ON/OFF, mode buta warna (ikon + pola domain), kecepatan teks.
  4. *Audio:* `Master`, `BGM`, `SFX`, `Voice`.
  5. *Bahasa:* `English`, `Bahasa Indonesia`.
  6. *Data:* Export save, Import save, Reset (konfirmasi ganda).

---

## 7. Produksi Art & Audio (Keputusan `D5` Terkunci: In-House Blocky-Stylized v2.4)

Jalur VRoid `.vrm`, BOOTH, dan komisi eksternal **digantikan total** oleh arsitektur **In-House Blocky-Contoured Stylized `SkinnedMesh` v2.4** + **Studio 3D 5-Aset** yang sudah terbukti pada Kaelen (`10` DC, `60 FPS avg` mobile, `0` biaya vendor eksternal, `100%` konsisten antara 2D dan 3D).

### 7.1 Paket Wajib per Hero (Standar [06-character-standard-v24.md](./06-character-standard-v24.md))

| Item | Spesifikasi Wajib | Status Kaelen (Referensi) |
| :--- | :--- | :---: |
| **Rig 3D & Senjata** | `Shared Blocky Rig Kit` (`32` tulang + jari menggenggam), `<= 12` DC, kostum 3 lapis, rambut 5-7 gumpalan tapered, telinga rapi, motif `LCP-02` | **SELESAI** (`10` DC di `src/proto/`) |
| **Atlas Wajah UV** | `1024x512` 8 ekspresi (`neutral`, `blink`, `determined`, `smirk`, `shout`, `focused`, `shocked`, `relaxed`) + `iconMode` + kalibrasi kulit hangat | **SELESAI** |
| **Animasi** | `6` klip inti (`idle_combat`, `basic_attack`, `skill_cast`, `ult_cast`, `hit_recoil`, `victory_pose`) lulus grounding telapak `0.05s` + pose khas Title/Safehouse | **SELESAI** |
| **5 Aset 2D Studio** | `splash_cutout.png` (RGBA), `splash_bg.png`, `ult_cutin_frames/` (6 RGBA hidup), `hud_portrait.png` (`64x64`), `party_bust.png` (RGBA pop-out) | **SELESAI** |
| **VFX & Cinema** | Skill 1 kamera (`0.08s` hit-stop, muzzle/weapon flash, stagger) + Ultimate 2 fase (Cut-In Zoom-Lock + Domain Shift) | **SELESAI** |
| **Audio Lokal** | `6-8` file `.wav`/`.ogg` tersinkronisasi (gestur mekanis, charge, lock, flash, fire, multi-hit, detonate) | **SELESAI** (`8` `.wav`) |
| **Ikon Skill SVG** | `4` ikon vektor kustom (`Basic`, `Skill`, `Ultimate`, `Passive`) sesuai dialek faksi | Di `M1`/`M2` |

**Sisa Produksi Hero untuk Golden Stage (`M2`):** Promosi `Kaelen` dari `src/proto/` + bangun **`Sera`**, **`Lyra`**, dan **`Dante`** memakai `Shared Blocky Rig Kit` (hanya 3 hero baru untuk M2).

### 7.2 Musuh & Environment

| Aset | Milestone | Jalur & Pekerjaan |
| :--- | :---: | :--- |
| **Hijacked Rail-Hound** | M2 | Tetap `.glb` hard-surface (`<= 3.200` tris); polish material, animasi stagger fisik, dan gunakan `hound_portrait.png` (0% oklusi senjata, sudah terverifikasi v2.4). |
| **Choir Stigmatist** | M2 | Migrasi ke **Blocky-Stylized v2.4** (`<= 10` DC, bertudung + topeng perunggu + pedupaan) + 5 klip grounding `0.05s` + `stigmatist_portrait.png` (0% oklusi). |
| **Vector Enforcer & Salt-Ward Acolyte** | M3 | Blocky-Stylized v2.4 (`<= 10` DC) + 5 klip + potret bersih. |
| **Boss Malakor Veyne** | M3 (Boss) -> M4 (Hero) | 1 rig Blocky-Stylized v2.4 penuh (`<= 12` DC) dipakai ulang untuk Boss Stage 3 dan Hero ke-5. |
| **Arena `C1` Axiom Yard + `C0` Title + `C0b` Safehouse** | M2 | Kit `InstancedMesh` final sesuai keypaint `C1` (jembatan rangka, air kanal, sandbag, langit mendung berlapis, color grading hangat) dalam anggaran `<= 70` DC idle. |
| **Arena `C2` & `C3`** | M3 | Kit `InstancedMesh` Mag-Rail Conduit 09 & Salt-Rune Vault. |

### 7.3 Audio & 2D UI Global (`M2`)

- **BGM Loop (`.ogg`):** 4 track (Title, Map/Safehouse, Standard Battle, Boss Battle) + jingle Menang & Kalah + ducking otomatis `-8 dB` saat Ultimate.
- **UI Foley & Combat Global (`.wav`/`.ogg`):** Klik dialek Axiom/Rite, clack manik SP, kunci Ultimate penuh, hit/crit/Stagger/Crossphase/KO, ambience lokasi.
- **2D UI Art:** Logo grafis `Aizn Zero: Crossphase`, ilustrasi Peta Zero-Meridian, ikon SVG 3 Domain (`Kinetic`, `Flux`, `Arcane`), 11+ Status, dan ornamen panel 2 dialek.

---

## 8. Rencana Teknis & Anggaran Performa

| Area | Rencana Teknis Terbaru (v2.4) | Milestone |
| :--- | :--- | :---: |
| **Pensiun VRM Hero** | Ekstrak `src/scene/rig/` (`Shared Blocky Rig Kit`) dari `src/proto/`; setelah 4 hero awal & Stigmatist migrasi di `M2`, hapus `@pixiv/three-vrm` dari bundle produksi (`.glb` tetap memakai `GLTFLoader` bawaan Three.js). | M2 |
| **Anggaran Performa Keras** | Hero `<= 12` DC (`10` target), total arena battle **`<= 70` DC idle / `<= 95` peak**, mobile `844x390` **`>= 55 FPS`** (`60 FPS` target, terverifikasi `60 FPS avg` di Kaelen v2.4), `0` real-time shadow maps. | M2 |
| **Loading & Code-Split** | Layar loading ber-progress bar; pecah chunk `three`, `audio`, `codex/roster`, dan `stages` lewat `React.lazy`. | M1 |
| **Studio Capture Otomatis** | Script headless (`tools/capture-studio.mjs`) untuk membakar paket 5 aset PNG 2D + lembar audit 8 ekspresi + cek `0.05s` grounding secara deterministik per hero. | M2 |
| **Save v3 & Migrasi** | Menyimpan progres hero (`Level`, `XP`, `Tuning`, `Focus`, `Overdrive`), bintang stage, status tutorial/cutscene, `Kurangi Kilatan`, `Reduced FX`, dan bahasa. Migrasi aman dari v2 + unit test + Export/Import. | M1 |
| **i18n & Input** | Ekstrak seluruh string ke kamus `EN` & `ID`; hotkey Ultimate (`1-4`), `Esc` = Pause, navigasi keyboard, haptic mobile (M2), gamepad (M5). | M1 / M2 / M5 |
| **Test & Guard Otomatis** | Unit test engine (`Stagger`, progresi, 3 bintang, grounding `0.05s`), `palette-lint.mjs` (`0` Tailwind, `15/15` WCAG), dan capture screenshot otomatis `844x390` + `1920x1080`. | M1-M2 |

> [!WARNING]
> **Batas Keras Arsitektur:** `src/engine/` wajib tetap 100% deterministik dan bebas dari Three.js, DOM, atau browser API. Seluruh mekanik baru (`Stagger`, progresi, objektif) masuk ke engine disertai unit test dan soak test 50 seed.

---

## 9. Pembukaan Kembali Konten Tersembunyi

1. **Stage 2-8 (Definition of Ready):** Hanya dibuka jika seluruh musuh, arena `InstancedMesh`, tokoh cutscene, blocking close-up, balancing, dan 4 gate (`G-Visual`, `G-Playtest`, `G-Perf`, `G-Content`) lulus.
2. **Konflik Cerita Bab 1 (`D2` - Opsi A Terkunci):** Stage 1-3 fokus pada 4 hero awal; Dr. Renji tampil lewat saluran komunikasi audio/layar pada Stage 2, sedangkan Malakor tampil sebagai Boss Stage 3 dan modelnya dipakai ulang saat menjadi hero unlockable di `M4`.
3. **Free Battle (eks Quick Skirmish):** Hadir di menu Map (terbuka setelah clear Stage 1). Versi awal di akhir `M2` (musuh Stage 1); versi penuh di `M4`. Hanya menampilkan unit dengan model final.
4. **6 Hero Prioritas Akhir (Urutan Produksi `M4`-`M5`):** `1. Malakor` -> `2. Isolde` -> `3. Renji` -> `4. Mira` -> `5. Vespera` -> `6. Noel`. Pemberian retroaktif otomatis + layar perayaan splash art bagi pemain yang sudah menamatkan stage terkait.
5. **Local 4v4 Draft & Anomaly Trial (`M5`):** Kembali setelah 10 hero final selesai, lengkap dengan Team Bonus dan mode Endgame.

---

## 10. Proses & Gate Kualitas

### 10.1 Empat Gate Milestone + Cek 6-Poin Karakter v2.4

| Gate | Pertanyaan Inti | Syarat Lulus |
| :--- | :--- | :--- |
| **G-Char (6-Poin v2.4)** | Apakah hero memenuhi standar Kaelen v2.4? | Lulus 6 poin [06-character-standard-v24.md](./06-character-standard-v24.md): `<= 12` DC, 8 ekspresi UV bersih + kulit hangat, 6 klip grounding `0.05s`, 5 aset studio 2D, Skill 1-cam + Ultimate 2-fase (`0` DOM, `Kurangi Kilatan`), dan rubrik `>= 85/100`. |
| **G-Visual** | Apakah render arena & hero setara keypaint? | Perbandingan berdampingan oleh `>= 3` penguji luar; mayoritas menyetujui. |
| **G-Playtest** | Apakah pemain paham dan ingin lanjut? | `5` penguji luar tanpa bantuan, sesi 20-30 menit, memenuhi kriteria 1.3. |
| **G-Perf** | Apakah mulus di mobile & laptop? | `>= 55 FPS` mobile `844x390`, `60 FPS` desktop, `<= 70` DC idle, `0` console error. |
| **G-Content** | Apakah ada placeholder terlihat? | `0` placeholder, `0` VRoid lama, `0` pelanggaran `palette-lint`. |

### 10.2 Status di Traceability

[traceability-matrix.md](./traceability-matrix.md) memakai 4 status faktual: `placeholder` -> `greybox` -> `proto_verified` (terbukti di `?proto=blocky`) -> `final` (terintegrasi di game utama dan lulus gate).

---

## 11. Daftar Pekerjaan per Milestone (Status Aktual)

Ukuran kasar 1 orang: **S** `<= 1` hari, **M** `2-5` hari, **L** `1-3` minggu, **XL** `> 3` minggu.

### M0 & M0.5: Kunci Scope, Prototipe Emas v2.4, & Penyatuan Dokumentasi

| ID | Pekerjaan | Status | Ukuran |
| :-- | :--- | :---: | :-: |
| M0-01 | Content gate: sembunyikan Quick Skirmish, Local Draft, Stage 2-8, 6 hero (`9a5e667`) | **DONE** | S |
| M0-02 | Lindungi data save konten tersembunyi + test (`9a5e667`) | **DONE** | S |
| M0-03 | Ganti hadiah Stage 1 sesuai `D8` (`f8ba2c5`) | **DONE** | S |
| M0-04 | `GLOSSARY.md` v1 & tabel ganti nama (`4cdfb1b`) | **DONE** | M |
| M0-05 | Pembaruan awal `PRODUCT.md`, `DESIGN.md`, traceability (`4cdfb1b`) | **DONE** | S |
| M0-06 | Playtest baseline 3-5 orang (bisa dilakukan sebelum/saat transisi M1) | **OPSIONAL** | S |
| M0-07 | Prototipe Emas Kaelen Blocky v2.4 (`?proto=blocky`) + 4 proof sheet + 2 MP4 + `60 FPS` mobile | **DONE** | L |
| M0-08 | Penyatuan seluruh dokumen repo (`06-character-standard-v24.md`, timpa semua doc VRM, & `07-master-plan-v2.md`) | **DONE** | M |

### M1: Sistem, Progresi, Battle HUD v2.4, & UX Inti (Prioritas Berikutnya)

| ID | Pekerjaan | Ukuran |
| :-- | :--- | :-: |
| M1-01 | `Stagger Gauge` di `src/engine/` + preview + unit & soak test | L |
| M1-02 | Reaksi Crossphase v2 (`+30` Stagger, preview `"Crossphase!"`, umpan balik) | M |
| M1-03 | Progresi permanen (`Level`, `Tuning`, `Focus`, `Overdrive`, batas level) | L |
| M1-04 | Objektif stage 3 bintang | M |
| M1-05 | `Auto-Battle` + kecepatan `1x` / `2x` / `3x Auto` | M |
| M1-06 | Save `v3` + migrasi dari `v2` + Export/Import + unit test | M |
| M1-07 | Terapkan label istilah baru (`Flux`, `Fracture`, `Collapse`, `Charging`, `Hijacked Rail-Hound`) di data & UI | M |
| M1-08 | Tutorial `T0` berskrip (6 langkah) + sistem tooltip / long-press | L |
| M1-09 | Alur: `Continue`, Pause menu lengkap, Retry instan, skip cutscene saat replay | M |
| M1-10 | Layar hasil beranimasi + layar kalah dengan saran taktis + panel log battle | M |
| M1-11 | **Battle HUD v2.4** di `BattleScreen.tsx` (Turn Order miring, Party Card pop-out + tombol Ult bulat menyala, Total Damage akumulatif, angka default `ON`, 4-lapis Cut-In host) | L |
| M1-12 | Map v2 + sheet detail stage (tombol Mulai selalu terlihat di `844x390`) | M |
| M1-13 | Safehouse v2 (urutan formasi + Build per hero + preview 1 kalimat) | L |
| M1-14 | Roster (showcase splash + tab) & Archive (bestiary, glosarium, panduan) | M |
| M1-15 | Settings 6 kategori (termasuk `Show combat numbers: ON`, **`Kurangi Kilatan`**, **`Kurangi Efek`**) | M |
| M1-16 | Layar Loading ber-progress bar + code-split (`React.lazy`) | M |
| M1-17 | Infrastruktur `i18n` + terjemahan penuh Bahasa Indonesia (`EN` / `ID`) | M |
| M1-18 | Hotkey Ultimate (`1-4`), `Esc` pause, navigasi keyboard | S |
| M1-19 | Harness screenshot otomatis per layar (`844x390` & `1920x1080`) | M |
| M1-20 | Playtest M1 (validasi pemahaman sistem & alur) | S |

### M2: Golden Stage 1 (Standar Karakter v2.4, Arena `C1`, Cutscene Close-Up, Audio Lokal)

| ID | Pekerjaan | Ukuran |
| :-- | :--- | :-: |
| M2-01 | **Ekstrak `Shared Blocky Rig Kit` (`src/scene/rig/`)** + harness studio capture (`tools/capture-studio.mjs`) dari `src/proto/` | M |
| M2-02 | **Promosikan Kaelen Vance** dari `src/proto/` ke `src/scene/heroes/kaelen.ts` + hubungkan ke `BattleCoordinator` & `BattleScreen` | M |
| M2-03 | **Bangun Sera, Lyra, & Dante** sesuai [06-character-standard-v24.md](./06-character-standard-v24.md) (rig `<= 12` DC, 8 ekspresi UV, 6 klip grounding `0.05s`, 5 aset studio 2D, Skill 1-cam, Ultimate 2-fase, audio `.wav`) | XL |
| M2-04 | **Musuh Stage 1:** polish `enemy_rail_hound.glb` (stagger fisik + `hound_portrait.png`) & bangun `Choir Stigmatist` (Blocky v2.4 + 5 klip + `stigmatist_portrait.png`) | L |
| M2-05 | **Pensiunkan VRM Hero:** hapus `@pixiv/three-vrm` dari jalur hero & bersihkan kode lama | S |
| M2-06 | **Arena `C1` Axiom Yard final** (sesuai keypaint `C1`) + pass `C0` Title (4 hero berpose khas) & `C0b` Safehouse (`<= 70` DC idle) | L |
| M2-07 | Lighting studio hangat, color grading, & tier kualitas (`Low / Standard / High`) | M |
| M2-08 | Sistem VFX pooled 5 arketipe + VFX `Stagger`, `Fracture`, & `Collapse` | L |
| M2-09 | 2D UI final: logo grafis, peta ilustrasi Zero-Meridian, 16 ikon skill SVG (4 hero), ikon Domain/Status, ornamen 2 dialek | L |
| M2-10 | Blocking ulang Cutscene Stage 1 dengan kamera close-up/OTS (`2.0m-3.2m`) | M |
| M2-11 | Audio lokal penuh: 4 BGM `.ogg`, SFX global & 4 hero, UI foley 2 dialek, ambience + haptic mobile | L |
| M2-12 | Free Battle versi awal (musuh Stage 1) | M |
| M2-13 | **Lolos seluruh Gate (`G-Char`, `G-Visual`, `G-Playtest`, `G-Perf`, `G-Content`)** | M |

### M3-M5 (Ringkasan - Dirinci Setelah Gate M2 Lulus)

| Milestone | Pekerjaan Utama |
| :--- | :--- |
| **M3 (Bab 1 Lengkap)** | Jalankan `D2` Opsi A. Bangun *Vector Enforcer*, *Salt-Ward Acolyte*, dan *Boss Malakor* (standar v2.4). Arena `C2` & `C3`. Cutscene close-up Stage 2-3. Surge Card UI final. Mode tantangan. |
| **M4 (Bab 2 + 4 Hero)** | Free Battle penuh. Produksi 4 hero standar v2.4 (`Malakor` dari rig boss, `Isolde`, `Renji`, `Mira`) + pemberian retroaktif. Stage 4-6 beserta musuh & arena. |
| **M5 (Rilis Penuh)** | Produksi 2 hero akhir (`Vespera`, `Noel`). Stage 7-8 + Boss Archon. Team Bonus. Local 4v4 Draft. Endgame *Anomaly Trial / Boss Rush*. Gamepad & packaging mobile Capacitor. |

---

## 12. Risiko & Mitigasi (Diperbarui Pasca-v2.4)

| Risiko | Peluang | Dampak | Mitigasi |
| :--- | :-: | :-: | :--- |
| Duplikasi kode rig saat membangun Sera/Lyra/Dante | Sedang | Tinggi | Wajib jalankan `M2-01` (ekstrak `Shared Blocky Rig Kit` + template studio capture) sebelum membuat hero kedua. |
| Draw call membengkak saat 4v4 + arena `C1` penuh | Sedang | Tinggi | Pertahankan `<= 12` DC per hero, `InstancedMesh` penuh untuk `C1`, dan jalankan audit `G-Perf` (`<= 70` DC idle, `>= 55 FPS` mobile) tiap penambahan hero. |
| `Stagger Gauge` merusak keseimbangan durasi battle | Sedang | Sedang | Nilai awal terpisah di data (bukan hardcode) + soak test 50 seed (`< 80` giliran) + playtest M1. |
| Ganti label istilah (`Phase` -> `Flux`) merusak save lama | Rendah | Tinggi | Hanya ganti label tampilan / kamus `i18n`; ID internal tetap + unit test migrasi Save `v2 -> v3`. |
| Godaan membuka Stage 2-8 sebelum aset final | Sedang | Tinggi | Kunci ketat lewat content gate & Definition of Ready `9.1`. |
| Kelelahan mata akibat kilatan Ultimate berulang | Rendah | Sedang | Kilatan default sudah dibatasi `2-3` frame bernuansa teal + opsi aksesibilitas **`Kurangi Kilatan`** di Settings. |

---

## 13. Register Keputusan (`D1` - `D8`)

| ID | Topik Keputusan | Status | Keputusan Terkunci |
| :-: | :--- | :---: | :--- |
| **D1** | Angka combat default ON? | **TERKUNCI** | **Ya (Default `ON`)** di Battle HUD v2.4 (`PRODUCT.md`, `DESIGN.md`); mode `Ringkas` tersedia di Settings. |
| **D2** | Konflik cerita Stage 2-3 vs "6 hero terakhir" | **TERKUNCI** | **Opsi A:** Bab 1 fokus 4 hero; Renji lewat komunikasi audio/layar di Stage 2; Malakor hadir sebagai Boss Stage 3 (1 rig dipakai ulang jadi hero di M4). |
| **D3** | Ganti label Domain `Phase` -> `Flux`? | **TERKUNCI** | **Ya (`Flux` / `FLX`)** di UI & `GLOSSARY.md`; ID internal tetap `phase`. |
| **D4** | Progresi permanen tanpa gacha/stamina? | **TERKUNCI** | **Ya:** `Level + Tuning + Focus + Overdrive`, batas level memakai Shards + clear stage. |
| **D5** | Sumber aset & jalur visual karakter | **TERKUNCI (v2.4)** | **In-House Blocky-Contoured Stylized `SkinnedMesh` v2.4** (`Shared Blocky Rig Kit`, `<= 12` DC) + **5 Aset 2D Studio 3D** + **`.glb` untuk konstruk mekanik** + **Audio `.wav/.ogg` lokal**. VRoid `.vrm` hero dipensiunkan. |
| **D6** | Tambah Bahasa Indonesia? | **TERKUNCI** | **Ya:** infrastruktur `i18n` (`EN` + `ID`) dibangun di `M1`. |
| **D7** | Longgarkan "zero portrait cards" untuk HUD & Cutscene? | **TERKUNCI** | **Ya:** Cutscene 3D memakai kamera close-up/OTS (`2.0m-3.2m`) + papan nama faksi; potret studio 2D dipakai pada Turn Order, Kartu Party pop-out, dan Cut-In 4-lapis. |
| **D8** | Pengganti hadiah Stage 1 (Isolde) | **TERKUNCI** | XP bonus + Shards + Safehouse terbuka (`f8ba2c5`); Isolde diberikan retroaktif otomatis saat model final rilis di `M4`. |

---

## 14. Langkah Eksekusi Berikutnya

1. **Tinjau & setujui** Master Plan v2 ini beserta seluruh dokumentasi repo yang telah disatukan (`M0.5`).
2. **Keputusan Git Commit (opsional sebelum M1):** Commit perubahan dokumentasi `M0.5` dan sandbox Kaelen v2.4 (`src/proto/`, `public/assets/proto/`, `public/assets/audio/`) dalam commit terpisah per konteks agar baseline bersih.
3. **Mulai Milestone `M1`** (mulai dari mesin `Stagger Gauge` + Progresi + Save v3, atau langsung paralel dengan migrasi **Battle HUD v2.4** ke `BattleScreen.tsx`) sebelum menyentuh 3 hero awal lainnya di `M2`.
