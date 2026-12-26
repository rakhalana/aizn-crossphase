# Tahap 2: Spesifikasi Requirement Terukur (`Aizn Zero: Crossphase`)

Dokumen ini mengunci **59 requirement terukur** dalam 8 kategori sebagai kontrak teknis dan artistik sebelum memasuki Tahap 3 (pipeline model & alat validasi), **GATE A**, dan Tahap 4 (*Vertical Slice Stage 1*). Setiap requirement berakar langsung pada hasil audit baseline [00-baseline.md](./00-baseline.md), arah visual [01-visual-compendium.md](./01-visual-compendium.md), [DESIGN.md](../../DESIGN.md), [PRODUCT.md](../../PRODUCT.md), serta lembar karakter [02-character-sheets/](./02-character-sheets/00-starter-lineup-and-tests.md).

---

## 1. Kategori `REQ-MDL`: Pipeline & Kualitas Model 3D (14 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Tahap |
| :--- | :--- | :--- | :---: |
| `REQ-MDL-001` | Format aset 3D final wajib `.vrm` (VRM 0.x atau 1.0) untuk seluruh karakter humanoid dan `.glb` (glTF 2.0) untuk konstruk/properti panggung. | `100%` model terdaftar di `public/assets/models/manifest.json` berformat `.vrm` atau `.glb` valid. | Tahap 3 / 4 |
| `REQ-MDL-002` | Larangan mutlak humanoid primitif (`R2`): karakter manusia final tidak boleh dibangun dari gabungan `Cylinder`, `Box`, `Cone`, atau `Sphere`. | `0` hero/musuh humanoid memakai `StylizedActorBuilder` pada build rilis; fallback dev hanya aktif dengan label eksplisit. | GATE A / 4 |
| `REQ-MDL-003` | Anggaran segitiga *Balanced Tier* (terkunci dari user, *perlu validasi profiling 8 unit di GPU terintegrasi pada Tahap 4 & 6*). | Hero: target `<= 8.500` tris (batas keras `<= 10.000` tris); Musuh humanoid: `<= 6.000` tris; Konstruk mekanik: `<= 3.200` tris (`enemy_rail_hound <= 2.500`); Bos: `<= 11.000` tris. | Tahap 3 / 4 / 6 |
| `REQ-MDL-004` | Rig tulang humanoid standar VRM untuk semua hero dan musuh humanoid agar kompatibel dengan `AnimationMixer` dan retargeting. | Wajib memiliki tulang `hips`, `spine`, `chest`, `neck`, `head`, bahu/lengan/tangan kiri-kanan, dan paha/betis/kaki kiri-kanan. | Tahap 3 |
| `REQ-MDL-005` | Kelengkapan ekspresi wajah VRM untuk *lip-sync*, kedipan mata, dan akting cutscene. | Minimal `14` preset ekspresi wajib (`neutral`, `happy`, `angry`, `sad`, `relaxed`, `surprised`, `blink`, `blinkLeft`, `blinkRight`, `aa`, `ih`, `ou`, `ee`, `oh`) + `1` ekspresi khas per hero. | Tahap 3 |
| `REQ-MDL-006` | Gerak sekunder kain dan rambut menggunakan VRM `SpringBone` dengan collider tubuh agar tidak tembus tungkai/dada. | Setiap hero memiliki rantai `SpringBone` rambut/mantel aktif + minimal collider kapsul pada `hips`/`thigh`/`torso`. | Tahap 3 |
| `REQ-MDL-007` | Optimasi tekstur dan jumlah material per model agar hemat memori WebGL dan Capacitor mobile. | Maksimal `<= 8` material per hero; resolusi tekstur maksimum `1024x1024`; format `WebP` atau `KTX2` (diizinkan `PNG` hanya jika ukuran total berkas masih dalam batas); shared MatCap `256x256`. | Tahap 3 |
| `REQ-MDL-008` | Atribut vertex `_SMOOTH_NORMAL` di-bake di Blender untuk mencegah retakan sudut pada outline `SkinnedMesh`. | Seluruh mesh berpakaian/logam yang memakai outline memiliki atribut vertex `_SMOOTH_NORMAL` terverifikasi oleh `validate-model.mjs`. | Tahap 3 / 4 |
| `REQ-MDL-009` | Mask ketebalan outline berbasis warna vertex (`COLOR_0.a`) agar garis tipis di wajah, tebal di mantel, dan nol di kaca/mata. | Nilai `COLOR_0.a` terbaca di mesh; `0.0` pada kaca/visor/mata/kristal, `0.35-0.45` kulit, `0.8-1.0` kain dan logam luar. | Tahap 3 / 4 |
| `REQ-MDL-010` | Jejak asal dan lisensi setiap model 3D wajib terdokumentasi di `public/assets/models/LICENSES.md`. | `100%` entri dalam `manifest.json` memiliki baris asal, alat produksi (*Route C* VRoid/Blender), dan status lisensi. | Tahap 3 |
| `REQ-MDL-011` | Konvensi penamaan material standar untuk routing shader otomatis (`ModelAssetLoader.ts`). | Setiap material mengikuti prefiks baku: `Face`, `Eye`, `Brow`, `Hair`, `Body_Cloth`, `Acc_Metal`, `Glass_*`, atau `Crystal_*`. | Tahap 3 / 4 |
| `REQ-MDL-012` | Senjata terpasang pada tulang tangan/lengan yang tepat dengan orientasi dan anggaran segitiga terkendali. | Senjata terikat pada bone sesuai lembar karakter (`RightHand`, `LeftForearm`/`RightForearm`, `OrbitDummy`), anggaran `<= 800` tris. | Tahap 3 / 4 |
| `REQ-MDL-013` | Ukuran berkas model terkompresi ramah unduhan dan muat cepat di Capacitor offline. | Hero `.vrm`: `<= 3.5 MB`; Musuh reguler: `<= 2.0 MB`; Bos: `<= 5.0 MB`. | Tahap 3 |
| `REQ-MDL-014` | Validasi otomatis dan rubrik visual wajib lulus sebelum model masuk produksi. | `node scripts/validate-model.mjs` keluar dengan kode `0` + skor rubrik `/dev/model-lab` `>= 80 / 100` (minimal `2` hero diterima di GATE A, seluruh `4` starter + `2` musuh Stage 1 di Tahap 4). | GATE A / 4 |

---

## 2. Kategori `REQ-CHR`: Identitas & Konsistensi Karakter (6 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Tahap |
| :--- | :--- | :--- | :---: |
| `REQ-CHR-001` | **Tes Siluet 64px:** Setiap tokoh dapat dibedakan langsung dalam siluet hitam solid `64x64px` tanpa warna. | Diverifikasi melalui kanvas siluet `64px` pada `/dev/model-lab` untuk seluruh 4 tokoh awal (`kaelen`, `sera`, `lyra`, `dante`) dan 6 *unlockable* pada Tahap 5. | Tahap 3 / 5 |
| `REQ-CHR-002` | **Hierarki Nilai Skala Abu-Abu:** Kontras tertinggi berada di area wajah, kerah, dan senjata mengikuti rasio `50/30/20`. | Diverifikasi lewat mode *Grayscale Preview* di `/dev/model-lab`; wajah tidak tenggelam dalam kontras tubuh. | Tahap 3 / 5 |
| `REQ-CHR-003` | **Jarak Warna Antar Karakter:** Seluruh 10 warna pengenal dasar dari `palette.json` terpisah tegas secara perseptual. | `node scripts/palette-lint.mjs` lulus `45 / 45` pasangan CIEDE2000 `>= 15.0` (terverifikasi saat ini min `16.63`). | Tahap 1 / 4 |
| `REQ-CHR-004` | **Motif Faksi Lawan (`LCP-02`) & *Vein Frost*:** Setiap hero membawa tepat 1 detail fisik faksi seberang sesuai lembar karakter. | Kaelen (kertas doa telemetri), Sera (lonceng sepatu kiri), Lyra (pengukur tekanan Axiom di *Crozier* + 3 tahap *Vein Frost*), Dante (catatan kalkulus + *slide-rule stylus*). | Tahap 3 / 4 / 5 |
| `REQ-CHR-005` | **Tinggi Canon & Perbaikan Nama Pendek UI:** Skala tinggi 3D antar unit akurat dan bebas bug pemotongan string. | Tinggi root model 3D sesuai canon (`1.63 m` s.d. `1.88 m`, toleransi `+-2 cm`); data karakter memiliki properti `shortName` eksplisit (`Dr. Renji Takeda` -> `"Renji"`, menghapus bug `"Dr."`). | Tahap 3 / 4 |
| `REQ-CHR-006` | **Konsistensi Potret Offscreen VRM:** Semua potret HUD, Ribbon Giliran, dan Prep dirender dari model `.vrm` final yang sama. | `AvatarRenderer.ts` merender bust 3/4 dari model `.vrm` aktif dengan siluet *frame-breaking* (kepala/bahu sedikit melewati tepi bingkai). | Tahap 4 |

---

## 3. Kategori `REQ-REND`: Shader Toon, Dunia 3D, & VFX (7 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Tahap |
| :--- | :--- | :--- | :---: |
| `REQ-REND-001` | **Single Scene `DirectionalLight` Binding:** Shader toon membaca arah dan warna cahaya langsung dari `DirectionalLight` stage aktif. | Nol arah cahaya statis di `AnimeToonMaterial.ts`; rotasi cahaya stage langsung memutar arah bayangan toon pada seluruh unit. | Tahap 4 |
| `REQ-REND-002` | **Wajah Anime Bersih & Hair Angel Ring:** Normal wajah diarahkan tulang `Head` (`uHeadForward` / `uHeadUp`) dan rambut memakai pita *Angel Ring*. | Kedua tim (`Team A` & `Team B`) bebas belang bayangan hidung keras di semua sudut kamera; `Eye`/`Brow` bebas *self-shadow*. | Tahap 4 |
| `REQ-REND-003` | **Outline `SkinnedMesh` Clip-Space:** Menghapus pengecualian `SkinnedMesh` di `ModelAssetLoader.ts:94` dan memakai `_SMOOTH_NORMAL` + warna outline faksi. | Seluruh karakter VRM memiliki outline stabil di jarak jauh dan dekat tanpa celah retak, memakai `#14181F` / `#2A1A1E` / `#4A2B2B` (bukan hitam polos). | Tahap 4 |
| `REQ-REND-004` | **Bayangan Berwarna & Kaki Menapak Tanah:** Preset `Standard` memakai `PCFSoftShadowMap 2048px` bertint faksi; preset `Low` memakai *contact blob shadow*. | Semua kaki unit menapak lantai `Y = 0` tanpa melayang; bayangan memakai tint `#5B6E8C` (Axiom) atau `#4A2340` (Rite). | Tahap 4 |
| `REQ-REND-005` | **Selective Post-Processing (`Standard` Only):** `SMAA` + *Selective Bloom* (`threshold >= 1.05`, `intensity <= 0.35`) + Color Grading LUT stage + vignette `<= 10%`. | Preset `Low` melewati seluruh pass post-processing; tidak ada pendaran neon melebar ke langit atau porselen. | Tahap 4 |
| `REQ-REND-006` | **Panggung 3 Lapis Kedalaman & Lantai Menyatu:** Menggantikan pelat melayang gelap pada `ArenaScene.ts` dan `StageBackdropBuilder.ts`. | Panggung `C0` (*Pylon 3*), `C0b` (*Seam Safehouse*), dan `C1` (*Axiom Yard*) memiliki 3 lapis kedalaman, lantai menyatu dengan tepi/kanal, genangan reflektif, serta `0` `TorusGeometry` aditif polos. | Tahap 4 (Stage 2-8 di Tahap 5) |
| `REQ-REND-007` | **VFX Dual-Dialect Bebas Wireframe:** Menghapus total `wireframe: true` (`AnimeActorUnit.ts:204-210`) dan primitif polos `VfxManager.ts`. | `0` kemunculan `wireframe: true` pada VFX; perisai memakai busur seluler *Fresnel*, reaksi memakai pita `#CFC6F0` + decal lantai + serpihan kaca/retakan, dan tidak menutupi wajah `> 0.15s`. | Tahap 4 |

---

## 4. Kategori `REQ-CAM`: Kamera Pertempuran Anti-Oklusi (4 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Tahap |
| :--- | :--- | :--- | :---: |
| `REQ-CAM-001` | **Batas Oklusi OTS `<= 12%`:** Mengatasi kegagalan baseline (`36.8%` s.d. `101.5%` pada `00-baseline.md`). | Luas proyeksi 2D seluruh sekutu di depan kamera pada `CameraRig.focusOverShoulder` wajib `<= 12%` luas layar untuk **seluruh 4 slot** pada `1920x1080` dan `844x390`. | Tahap 4 |
| `REQ-CAM-002` | **Screen-Door Bayer 4x4 Dither Fade:** Unit atau prop di koridor pandang kamera-ke-target memudar halus lewat `uCameraDither`. | Ketika jarak objek ke sinar pandang `< 0.85 m`, dither Bayer 4x4 aktif tanpa artefak *depth-sorting*. | Tahap 4 |
| `REQ-CAM-003` | **Kamera Hub `Seam Safehouse` & Transisi Halus:** Pemilihan tokoh di Prep menggerakkan kamera 3D ke sudut personal tokoh tersebut. | Transisi kamera `0.6s` dengan kurva halus; bila `prefers-reduced-motion: reduce` aktif, kamera berpindah potong lembut tanpa guncangan. | Tahap 4 |
| `REQ-CAM-004` | **Framing Target & Bos Terbaca:** Seluruh target musuh dan indikator cincin lantai terlihat penuh di dalam bingkai saat membidik. | `0` target terpotong tepi layar atau tertutup panel HUD pada `1920x1080` dan `844x390`. | Tahap 4 |

---

## 5. Kategori `REQ-CUT`: Sistem Cutscene 3D Hidup (7 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Tahap |
| :--- | :--- | :--- | :---: |
| `REQ-CUT-001` | **Blocking Alami di Set Khusus:** Menggantikan barisan lurus kaku (`04-cutscene-1920x1080.png`). | Aktor berdiri dalam formasi busur berjarak `1.2 - 2.5 m` dan saling menghadap (`selisih sudut <= 35 derajat`) pada titik blocking lokasi (`B1_*`). | Tahap 4 |
| `REQ-CUT-002` | **Lip-Sync Vokal VRM Real-Time:** Mulut aktor bergerak mengikuti vokal dialog `aa / ih / ou / ee / oh`. | Blendshape vokal aktif selama teks mengalir dan menutup bersih (`0.0`) pada tanda koma, titik, serta akhir baris. | Tahap 4 |
| `REQ-CUT-003` | **Kedipan Alami & Eye `lookAt`:** Mata berkedip berkala `3-5` detik dan menatap pembicara aktif. | Transisi arah tatapan `lookAt` memiliki jeda alami `~140 ms` disertai gerakan mikro agar mata tidak tampak mati. | Tahap 4 |
| `REQ-CUT-004` | **Reaksi Pendengar Terprogram:** Pendengar merespons dialog dengan anggukan, kerutan alis, tolehan, atau gestur tangan. | Minimal `1` reaksi pendengar terprogram setiap `2` baris dialog pada seluruh cutscene Stage 1. | Tahap 4 |
| `REQ-CUT-005` | **Katalog 6 Shot & Aturan 180 Derajat:** Mendukung `establishing_wide`, `two_shot`, `ots_speaker`, `closeup_emotion`, `listener_reaction`, dan `prop_insert`. | `0` pelanggaran garis sumbu 180 derajat pada seluruh *beat* cutscene Stage 1 (diverifikasi di `/dev/cutscene`). | Tahap 4 |
| `REQ-CUT-006` | **Dinamika Kamera & Letterbox Sinematik:** Tidak ada shot statis terlalu lama dan bingkai ber-letterbox. | Tidak ada shot diam `> 7 detik` (dorongan halus `2-4%`); bilah letterbox atas-bawah `7%` tampil stabil. | Tahap 4 |
| `REQ-CUT-007` | **UI Cutscene Minimalis Tanpa Potret Ganda:** Menghapus kartu potret 2D, label `// mood`, `Stage 1 // ...`, dan `Tap / Space >>`. | Subtitle tampil di atas scrim `#14131E` (`26px` desktop / `18px` mobile, maks `2` baris, kontras `16.18:1`), hanya tombol tipis `Auto`, `Skip`, `Log`; tutorial mekanik dipisah dari dialog cerita. | Tahap 4 |

---

## 6. Kategori `REQ-UI`: Sistem Desain Dua Dialek & Aksesibilitas (8 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Tahap |
| :--- | :--- | :--- | :---: |
| `REQ-UI-001` | **Palet Dua Dialek & Nol Warna Default Tailwind (`R4`):** Menghapus seluruh `408` baris utilitas warna Tailwind bawaan di `src/` dan hex Tailwind di `characters.ts` / `ModelAssetLoader.ts`. | `node scripts/palette-lint.mjs --scan-src` mengembalikan `0` pelanggaran warna bawaan Tailwind. | Tahap 4 |
| `REQ-UI-002` | **Lantai Ukuran Teks Komputasi (`1080p` & `844x390`):** Memperbaiki kegagalan baseline (`87/87` Battle `< 14px`, `108/108` Mobile `< 13px`). | `0` elemen teks terlihat `< 14px` pada `1920x1080` dan `0` elemen teks terlihat `< 13px` pada `844x390` di seluruh 5 layar + Settings. | Tahap 4 |
| `REQ-UI-003` | **Target Sentuh Mobile (`844x390`):** Memperbaiki `20` tombol `< 44px` pada baseline Battle mobile. | `100%` tombol interaktif pada `844x390` memiliki ukuran sentuh `>= 44x44px` dengan jarak tepi `>= 8px`. | Tahap 4 |
| `REQ-UI-004` | **Kontras WCAG 2.1:** Seluruh pasangan latar-teks pada porselen Axiom, tinta Rite, perkamen, dan scrim gelap lulus standar. | `>= 4.5:1` untuk teks normal dan `>= 3.0:1` untuk kontrol besar/ikon (lulus `palette-lint.mjs`). | Tahap 1 / 4 |
| `REQ-UI-005` | **Tipografi Lokal Offline (`.woff2`):** Menghapus link Google Fonts CDN di `index.html:9-12`. | `Marcellus`, `Barlow Semi Condensed`, dan `IBM Plex Mono` dibundel lokal di `public/fonts/*.woff2` (`< 120 KB` total subset Latin); `0` permintaan jaringan ke `fonts.googleapis.com` / `fonts.gstatic.com`. | Tahap 4 |
| `REQ-UI-006` | **Anti-Kotak Bersarang & Anti-Slop Chrome (`R5`):** Memperbaiki kedalaman border `31`/`17`/`5` dan `80` pemakaian `chamfer-*` pada baseline. | Kedalaman kontainer berbingkai `<= 1` lapis bermakna per kartu; `0` kelas `chamfer-*`, `0` emoji, `0` ikon generik dekoratif, `0` label bergaya komentar `//`. | Tahap 4 |
| `REQ-UI-007` | **Ikonografi SVG Kustom Terpadu:** Menggantikan ikon generik dan teks statis untuk 3 Domain, 5 Role, dan 11 Status. | Seluruh ikon memakai aset SVG kustom `24x24` (`1.75px` stroke) sesuai [hud-language.md](./10-visual-compendium/hud-language.md); status hanya menampilkan ikon + sisa giliran. | Tahap 4 |
| `REQ-UI-008` | **Motion & Audio UI Dua Dialek + Reduced Motion:** Klik mekanis untuk Axiom, denting perunggu/kayu untuk Rite, transisi seam `#CFC6F0`. | Transisi hanya menganimasikan `transform`/`opacity` (`220-240ms`); jika `prefers-reduced-motion: reduce` aktif, seluruh gerak jatuh ke *crossfade* `<= 120ms`. | Tahap 4 |

---

## 7. Kategori `REQ-INFO`: Kebijakan Informasi 3 Tingkat (*Readable Outcomes*, 6 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Tahap |
| :--- | :--- | :--- | :---: |
| `REQ-INFO-001` | **Segmen HP Hantu Pengganti Rumus Damage:** Menghapus `Est 159 (Crit 239 @ 10%)` dari `TacticalPreviewBar.tsx`. | Saat membidik target, bar HP menampilkan segmen berdenyut proporsional terhadap kerusakan terprediksi tanpa mencetak rumus angka default. | Tahap 4 |
| `REQ-INFO-002` | **Keunggulan Domain Ringkas:** Menghapus `Advantage +20%` / `Resist -20%` dari HUD battle dan footer Title. | Hanya menampilkan ikon SVG Domain + panah arah + kata `Strong` atau `Weak`. | Tahap 4 |
| `REQ-INFO-003` | **Ribbon Giliran Visual Tanpa AV:** Menghapus `TIMELINE AV` dan pasangan angka `0 -> 81, -6` di `ActionBar.tsx`. | Ribbon giliran horizontal atas-kiri menampilkan potret bulat; pratinjau *Advance*/*Pushback* menggeser posisi potret secara animasi langsung. | Tahap 4 |
| `REQ-INFO-004` | **Cincin HP/Energi & Rel SP Sempoa-Tasbih (`LCP-04`):** Menghapus `HP 1050/1050` dan `45%` pada kartu regu battle. | Kartu regu memakai cincin HP luar, cincin Energi dalam tanpa `%` (klik + cap segel saat penuh), pemisah seam `#CFC6F0` pada regu campuran, dan rel 5 manik kuningan SP. | Tahap 4 |
| `REQ-INFO-005` | **Prep & Peta Bebas Jargon Sistem:** Menghapus `4 AP`, `Branch A/B`, `Scale 80%`, `Encounter: W1: 3`, `AIZN-0 BUILD`, `3D: Standard`, `BGM: ON` dari layar utama. | Peta Zero-Meridian menampilkan `"2 Waves"` + siluet musuh; `Seam Safehouse` memakai 3 meter pip (*Guard / Power / Tempo*) + **"Choose 2 of 4 Field Modules"**; kontrol teknis dipindah ke Settings. | Tahap 4 |
| `REQ-INFO-006` | **Tingkat 3 Opsional (`Show combat numbers`):** Pemain yang menginginkan angka detail tetap bisa mengaktifkannya. | Default **OFF** dan tersimpan di `saveStore`; angka mentah penuh selalu tersedia rapi di halaman profil **Codex Dossier** dan aktif di Inspect Battle hanya bila sakelar dinyalakan. | Tahap 4 |

---

## 8. Kategori `REQ-PERF`: Kinerja, Kemurnian Engine, & Offline Capacitor (5 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Tahap |
| :--- | :--- | :--- | :---: |
| `REQ-PERF-001` | **Kemurnian Engine Deterministik (`R6`):** Nol perubahan logika pertempuran di `src/engine/`. | `git diff` / audit hash `src/engine/` tidak berubah dan `npm test` lulus `100%` (`34 / 34` unit test atau lebih). | Tahap 4 / 5 / 6 |
| `REQ-PERF-002` | **Target Frame Rate & Draw Calls (8 Unit Aktif):** Validasi langsung Balanced Tier `REQ-MDL-003` di GPU terintegrasi. | Desktop `Standard`: `>= 60 FPS` stabil, draw calls `<= 120`, total tris frame `<= 140.000`; preset `Low`: `>= 60 FPS` (atau `>= 30 FPS` ponsel low-end), draw calls `<= 70`. | Tahap 4 / 6 |
| `REQ-PERF-003` | **Bebas Kebocoran Memori & WebGL:** Masuk-keluar pertempuran berulang tidak menumpuk geometri atau tekstur. | Uji `10x` siklus masuk-keluar battle: `renderer.info.memory.geometries` dan `.textures` kembali stabil (`delta <= 2` antara siklus ke-2 dan ke-10). | Tahap 4 / 6 |
| `REQ-PERF-004` | **Kesiapan Offline Penuh Capacitor:** Aplikasi berjalan tanpa koneksi internet di web maupun wrapper Android/iOS. | `0` permintaan jaringan eksternal saat memuat semua 5 layar (verifikasi tab Network offline); `npm run build` dan struktur `cap:sync` bersih. | Tahap 4 / 6 |
| `REQ-PERF-005` | **Build Bersih & Nol Error Runtime:** Seluruh jalur kompilasi dan konsol browser bebas error. | `npm run typecheck`, `npm test`, dan `npm run build` keluar kode `0`; `0` console error dan `0` WebGL shader warning selama walkthrough 5 layar. | Tahap 4 / 5 / 6 |

---

## 9. Cakupan Vertical Slice Stage 1 (Tahap 4) vs Skala Penuh (Tahap 5)

- **Stage 1 (`STAGES[0]` - *Axiom Yard*, terverifikasi dari [stages.ts:4-20](../../src/data/stages.ts)):**
  - **4 Hero Awal:** `kaelen`, `sera`, `lyra`, `dante` (minimal `2` hero diterima di GATE A; seluruh `4` hero untuk penyelesaian Tahap 4).
  - **2 Tipe Musuh Stage 1 (`Wave 1`: 2x `enemy_rail_hound` + 1x `enemy_choir_stigmatist`):** wajib memiliki model `.glb`/`.vrm` valid sebelum penutupan Tahap 4.
  - **3 Lokasi 3D Tahap 4:** `C0` (*Pylon 3* Title), `C0b` (*Seam Safehouse* Prep), dan `C1` (*Axiom Calibration Yard* Battle + Cutscene).
- **Tahap 5 (Pasca GATE B):** 6 hero *unlockable* (`isolde`, `renji`, `malakor`, `mira`, `vespera`, `noel`), 12 musuh/elite/bos/relay sisa, dan 7 lokasi kampanye (`C2` - `C8`).
