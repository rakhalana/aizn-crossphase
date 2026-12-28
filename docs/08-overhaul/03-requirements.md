# Spesifikasi Requirement Terukur v2 (`Aizn Zero: Crossphase`)

Dokumen ini mengunci **59 requirement terukur** dalam 8 kategori sebagai kontrak teknis dan artistik resmi. Seluruh ketentuan VRM lama dan kebijakan angka-OFF lama telah ditimpa agar 100% selaras dengan [PRODUCT.md](../../PRODUCT.md), [DESIGN.md](../../DESIGN.md), [06-character-standard-v24.md](./06-character-standard-v24.md), dan [07-master-plan-v2.md](./07-master-plan-v2.md).

---

## 1. Kategori `REQ-MDL`: Pipeline & Kualitas Rig 3D Karakter (14 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Milestone |
| :--- | :--- | :--- | :---: |
| `REQ-MDL-001` | Arsitektur aset 3D resmi: seluruh hero playable dan musuh humanoid memakai **Rig Blocky-Contoured Stylized `SkinnedMesh`** (`src/scene/rig/`); konstruk mekanik non-humanoid (seperti `enemy_rail_hound`) memakai `.glb` teroptimasi di `public/assets/models/`. | `100%` karakter rilis memakai rig standar v2.4 atau `.glb` konstruk tervalidasi; `0` ketergantungan model `.vrm` VRoid CC0 pada karakter final. | M2 - M5 |
| `REQ-MDL-002` | Larangan bentuk mentah dan base sample generik: karakter humanoid tidak boleh berupa silinder/balok polos (`StylizedActorBuilder`) maupun recolor base sample VRoid. | `0` hero/musuh memakai `StylizedActorBuilder` atau seragam base sample; setiap anggota tubuh memakai contoured loft, kostum 3 lapis, dan jari menggenggam. | M2 |
| `REQ-MDL-003` | Anggaran draw call dan geometri ketat (*Blocky Stylized v2.4 Tier*). | Hero humanoid: target `10 DC`, batas keras `<= 12 DC`; Musuh humanoid: `<= 10 DC`; Konstruk `.glb`: `<= 4.500` tris (`<= 8` primitives); Bos: `<= 14 DC` atau `<= 11.000` tris (`.glb`). | M2 - M5 |
| `REQ-MDL-004` | Hierarki tulang baku (`32` tulang) pada setiap hero humanoid agar kompatibel dengan `AnimationMixer`, grounding solver, dan studio pose bersama. | Wajib memiliki `root`, `pelvis`, `spine`, `chest`, `neck`, `head`, `shoulder/upperArm/forearm/hand L/R`, `thigh/shin/foot L/R`, `coatTail L/R/Back`, `hairBang L/R`, `hairBack`, `weaponMount`, `muzzle`, dan tulang mekanik senjata. | M2 |
| `REQ-MDL-005` | Atlas wajah 4-layer UV ekspresif (`sclera`, `iris`, `lashBrow`, `mouth`) dengan 8 ekspresi baku + gaze + auto-blink + mode highlight ikon. | `8/8` ekspresi (`neutral`, `focused`, `smirk`, `shout`, `hurt`, `shocked`, `determined`, `blink`) terverifikasi dari kamera identik tanpa distorsi; mode ikon `64x64` memperbesar catchlight mata. | M2 |
| `REQ-MDL-006` | Gerak sekunder rambut dan mantel menggunakan tulang sekunder yang dianimasikan dengan follow-through keyframe (bebas tembus kaki/dada). | Seluruh clip aktif menggerakkan `hairBangL/R`, `hairBack`, dan `coatTailL/R/Back` secara terkoordinasi; tidak ada clipping ekstrem ke torso/paha. | M2 |
| `REQ-MDL-007` | Optimasi bucket material dan tekstur prosedural/studio agar ringan di WebGL & Capacitor offline. | Maksimal `5` bucket `SkinnedMesh` (`cloth`, `metal`, `hair`, `skin`, `emissive`) + `1` outline + `4` layer wajah (`10 DC`); tekstur prosedural `<= 512x512` atau `.glb` konstruk `<= 1024x1024`. | M2 |
| `REQ-MDL-008` | Normal mulus gabungan (`_smooth_normal`) untuk outline `SkinnedMesh` bebas retak sudut. | Seluruh mesh tubuh, pakaian, rambut, dan senjata memiliki `_smooth_normal` terlas (*welded*) pada `AnimeOutlineMaterialV3`. | M2 |
| `REQ-MDL-009` | Kontrol ketebalan outline dinamis (gameplay vs render ikon `64x64`). | `setOutlineScale(1.0)` (`0.0032`) saat gameplay; `setOutlineScale(0.5625)` (`0.0018`) saat studio render `portrait_hud`; mata/wajah bebas outline hitam tebal. | M2 |
| `REQ-MDL-010` | Jejak asal dan lisensi setiap aset 3D, audio, dan font wajib terdokumentasi di `public/assets/models/LICENSES.md`. | `100%` aset rilis tercatat sumber, pembuat (Original In-House / CC0 / lisensi komersial), dan status izinnya. | M0 / M2 - M5 |
| `REQ-MDL-011` | Konvensi bucket material dan shading faksi untuk routing `AnimeToonMaterial`. | `cloth`, `metal`, `hair` memakai rim warna faksi (Axiom teal / Rite bronze); `skin` wajib memakai rim hangat (`#FFE4CC`) agar kulit tidak pernah tertular abu-abu. | M2 |
| `REQ-MDL-012` | Senjata terpasang presisi pada `weaponMount` dengan jari tangan menggenggam (`handL`/`handR`) dan tulang mekanik aktif. | Tangan membentuk jari pelatuk, 3 jari melengkung, dan ibu jari dalam bucket `metal` (`0` draw call tambahan); bagian senjata (slide/tuas/sayap) bergerak saat Skill dan Ultimate. | M2 |
| `REQ-MDL-013` | Ukuran aset ringan dan ramah unduhan offline di Capacitor. | Paket 5 aset PNG studio per hero terkompresi rapi; sprite sheet Cut-In `<= 3840x1440` (aman di bawah batas tekstur GPU `4096px`); `.glb` konstruk `<= 2.5 MB`. | M2 |
| `REQ-MDL-014` | Validasi otomatis unit test dan gerbang inspeksi visual wajib lulus sebelum hero/musuh berstatus `final`. | `vitest` lulus uji grounding `0.05s` pada semua 6 clip + kelengkapan 5 aset studio 3D + validasi `cutinAnchors`, ditambah inspeksi visual lembar bukti dan video MP4. | M2 - M5 |

---

## 2. Kategori `REQ-CHR`: Identitas & Konsistensi Karakter (6 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Milestone |
| :--- | :--- | :--- | :---: |
| `REQ-CHR-001` | **Tes Siluet 64px:** Setiap tokoh langsung dibedakan dalam siluet dan ikon `64x64px` tanpa teks. | Terverifikasi pada lembar bukti skala `64x64px` untuk seluruh 4 starter (`kaelen`, `sera`, `lyra`, `dante`) di M2 dan 6 *unlockable* di M4-M5. | M2 / M4-M5 |
| `REQ-CHR-002` | **Hierarki Nilai & Kulit Hangat:** Kontras utama membingkai wajah, kerah, dan senjata (`50/30/20`) dengan kulit peach hangat bebas abu-abu. | Kulit wajah di render in-game dan studio jatuh di pita peach hangat (`R > G > B`); wajah tidak tertutup senjata atau tenggelam dalam bayangan gelap. | M2 / M4-M5 |
| `REQ-CHR-003` | **Jarak Warna Antar Karakter:** Seluruh 10 warna pengenal dasar dari `palette.json` terpisah tegas secara perseptual. | `node scripts/palette-lint.mjs` lulus `45 / 45` pasangan CIEDE2000 `>= 15.0` (terverifikasi min `16.63`). | M0 / M2 |
| `REQ-CHR-004` | **Motif Faksi Lawan (`LCP-02`) & *Vein Frost*:** Setiap hero membawa tepat 1 detail fisik faksi seberang sesuai lembar karakter. | Kaelen (kertas doa telemetri), Sera (lonceng sepatu kiri), Lyra (pengukur tekanan Axiom di *Crozier* + *Vein Frost*), Dante (catatan kalkulus + *slide-rule stylus*). | M2 / M4-M5 |
| `REQ-CHR-005` | **Tinggi Canon & Nama Pendek UI:** Skala tinggi 3D antar unit akurat dan bebas bug pemotongan string. | Tinggi root sesuai canon (`1.63 m` s.d. `1.88 m`, toleransi `+-2 cm`); data karakter memakai `shortName` eksplisit (`"Renji"`, bukan `"Dr."`). | M0 / M2 |
| `REQ-CHR-006` | **Paket 5 Aset Studio 3D Konsisten (0 Override AI 2D):** Splash RGBA + BG/FG, Cut-In 6-frame `3x2`, HUD Portrait `64x64`, Party Bust RGBA, dan Enemy Portrait semuanya dirender langsung dari rig 3D final. | Seluruh 5 file aset terverifikasi ada, transparan pada cutout, mata portrait di `33-38%` dengan `0%` oklusi senjata, dan koordinat `cutinAnchors` tepat di piksel. | M2 / M4-M5 |

---

## 3. Kategori `REQ-REND`: Shader Toon, Dunia 3D, & VFX (7 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Milestone |
| :--- | :--- | :--- | :---: |
| `REQ-REND-001` | **Single Scene `DirectionalLight` Binding:** Shader toon membaca arah dan warna cahaya langsung dari `SHARED_SCENE_LIGHT` stage/studio aktif. | Nol arah cahaya statis di `AnimeToonMaterial.ts`; preset studio warm & icon soft mengkalibrasi kulit peach hangat secara deterministik. | M2 |
| `REQ-REND-002` | **Wajah Anime Bersih & Hair Angel Ring:** Normal wajah diarahkan tulang `Head` (`uHeadForward` / `uHeadUp`) dan rambut memakai pita *Angel Ring*. | Kedua tim bebas belang bayangan hidung keras di semua sudut kamera; 4 layer wajah bebas *self-shadow*. | M2 |
| `REQ-REND-003` | **Outline `SkinnedMesh` Clip-Space:** Memakai `_smooth_normal` + warna outline faksi (`#14181F` / `#2A1A1E`) dengan dukungan `setOutlineScale`. | Outline stabil di jarak jauh maupun close-up tanpa celah sudut retak; menipis bersih pada render ikon `64x64`. | M2 |
| `REQ-REND-004` | **Bayangan & Boot-Sole Grounding Mutlak:** Preset `Standard` memakai `PCFSoftShadowMap` + contact shadow; preset `Mobile/Low` memakai contact blob shadow. | Uji otomatis setiap `0.05s` membuktikan `minY = 0.000m` (`+-0.0005m`) di seluruh 6 clip; nol kaki tenggelam atau melayang. | M2 |
| `REQ-REND-005` | **Selective Post-Processing (`Standard` Only):** Selective Bloom (`threshold >= 1.05`, `intensity <= 0.30`) + vignette halus; dimatikan total di `Mobile/Low` dan `Reduced FX`. | Preset mobile melewati seluruh pass post-processing; tidak ada pendaran neon melebar ke langit, porselen, atau kulit wajah. | M2 |
| `REQ-REND-006` | **Panggung 3 Lapis Kedalaman & Domain Shift Ultimate:** `C1` (*Axiom Yard*), `C0` (*Pylon 3*), `C0b` (*Seam Safehouse*) memakai `InstancedMesh` dengan kedalaman kanal/jembatan/skybox; setiap Ultimate mendukung grup Domain Shift terisolasi. | `C1` menampilkan jembatan rangka, refleksi kanal, sandbag, dan lantai menyatu; Domain Shift menyembunyikan arena utama sementara agar draw call tetap hemat (`<= 55 DC` mobile). | M2 (Stage 2-8 di M3-M5) |
| `REQ-REND-007` | **VFX Dual-Dialect & Muzzle Punch Bebas Wireframe:** `0` `wireframe: true`; Skill memiliki muzzle flash 3D (kerucut kilat, inti, cincin kejut, percikan) + hit-stop `0.08s`; Ultimate memiliki 2-frame anime impact frame + Reality Shatter. | Semua VFX menggunakan mesh/instanced pool dengan warna palet faksi; tidak menutupi wajah secara permanen; `Reduced FX` menurunkan partikel dan mematikan impact frame/bloom. | M2 |

---

## 4. Kategori `REQ-CAM`: Kamera Pertempuran & Cinema (4 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Milestone |
| :--- | :--- | :--- | :---: |
| `REQ-CAM-001` | **Kamera Gameplay Stabil & Anti-Oklusi (`<= 12%`):** Kamera battle utama membingkai party di depan-kiri dan musuh besar di kanan-tengah; **Skill biasa wajib tetap di 1 kamera gameplay** tanpa lompatan sudut kamera (hanya FOV push halus + directional shake). | Luas oklusi sekutu `<= 12%`; `0` pemotongan kamera berulang saat Skill biasa; `0` karakter terpotong tepi layar pada `1920x1080` dan `844x390`. | M2 |
| `REQ-CAM-002` | **Screen-Door Bayer 4x4 Dither Fade:** Unit atau prop di koridor pandang kamera-ke-target memudar halus lewat `uCameraDither`. | Ketika jarak objek ke sinar pandang `< 0.85 m`, dither Bayer 4x4 aktif tanpa artefak *depth-sorting*. | M2 |
| `REQ-CAM-003` | **Kamera Close-Up Ultimate & Hub `Seam Safehouse`:** Close-up charging Ultimate wajib memperlihatkan **mata hero dan inti senjata/tuas secara bersamaan**; kamera Safehouse bergeser halus (`0.6s`) ke hero terpilih. | Wajah hero tidak pernah terpotong di close-up charging pada `1920x1080` maupun `844x390`; menghormati `prefers-reduced-motion`. | M2 |
| `REQ-CAM-004` | **Framing Target, Reaksi Musuh, & Overview Terpisah:** Seluruh musuh, reaksi stagger/knockback, dan cincin target terlihat jelas tanpa saling menumpuk. | `0` target terpotong atau tertutup HUD; posisi slot Overview memisahkan setiap musuh dengan tegas. | M2 |

---

## 5. Kategori `REQ-CUT`: Sistem Cutscene 3D Hidup (7 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Milestone |
| :--- | :--- | :--- | :---: |
| `REQ-CUT-001` | **Blocking Alami di Set Khusus:** Aktor berdiri dalam formasi busur berjarak `1.2 - 2.5 m` dan saling menghadap pada titik blocking lokasi. | Selisih sudut hadap pembicara-pendengar `<= 35 derajat` pada seluruh adegan Stage 1. | M2 |
| `REQ-CUT-002` | **Ekspresi 8-State & Gerak Mulut Dialog:** Atlas wajah 4-layer berganti ekspresi sesuai emosi baris dialog dan mensimulasikan gerak bicara bersih saat teks mengalir. | Ekspresi berubah deterministik per baris dialog dan kembali ke pose diam saat teks selesai. | M2 |
| `REQ-CUT-003` | **Kedipan Alami & Eye `lookAt`:** Mata berkedip berkala `2.9 - 4.6` detik dan menatap pembicara aktif melalui `setGaze`. | Arah tatapan berpindah halus ke pembicara aktif tanpa kliping kelopak. | M2 |
| `REQ-CUT-004` | **Reaksi Pendengar Terprogram:** Pendengar merespons dialog dengan perubahan ekspresi, anggukan, atau gestur tubuh. | Minimal `1` reaksi pendengar terprogram setiap `2` baris dialog pada cutscene Stage 1. | M2 |
| `REQ-CUT-005` | **Katalog Shot Close-Up & Aturan 180 Derajat:** Mendukung `establishing_wide`, `two_shot`, `ots_speaker`, `closeup_emotion`, `listener_reaction`, dan `prop_insert`. | Wajah pembicara terbaca jelas pada shot dekat; `0` pelanggaran sumbu 180 derajat. | M2 |
| `REQ-CUT-006` | **Dinamika Kamera & Kotak Dialog Anti-Tumpang Tindih:** Tidak ada shot diam `> 7 detik`; kotak dialog tidak menutupi wajah karakter. | Tinggi kotak dialog `<= 22%` tinggi layar pada `1920x1080` dan `844x390`. | M2 |
| `REQ-CUT-007` | **UI Cutscene Bersih dengan Papan Nama Faksi (D7):** Subtitle di atas scrim `#14131E` dengan papan nama pembicara + warna faksi, tombol `Auto`, `Log`, `Skip` (+ konfirmasi pertama kali), tanpa label debug `//`. | Kontras subtitle `>= 15:1` (`26px` desktop / `18px` mobile), maks `2` baris; tutorial mekanik dipisah ke Battle Tutorial `T0`. | M1 / M2 |

---

## 6. Kategori `REQ-UI`: Sistem Desain Dua Dialek, Cut-In 4-Layer & Aksesibilitas (8 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Milestone |
| :--- | :--- | :--- | :---: |
| `REQ-UI-001` | **Palet Dua Dialek & Nol Warna Default Tailwind (`R4`):** Seluruh UI dan shader memakai token `palette.json` / `DESIGN.md`. | `node scripts/palette-lint.mjs --scan-src` mengembalikan `0` pelanggaran warna bawaan Tailwind. | M0 / M1 |
| `REQ-UI-002` | **Lantai Ukuran Teks & Angka Damage Tegas:** Teks kecil tetap terbaca dan angka damage terasa berbobot. | `0` teks `< 14px` (desktop) atau `< 13px` (mobile); angka damage `36-68px` (desktop) dan `22-44px` (mobile); judul Cut-In `52-66px` (desktop). | M1 / M2 |
| `REQ-UI-003` | **Target Sentuh Mobile (`844x390`):** Semua tombol interaktif mudah ditekan di layar HP landscape. | `100%` tombol interaktif `>= 44x44px` dengan jarak `>= 8px`; tombol utama Map & Safehouse tidak terpotong. | M1 |
| `REQ-UI-004` | **Kontras WCAG 2.1:** Seluruh pasangan latar-teks pada porselen Axiom, tinta Rite, perkamen, dan scrim gelap lulus standar. | `>= 4.5:1` teks normal dan `>= 3.0:1` kontrol besar/ikon (`15/15` lulus `palette-lint.mjs`). | M0 / M1 |
| `REQ-UI-005` | **Tipografi Lokal Offline (`.woff2`):** Tanpa Google Fonts CDN. | `Marcellus`, `Barlow Semi Condensed`, dan `IBM Plex Mono` dibundel lokal di `public/fonts/*.woff2`; `0` permintaan jaringan eksternal. | M0 |
| `REQ-UI-006` | **Anti-Kotak Bersarang & Skin Game Konsisten (`R5`):** Menghapus kesan web dashboard. | Maks `2` lapis nesting kontainer; `0` emoji, `0` label `//`, 1 radius sudut seragam, 3 varian tombol game baku. | M1 / M2 |
| `REQ-UI-007` | **Ikonografi Kustom & Cut-In 4-Layer Breakout:** Ikon domain/role/status konsisten (mode buta warna); Cut-In Ultimate memakai 4 layer identik (kepala keluar garis atas banner, `0` sambungan, reticle `196px`/`118px`, jeda `0.05s`, zoom `2.95x`, `0` tombol DOM saat Ultimate). | Zoom `1:1` garis batas Cut-In membuktikan `0` sambungan & `0` bayangan ganda; `domButtonsDuringUlt === []` & `Esc` nonaktif selama Ultimate. | M1 / M2 |
| `REQ-UI-008` | **Audio Lokal & Opsi Aksesibilitas Lengkap:** File audio lokal `.wav`/`.ogg` (BGM, SFX berlapis, UI, ambience; synth hanya fallback) + sakelar **`Kurangi Kilatan`**, **`Reduced FX`**, **Screen Shake**, dan **Hit-Stop**. | `100%` SFX utama dan BGM dari file audio di `public/assets/audio/`; `Kurangi Kilatan` mengganti kilatan terang menjadi transisi gelap-lembut. | M1 / M2 |

---

## 7. Kategori `REQ-INFO`: Kebijakan Informasi Pemain (`Show Combat Numbers` Default ON - D1 & D6, 6 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Milestone |
| :--- | :--- | :--- | :---: |
| `REQ-INFO-001` | **Ghost HP + Preview Stagger + Indikator `Crossphase!`:** Saat membidik target, tampilkan proyeksi kerusakan HP, pengurangan Stagger, dan sorotan `Crossphase!` jika memicu reaksi. | Pratinjau tampil instan sebelum eksekusi aksi dan akurat `100%` terhadap hasil engine deterministik. | M1 |
| `REQ-INFO-002` | **Keunggulan Domain & Tutorial `T0`:** Ikon Domain + indikator `Strong`/`Weak` + Tutorial interaktif `T0` yang menunggu input pemain (tidak hilang sendiri dalam 2 detik). | `4/5` penguji luar mampu menjelaskan reaksi Crossphase setelah Tutorial `T0`; semua penjelasan tersimpan di Archive. | M1 |
| `REQ-INFO-003` | **Strip Turn Order Miring (Kiri) dengan AV Default ON:** Kartu parallelogram miring (`skewX(-12deg)`), unit aktif diperbesar `~1.25x`, kartu musuh bergaris merah bebas oklusi senjata, nilai AV tampil default ON + preview pergeseran urutan. | Terverifikasi pada `1920x1080` dan `844x390`; `0%` oklusi senjata pada potret Kaelen maupun musuh. | M1 / M2 |
| `REQ-INFO-004` | **Kartu Party Pop-Out, Bar HP Angka, & Tombol Ultimate Bulat:** Kartu regu bawah memakai bust setengah badan pop-out di atas garis atas kartu, bar HP tipis dengan angka `HP / Max`, pip SP jelas (`+1 SP` / `-1 SP`), dan tombol Ultimate bulat menyala saat 100%. | Klik tombol Ultimate bulat langsung memicu Ultimate; nol tumpang tindih antara portrait pop-out dan teks nama hero. | M1 / M2 |
| `REQ-INFO-005` | **Penamaan Tunggal & Progresi Permanen Bebas Jargon AP:** Seluruh layar memakai istilah baku `docs/GLOSSARY.md` (`Flux`, `Fracture`, `Collapse`, `Safehouse`, `Roster`, `Archive`, `Hijacked Rail-Hound`) dan progresi permanen (Level, Tuning, Focus, Overdrive). | `0` nama lokasi berbeda antar Map/Stage/Battle; `0` sisa anggaran AP sementara di Stage 1. | M0 / M1 |
| `REQ-INFO-006` | **Angka Combat Default ON + Mode Ringkas & Lokalisasi `EN/ID`:** `Show combat numbers` default **ON** di Save v3 (termasuk Total Damage akumulatif multi-hit), dengan opsi **Mode Ringkas** (OFF) dan sakelar bahasa **EN / ID** di Settings. | Save v3 menyimpan preferensi angka & bahasa; seluruh teks UI/tooltip/tutorial tersedia dalam EN dan ID tanpa menerjemahkan nama diri. | M1 |

---

## 8. Kategori `REQ-PERF`: Kinerja, Engine Deterministik, & Offline Capacitor (5 Requirement)

| ID | Spesifikasi Terukur | Batas / Kriteria Lulus | Cakupan Milestone |
| :--- | :--- | :--- | :---: |
| `REQ-PERF-001` | **Kemurnian Engine Deterministik (`R6`):** Seluruh logika combat (termasuk Stagger, progresi, objektif) berada di `src/engine/` bebas React dan Three.js. | `npm test` lulus `100%` (`>= 47` unit test) + soak test 50-seed AI vs AI selesai `< 80` giliran tanpa hang. | M0 - M5 |
| `REQ-PERF-002` | **Target Frame Rate & Draw Calls (4v4 Aktif):** Validasi nyata pada desktop dan mobile landscape `844x390`. | Desktop `Standard`: `>= 60 FPS`, `<= 120 DC`; Mobile `844x390`: **`>= 55 FPS`**, `<= 70 DC` (acuan Kaelen v2.4 terukur `60 FPS avg`, `50-53 DC`). | M2 / M4-M5 |
| `REQ-PERF-003` | **Bebas Kebocoran Memori & WebGL:** Siklus masuk-keluar battle berulang tidak menumpuk geometri atau tekstur. | Uji `10x` siklus keluar-masuk battle: delta `.geometries` dan `.textures` `<= 2`. | M2 |
| `REQ-PERF-004` | **Kesiapan Offline Penuh Capacitor & Code-Split:** `0` request jaringan eksternal, loading progress bar, dan chunk splitting per layar. | Verifikasi offline tab Network = `0` eksternal; `npm run build` dan `cap:sync` bersih. | M1 / M5 |
| `REQ-PERF-005` | **Build Bersih & Nol Error Runtime:** Seluruh jalur kompilasi, lint, test, dan konsol browser bebas error. | `npm run typecheck`, `npm test`, `palette-lint`, `npm run build` exit `0`; `0` console error & `0` WebGL warning. | M0 - M5 |
