# Arah Visual, HUD, VFX, Kamera & Audio (`DESIGN.md`)

Dokumen ini adalah sumber kebenaran tunggal untuk seluruh presentasi visual, antarmuka pengguna, koreografi kamera, VFX, dan audio **Aizn Zero: Crossphase**. Spesifikasi teknis rig 3D dan paket 5 aset studio berada di [docs/tech/asset-pipeline.md](./docs/tech/asset-pipeline.md).

---

## 1. Bahasa Visual: Dua Dialek Waktu

Semua layar, kartu, dan efek tempur menerjemahkan tema inti dua faksi memakai token warna terkunci pada [src/data/palette.json](./src/data/palette.json) (`0` warna default Tailwind, `15/15` pasangan WCAG `>= 4.5:1`, jarak minimum antar 10 hero `ΔE00 = 16.63`) `[ADA: scripts/palette-lint.mjs, src/data/palette.ts]`.

1. **Dialek Axiom (Memproyeksikan Masa Depan):**
   - Permukaan porselen matte `#E9E7DF` (`0.94` alpha), garis rambut `1px` `#8E979E`, sudut tegas `2px`, tanda ukur vernier tipis, aksen kobalt `#3A5A94` atau teal instrumen `#2A7A70`, teks primer `#262A2E` (`11.67:1`), bayangan dingin `#5B6E8C`.
   - Gerak tajam mengunci lurus, freeze-frame bersih `1-2` frame saat benturan.
2. **Dialek Rite (Menambatkan Masa Lalu):**
   - Permukaan tinta indigo `#1B1830` (`0.94` alpha), aksen busur perunggu `#B08A4A`, wol oxblood `#6B1F2E`, perkamen gading `#EFE8DA`, teks primer `#F4F0E8` (`15.14:1`), bayangan anggur `#4A2340`.
   - Gerak melingkar, cap tinta dan serpihan abu hangat yang meredup perlahan sesudah benturan.
3. **Crossphase Seam (`#CFC6F0` ke `#F4F0E8`):**
   - Dipakai hemat untuk pembatas vertikal `2px` antara unit Axiom dan Rite pada regu campuran, reaksi Crossphase (`Fracture` / `Collapse`), dan sapuan transisi layar (`240ms`).

### Tipografi Lokal (`public/fonts/*.woff2`, Nol CDN) `[ADA: src/index.css]`
- **Display, Judul, Nama Tokoh, Banner Ultimate, Damage Rite:** `Marcellus`
- **UI, Deskripsi Skill, Label Giliran, Dialog:** `Barlow Semi Condensed` (`400`, `500`, `600`, `700`)
- **Angka Teknis, AV, HP, Energi, Damage Axiom:** `IBM Plex Mono` (`500`, `600`, `tabular-nums`)

### Aturan Keterbacaan & Anti-Slop
- Ukuran huruf minimum: `14px` desktop (`1920x1080`), `13px` mobile (`844x390`).
- Target sentuh minimum semua kontrol: `44x44px` dengan jarak `>= 8px`.
- Ruang panggung 3D terbuka minimum `72%` layar; maksimal `1` lapis bingkai bermakna per kartu.
- Dilarang: teks komentar `//`, sudut chamfer 45 derajat massal, emoji, ikon dekoratif generik, pendaran neon ungu/sian merata, dan jargon lore pada label tombol.

---

## 2. Ikonografi SVG Kustom `[ADA: src/ui/icons/GameIcons.tsx]`

Garis vektor tunggal `1.75px` dalam `24x24` viewBox (`square` cap untuk Axiom, `round` cap untuk Rite):
- **3 Domain:** `Kinetic` (3 chevron runcing, `#D9772B` / `#9A4B12`), `Flux` (2 cincin bergeser berpotongan, `#2FA39A` / `#1B6B64`), `Arcane` (halo astrolab 8 sudut, `#B8323B` / `#98222B`).
- **5 Role:** `Striker` (bilah ganda), `Breaker` (baji pemecah), `Disruptor` (jangka kalibrasi), `Warden` (perisai pelat), `Tactician` (cincin berpotongan garis).
- **Status:** ikon + angka sisa giliran atau stack saja (nol teks panjang). Status penting: `Vector Lock`, `Rite Sigil`, `Beban` (pip faksi), `Hantaman Balik`, `Cangkang Celah` (lapisan kristal retak di atas bar HP), `Charging` (cincin hitung mundur + ikon Break), `Staggered`, `Stun`, `Seal`, `Hex Burn`, `Shield`, `Taunt`, `Guard`.

---

## 3. Battle HUD (`1920x1080` & `844x390`) `[TARGET: migrasi dari src/proto/ ke BattleScreen.tsx]`

```text
+-------------------------------------------------------------------------+
| [Turn Order Miring (Kiri)]         [Target/Boss Bar + Weakness + Break] |
|  / [UNIT AKTIF (1.25x)] 0 AV /                 [Auto] [1x/2x] [Pause]   |
|  / [Musuh 1 (0% Okls)] 12 AV /                                          |
|  / [Sekutu 2]          18 AV /     [Cincin Lantai + Ghost HP +          |
|  / [Musuh 2]           24 AV /      Label "Tanda Terpakai" / Niat Musuh]|
|                                                                         |
| [4 Kartu Party Pop-Out +           [Rel SP Sempoa-Tasbih: o o o . .]    |
|  Bar HP Tipis + Beban +            [Paksa] (Guard) (Basic) ((SKILL))    |
|  Tombol Ultimate Bulat Menyala]                                         |
+-------------------------------------------------------------------------+
```

1. **Turn Order Miring Vertikal (Kiri Atas):**
   - Kartu parallelogram (`skewX(-12deg)`), maksimal `6` unit desktop / `5` unit mobile.
   - Unit aktif tampil `1.25x` lebih besar dengan aksen faksi; musuh bertepi merah dengan potret kepala `64x64` (`0%` oklusi senjata).
   - Angka **AV tampil default (`ON`)** beserta animasi pergeseran urutan saat membidik Skill.
2. **Kartu Party (Kiri Bawah):**
   - Potret setengah badan transparan (`party_bust.png`) keluar sedikit melewati tepi atas kartu (*pop-out*).
   - Bar HP tipis + angka (dengan lapisan Shield), indikator **Beban** (`0` atau `1`), dan **tombol Ultimate bulat** di sudut kartu yang menyala tegas saat energi `100%` (klik/tap langsung memicu Ultimate).
   - Garis seam vertikal `2px` `#CFC6F0` memisahkan unit Axiom dan Rite.
3. **Info Musuh & Pratinjau Aksi:**
   - Di atas musuh tampil: nama, ikon Domain keunggulan (`Strong` / `Weak`), bar HP + **Segmen HP Hantu** (*ghost bar*), bar **Stagger**, ikon **Cangkang Celah** bila aktif, dan ikon niat aksi musuh berikut targetnya bila musuh membawa `Vector Lock` `[TARGET]`.
   - Sebelum konfirmasi aksi, pratinjau menampilkan secara eksplisit jika **tanda akan terpakai** (contoh: `"Rite Sigil terpakai -> Crossphase: Fracture"` atau `"1 stack Vector Lock terpakai -> Crossphase: Collapse"`), peringatan `"Cangkang Celah akan pecah"`, serta peringatan `"Hantaman Balik!"` bila tombol **Paksa** diaktifkan saat `Beban = 1`.
4. **Rel SP & Kontrol Aksi (Kanan Bawah):**
   - 5 manik perunggu sempoa-tasbih menampilkan SP saat ini (`+1` sorot saat Basic/Guard, `-1` getar saat Skill).
   - 3 kontrol utama (`Guard`, `Basic`, `Skill`) dengan ikon skill SVG + label SP, ditambah toggle **Paksa** (aktif untuk Skill; menyorot biaya `10%` HP maks dan efek `Beban`).
   - Eksekusi langsung (*direct-tap* / *double-tap*): tap 1x untuk membidik dan melihat pratinjau, tap tombol lagi atau tap musuh terkunci (atau `Space`/`Enter`) untuk mengeksekusi.
   - Tekan tahan (long-press / hover) menampilkan kartu ringkas maksimal 2 baris.
5. **Tipografi Damage & Total Damage Akumulatif:**
   - Hit standar `>= 28px`, Crit `>= 38px` di `1080p` (`>= 20px` di `844x390`).
   - Serangan multi-hit dan Ultimate menampilkan **Total Damage akumulatif** yang naik perlahan dari hit pertama sampai ledakan terakhir.
6. **Kebersihan Layar Saat Ultimate:**
   - Selama Ultimate berjalan, **`0` tombol DOM** boleh tampil dan tombol `Esc` dinonaktifkan sampai adegan selesai.

---

## 4. Koreografi Kamera, Skill & Adegan Ultimate

### 4.1 Kamera Pertempuran & Cutscene
- **Over-the-Shoulder (OTS):** Kamera utama saat giliran pemain; hero aktif di kiri-depan, musuh terbaca besar di tengah-kanan.
- **Support View:** Mengarah ke formasi sekutu saat memakai heal/shield/Guard.
- **Overview:** Sudut lebar tanpa tumpuk siluet musuh (formasi bulan sabit berjenjang).
- **Cutscene 3D:** Establishing shot -> two-shot -> close-up OTS (`2.0m - 3.2m`) sehingga 8 ekspresi wajah UV dan kedipan terlihat jelas; letterbox tipis `7%` atas/bawah, scrim bawah `#14131E` (`0.86` alpha), papan nama beraksen faksi, maksimal 2 baris dialog (`26px` desktop / `18px` mobile).

### 4.2 Pemisahan Skill Biasa vs Ultimate `[ADA: src/scene/heroes/kaelenUltimateDirector.ts, src/ui/components/KaelenUltimateOverlay.tsx]`
- **Skill Biasa (`~1.8 - 2.2 s`, Wajib 1 Kamera Gameplay Kontinu):**
  - Tanpa perpindahan kamera; hanya dorongan FOV halus (`39 -> 36.5`) dan shake terarah.
  - Bobot benturan dicapai lewat muzzle/weapon VFX 3D, **hit-stop `0.08 s` (`80 ms`)**, recoil realistis senjata dan torso, serta **stagger fisik musuh** (terdorong mundur `+1.0 - 1.25 m` + miring + hit-flash putih singkat).
- **Ultimate (`6.0 - 8.0 s`, 2 Fase Berurutan):**
  1. **Fase A (`0.00 - 1.15 s`): Cut-In 4-Lapis Frame-Breakout + Zoom-Lock Mata:**
     - 4 lapis (belakang ke depan): latar banner dimask + judul `Marcellus` `44-52px` -> garis bingkai diagonal -> badan 6-frame RGBA hidup bermask -> salinan kepala 6-frame tanpa mask dengan sumber dan matriks transform identik (kepala keluar menembus garis atas banner tanpa sambungan atau bayangan ganda).
     - Dorongan kamera halus (`1.00 -> 1.08`), pendar mata faksi, senjata miring diagonal tidak menutupi dada/wajah.
     - Retikel tebal (`196px` desktop / `118px` mobile) mengunci tepat di mata -> **jeda hentakan `0.05 s`** -> zoom agresif **`2.95x`** ke titik mata + garis tembakan tipis -> kilatan warna faksi `2-3` frame (dilembutkan menjadi transisi gelap tipis saat **`Kurangi Kilatan`** aktif).
  2. **Fase B (`1.15 s - akhir`): Close-Up Mekanis & Adegan Ultimate:**
     - Close-up gestur mekanis/taktil khas hero yang menampilkan **mata dan inti senjata/fokus bersamaan** (wajah tidak terpotong).
     - Iris wipe menuju **Adegan Ultimate** (ruang konseptual khusus hero dengan arena utama disembunyikan sementara -> `15-25` DC) -> klimaks serangan + **2-frame Anime Impact Frame** + Total Damage akumulatif -> kembali mulus ke arena.

---

## 5. Bahasa VFX ("Sains Memproyeksi, Liturgi Meninggalkan Jejak")

- **Hukum Siluet:** Tidak ada VFX yang boleh menutupi wajah karakter `> 0.15 s`. Semua tanda status ditempatkan di lantai kaki, pinggang, atau samping bahu.
- **Larangan:** Nol bola `wireframe: true`, nol torus neon polos, nol alokasi geometri/material saat runtime (semua pakai object pool; maks `48` partikel aksi biasa, `96` partikel Ultimate/Crossphase).
- **3 Domain:**
  - `Kinetic` (`#D9772B` / `#F2C58A`): garis bidik lurus, percikan pipih searah hantaman, bekas gesek lantai.
  - `Flux` (`#2FA39A` / `#A9E0D8`): dua *afterimage* siluet tipis, bidang geser tajam, riak menyusut.
  - `Arcane` (`#B8323B` / `#E8A27A`): busur perunggu berputar, cincin tinta mekar di belakang target, serpihan abu lambat.
- **Status & Reaksi:**
  - `Vector Lock`: retikel 3 sudut `#2A7A70` di luar siluet pinggang-bahu + garis bidik putus-putus saat membidik.
  - `Rite Sigil`: cincin ukiran `#B08A4A` di lantai kaki + cap segel di samping bahu (`offset 0.42 m`).
  - `Crossphase: Fracture`: 2 bidang kaca `#CFC6F0` memotong diagonal lalu pecah menjadi `12-18` serpihan pipih + garis belahan lantai.
  - `Crossphase: Collapse`: garis lurus menembus cincin lantai, membuka retakan `#CFC6F0`/`#382D54` + gelombang debu datar.
  - `Cangkang Celah`: pelat kristal pucat `#CFC6F0` mengelilingi musuh anomali; meredam pukulan biasa dengan bunyi tumpul dan pecah hancur saat terkena Crossphase.
  - `Shield`: lengkung Fresnel tipis `120` derajat menghadap musuh (opasitas tengah `<= 0.08`, tepi `0.48`).

---

## 6. Spesifikasi Layar Meta & Settings

| Layar | Arah Desain | Status |
| :--- | :--- | :---: |
| **Loading** | Progress bar dari loader aset, tip ringkas, key art. | `[TARGET]` |
| **Title (`C0`)** | **Cincin Waktu yang Pecah** (0 karakter, scene Three.js prosedural mandiri `src/scene/title/`, `<= 40` DC): langit badai terbelah diagonal Axiom teal / Rite merah anggur, siluet kota rendah 2 lapis, cincin 6 segmen (Pylon 3 hilang saat Arc 1 berjalan; 6 segmen + pecahan ke-7 saat tamat), pecahan reflektif Pylon utuh, judul *Prasasti Retak (Time Shear)* `Marcellus` di inti gelap (`>= 12:1`), menu tanpa kotak di tengah-bawah (`Start/Continue`, konteks stage, `Codex`, mode gated, `Settings`, tanpa Shards & `PLAY`), intro `<= 4s` sekali per sesi, transisi `0,8s`, patuh `reduceFlash` & `prefers-reduced-motion`, fallback CSS. | `[ADA: src/scene/title/, src/ui/screens/TitleScreen.tsx]` |
| **Map** | Ilustrasi kota berbasis Sungai Cinder, node memakai nama tunggal stage (`stage-01`..`stage-10`) + bintang `0-3`, sheet detail dengan tombol Mulai selalu terlihat di `844x390`. | `[TARGET]` upgrade dari diagram `StageSelectScreen.tsx` |
| **Safehouse (`C0b`)** | Interior Depot Trem Kanal Cinder (`C0b`), kamera menggeser ke sudut personal hero, pengatur urutan formasi & Build (`Level`, `Tuning`, `Focus`, `Overdrive`), serta pemilih regu mulai Stage 4. | `[ADA]` dasar di `PreBattlePrepScreen.tsx`; `[TARGET]` Build permanen |
| **Roster & Archive** | **Roster:** tampilan hero-first (`splash_cutout` + `splash_bg`, tombol inspeksi 3D, tab `Overview / Skills / Build / Story`). **Archive:** bestiary musuh, glosarium, panduan reaksi, catatan cerita. | `[TARGET]` memecah `CodexScreen.tsx` |
| **Hasil & Kalah** | Layar hasil penuh dengan animasi XP/Level/bintang dan 1 tombol utama. Layar kalah menampilkan penyebab, `1` saran taktis dari log battle, dan tombol utama `Retry`. | `[TARGET]` |
| **Tutorial T0 (Stage 1-3)** | Strip panduan non-blocking bertahap: Stage 1 (Basic/Skill/SP, Vector Lock + niat musuh, Guard, Ultimate Interrupt; nol Rite/Crossphase), Stage 2 (Survive 5 giliran, Paksa/Beban + Guard, Cangkang Celah), Stage 3 (Rite Sigil, Crossphase Fracture/Collapse, pecah Cangkang Celah). | `[ADA: src/data/tutorial.ts, BattleScreen.tsx]` |
| **Settings (6 Kategori)** | Gameplay (**`Show combat numbers` default `ON`** / mode Ringkas, kecepatan default, auto-skip cutscene lama); Tampilan (Kualitas `Low/Standard/High`, **`Kurangi Efek`**, skala HUD); Aksesibilitas (**`Kurangi Kilatan`**, screen shake, hit-stop, mode buta warna, kecepatan teks); Audio (`Master/BGM/SFX/Voice`); Bahasa (`ID`/`EN`); Data (`Export/Import/Reset`). | `[ADA]` dasar di `SettingsModal.tsx` |

---

## 7. Arah Audio Lokal

Audio utama memakai berkas `.wav` / `.ogg` lokal di `public/assets/audio/` dengan mixer Web Audio (`src/audio/SoundEngine.ts`); synth oscillator hanya cadangan bila berkas belum tersedia `[ADA: 8 cue .wav Kaelen di public/assets/audio/proto/]` `[TARGET: paket penuh BGM & 10 hero]`.
- **BGM (`.ogg`):** *Meridian Dusk* (Title/Map/Safehouse, `92 BPM`), *Crossphase Vector* (Battle standar, `134 BPM`), *Severed Meridian* (Boss, `148 BPM`, duck `-8 dB` saat Adegan Ultimate), jingle menang/kalah, dan ambience lokasi (termasuk hilangnya nada dengung Pylon 3 di Stage 1).
- **UI Foley Dua Dialek:** klik kaliper mekanis kering (Axiom), ketukan kertas-kayu/denting perunggu lembut (Rite), gesekan manik SP, dan kunci logam-kaca saat Ultimate siap.
- **SFX Tempur:** per hero `6-8` cue (gestur mekanis, charge, retikel lock, flash, fire, multi-hit, detonasi), ditambah bunyi tumpul Cangkang Celah dan pecahnya saat Crossphase.
