# Pipeline Aset & Standar Karakter 3D/2D (`docs/tech/asset-pipeline.md`)

Dokumen ini mengunci kontrak produksi untuk seluruh hero playable, musuh humanoid, konstruk mekanik `.glb`, paket 5 aset 2D berbasis studio 3D, dan gerbang penerimaan kualitas. Implementasi referensi terverifikasi berada pada sandbox Kaelen di `src/proto/` (`10 DC`, `60 FPS avg` di mobile `844x390`, `47/47` test lulus).

---

## 1. Standar Rig Humanoid Blocky-Contoured (`<= 12` Draw Calls)

### 1.1 Geometri & Proporsi
- **Bahasa Bentuk:** Seluruh anggota tubuh memakai *super-ellipse contoured loft* (`createContouredLoft`) dan *curved coat panel* (`createCurvedCoatPanel`) `[ADA: src/proto/kaelenBlockyRig.ts]` agar siluet kokoh bergaya anime modern, bukan balok kaku atau silinder mentah.
- **Proporsi Canon:** Tinggi root tepat sesuai profil karakter (`1.63 m` - `1.88 m`, toleransi `+-2 cm`), skala kepala `7.0 - 7.5`, dagu pendek-tegas, telinga dimajukan sedikit dan menempel rapi ke kepala, leher kokoh.
- **Kostum 3 Lapis + Motif Faksi Lawan:** Lapisan dalam, tengah, dan luar terpisah tegas secara bentuk dan nilai abu-abu; tiap hero membawa tepat `1` motif fisik faksi lawan (rincian per hero di [docs/characters/axiom.md](../characters/axiom.md) dan [docs/characters/rite.md](../characters/rite.md)).
- **Rambut Berkluster:** `5-7` gumpalan tapered jelas melengkung di atas alis (bukan gerigi helm), plus `ahoge`/jambul dan rambut belakang pada tulang sekunder terpisah.
- **Tangan dengan Jari Menggenggam (`0` DC Tambahan):** `handL` dan `handR` membentuk telapak, pelat buku jari, jari telunjuk, 3 jari melengkung bertingkat, dan ibu jari berlawanan yang menggenggam pas gagang senjata; digabung ke bucket `metal` atau `cloth`.

### 1.2 Hierarki Tulang Standar (`32` Tulang)
- **Inti & Kepala (6):** `root`, `pelvis`, `spine`, `chest`, `neck`, `head`.
- **Lengan & Tangan (8):** `shoulderL/R`, `upperArmL/R`, `forearmL/R`, `handL/R`.
- **Kaki (6):** `thighL/R`, `shinL/R`, `footL/R`.
- **Gerak Sekunder Kain & Rambut (6):** `coatTailL`, `coatTailR`, `coatTailBack`, `hairBangL`, `hairBangR`, `hairBack` (dapat disesuaikan untuk jubah/rok/kepang dengan jumlah tulang setara).
- **Senjata & Mekanik Khusus (6):** `weaponMount`, `muzzle`/ujung fokus, ditambah `2-4` tulang mekanik khas karakter (mis. `railSlide`, `chargeLever`, `barrelWingUpper`, `barrelWingLower`).

### 1.3 Bucket Material & Shader (`10 DC` Target, `<= 12 DC` Batas Keras)

| Bucket | Isi | Shader & Rim Faksi | Outline |
| :--- | :--- | :--- | :--- |
| `cloth` | Mantel, rompi, kemeja, celana, sabuk | `AnimeToonMaterial` + rim faksi (`#7CE8DC` Axiom / `#D6B577` Rite) | Masuk mesh outline welded (`_smooth_normal`) |
| `metal` | Armor, gesper, sarung tangan + jari menggenggam, senjata | `AnimeToonMaterial` + rim logam-faksi (`#9EECE4` / `#E0C488`) | Masuk mesh outline welded |
| `hair` | Cap rambut, gumpalan poni, `ahoge`, rambut belakang | `AnimeToonMaterial` + `hairStrandTex` + rim lembut | Masuk mesh outline welded |
| `skin` | Kepala & leher (`headSkinTex` dengan kontur hidung halus) | **Rim hangat saja (`#FFE4CC`)**; dilarang rim dingin/cyan ke wajah | Masuk mesh outline welded |
| `emissive` | Inti energi senjata, manset aksen, kristal/visor menyala | Boost HDR via `setChargeLevel()` | Tanpa outline |
| `outline` (1) | Welded inverted-hull `_smooth_normal` (`AnimeOutlineMaterialV3`) | `thickness: 0.0032` gameplay, `0.0018` saat render ikon HUD | - |
| `face_layers` (4) | `sclera`, `iris` (+ varian `irisIconTex`), `lashBrow`, `mouth` | `MeshBasicMaterial` bebas bayangan diri | Tanpa outline |

---

## 2. Atlas Wajah 8 Ekspresi & Animasi Keyframe (`>= 6` Klip)

### 2.1 Atlas Wajah 4-Layer UV (`1024x512`, Grid `4x2`) `[ADA: src/proto/kaelenFaceAtlas.ts]`
1. `neutral`: rileks alami.
2. `focused`: mata jauh lebih sipit, alis rendah merapat (harus jelas berbeda dari `determined`).
3. `smirk`: percaya diri, satu sudut bibir naik, alis asimetris.
4. `shout`: mulut kotak-trapesium dengan sudut turun, gigi atas dan bawah terlihat (tidak terkesan tertawa).
5. `hurt`: meringis sakit, satu mata terpejam tajam, gigi terkatup.
6. `shocked`: garis luar mata tipis terbuka tidak melingkar penuh (tidak mirip kacamata), pupil kecil.
7. `determined`: tatapan tajam intens, alis tegas, bibir rapat resolut.
8. `blink`: kelopak tertutup melengkung alami.

Fitur wajib wajah: `setGaze(nx, ny)`, auto-blink non-periodik (`2.9 - 4.6 s`), dan `setIconHighlightMode(true)` (catchlight putih besar untuk potret `64x64 px`).

### 2.2 Klip Animasi & Uji Boot-Sole Grounding (`0.05 s`) `[ADA: src/proto/kaelenAnimations.ts, src/proto/__tests__/protoBlocky.test.ts]`
- **Minimal 6 klip `AnimationMixer` per hero:** `idle`, `ready`, `skill`, `ultimate`, `hit`, `victory`.
- **Seamless Loop:** Frame awal dan akhir `idle` dan `ready` identik (toleransi `<= 0.001`).
- **Zero A-Pose:** Semua layar (`Title`, `Safehouse`, `Roster`, `Battle`) memakai pose khas karakter.
- **Boot-Sole Grounding Test (wajib lulus di `vitest`):** Setiap klip disampel tiap `0.05 s`:
  - Raw keyframe tidak tenggelam dalam (`raw.minY > -0.045 m`).
  - Setelah `groundRigFeetToFloor(root, footL, footR, 0)`: `minY` tepat `0.000 m` (`+-0.0005 m`) dan `footSpread < 0.05 m` saat berdiri/mendarat.

---

## 3. Paket 5 Aset 2D Berbasis Studio 3D (Nol Gambar AI 2D Terpisah)

Seluruh aset 2D dirender langsung dari rig 3D melalui kamera studio deterministik (`handleResize()` + `camera.updateMatrixWorld(true)` wajib dipanggil sebelum `projectNorm()` agar rasio `16:9` presisi sub-piksel).

### Kalibrasi Cahaya Studio (Anti Kulit Abu-Abu)
- **Hero Warm (`splash_action`, `ult_cutin`, `party_bust`):** Key light hangat dari depan-kiri-atas (`keyColor: '#FFD2A2'`, `hemiSky: '#EAD7CA'`, `hemiGround: '#6E5654'`, `shadowTint: '#7E5A62'`). Kulit pipi wajib jatuh di pita peach hangat (`R > G > B`, contoh terukur Kaelen `RGB(221, 204, 189)`). Bloom hanya menyentuh piksel emissive inti senjata, dilarang menyapu warna faksi ke wajah.
- **Icon Soft (`portrait_hud`):** Cahaya depan rata-lembut (`keyColor: '#FFDDC0'`, `hemiSky: '#F2E0D4'`, `hemiGround: '#866862'`), bayangan cel 2 tingkat bersih, outline `0.0018`, dan `setIconFaceMode(true)`.

### Daftar 5 Aset Wajib

| # | Berkas Output (`public/assets/characters/<id>/`) | Resolusi & Format | Spesifikasi Komposisi |
| :-: | :--- | :---: | :--- |
| 1 | `<id>_splash_full.png` + `_splash_bg.png` + `_splash_fg.png` | `1920x1080` RGBA (+ BG/FG terpisah) | Crop selutut 3/4, wajah besar & tegas, senjata tidak menutupi dada/wajah, jari menggenggam terbaca, rambut & mantel berkibar searah angin. |
| 2 | `<id>_ult_cutin_anim.png` + `_ult_cutin_char.png` + `_ult_cutin_bg.png` | `3840x1440` RGBA (`3x2` = 6 frame `1280x720`) | Komposisi diagonal khusus (bukan crop Splash), wajah keluar melewati garis atas banner (`33% -> 24%`), senjata miring diagonal (`-15` s.d. `-32` derajat), posisi mata stabil (`< 2 px`), ekspor `eyeX/Y`, `muzzleX/Y`, `barrelAngleDeg`, `coreX/Y`. |
| 3 | `<id>_portrait.png` | `512x512` PNG (teruji `64x64`) | Crop wajah ketat, mata di sepertiga atas (`y = 33-38%`), kepala mengisi `~80%` bingkai, ujung rambut/ahoge tidak terpotong kasar, `0%` gangguan baju/senjata, pose miring khas. |
| 4 | `<id>_party_bust.png` | `512x640` RGBA transparan | Potongan pinggang ke atas bebas oklusi senjata untuk pop-out Kartu Party. |
| 5 | `<enemy_id>_portrait.png` *(tiap musuh)* | `512x512` PNG (teruji `64x64`) | Crop kepala musuh di atas latar merah-oxblood dengan **`0%` oklusi senjata** atau bodi depan. |

Seluruh PNG studio wajib di-preload dengan `img.decode()` saat mount sebelum `isReady()` bernilai `true`.

---

## 4. Pipeline Konstruk Mekanik & Bos Non-Humanoid (`.glb`)

Konstruk mekanik (seperti `enemy_rail_hound`, `enemy_pylon_construct`, `boss_siege_colossus`, `boss_archon_meridian`) memakai `.glb` teroptimasi yang menyatu dengan `AnimeToonMaterial`:
1. Sumber mentah di `assets-raw/models/<id>.glb`: `<= 4.500` tris reguler, `<= 11.000` tris bos, `<= 4` material, tekstur `<= 1024px` (`512px` Low).
2. Optimasi dan daftar manifest melalui `npm run assets:optimize -- assets-raw/models/<id>.glb <id>` dan validasi `npm run validate:models`.
3. Wajib disertai `<enemy_id>_portrait.png` bebas oklusi senjata serta minimal `3` klip (`idle`, `attack`, `hit` dengan reaksi stagger fisik).

---

## 5. Tabel Anggaran Unit & Alur 6 Langkah Produksi

| Kategori Unit | Jalur Aset | Batas Draw Call | Klip Minimum | Paket Studio 2D |
| :--- | :--- | :---: | :---: | :--- |
| **Hero Humanoid** | Shared Blocky Rig (`SkinnedMesh`) | `10` target / `<= 12` | `6` | 4 aset hero (Splash, Cut-In 6f, Portrait, Party Bust) |
| **Musuh Humanoid** | Shared Blocky Rig (`SkinnedMesh`) | `<= 10` | `5` | Enemy Portrait `512x512` (`0%` oklusi) |
| **Konstruk Mekanik** | `.glb` Teroptimasi (`<= 4.500` tris) | `<= 8` | `>= 3` | Enemy Portrait `512x512` (`0%` oklusi) |
| **Bos Kampanye** | Blocky Rig atau `.glb` | `<= 14` | `>= 6` | Boss Portrait `512x512` + Telegraph |

### Alur 6 Langkah per Hero
1. Baca profil & palet karakter di [docs/characters/axiom.md](../characters/axiom.md) atau [docs/characters/rite.md](../characters/rite.md) + `palette.json`.
2. Bangun rig 32 tulang di `src/scene/heroes/<id>Rig.ts` memakai Shared Blocky Rig Kit (`<= 12 DC`).
3. Buat atlas wajah 8 ekspresi + `>= 6` klip `AnimationMixer` dan jalankan uji grounding `0.05 s` di `vitest`.
4. Render 4 pose studio hero (cahaya hangat untuk Splash/Cut-In/Bust, cahaya lembut + outline `0.0018` untuk Portrait).
5. Kemas aset ke `public/assets/characters/<id>/` dan verifikasi bloom lokal (nol warna dingin menyapu kulit).
6. Loloskan 6 syarat penerimaan di bawah ini sebelum menaikkan status karakter menjadi final.

---

## 6. Gerbang Penerimaan Karakter (Rubrik 100 Poin, Lulus `>= 85` + 0 Blocker)

1. **Performa & Kebersihan (`10` poin):** `heroDrawCalls <= 12`, mobile `844x390 >= 55 FPS` (`<= 70 DC` battle), `0` console/WebGL error, serta `typecheck`, `test`, `palette-lint`, dan `build` lulus.
2. **Proporsi, Siluet `64px`, & Kostum 3 Lapis (`20` poin):** Tinggi tepat canon, jari menggenggam terbaca, motif faksi lawan terlihat, langsung dikenali pada siluet `64px` hitam solid.
3. **8 Ekspresi Wajah & Hair Clumps (`20` poin):** Dirender dari 1 kamera identik; `shout`, `focused`, `shocked`, dan `determined` terpisah tegas; poni berkluster rapi.
4. **6 Klip & Grounding `0.05 s` (`15` poin):** Uji `vitest` grounding lulus 100%, `idle`/`ready` seamless loop, nol A-pose.
5. **Paket 5 Aset Studio 3D (`20` poin):** Kulit peach hangat, dada Splash terbuka, Cut-In 6 frame hidup (`0` sambungan di zoom `1:1`), Portrait `64x64` mata di `35%`, musuh `0%` oklusi senjata.
6. **Koreografi Skill (1 Cam) & Ultimate (2 Fase) (`15` poin):** Skill 1 kamera + muzzle flash + hit-stop `0.08 s` + stagger musuh; Ultimate Cut-In zoom `2.95x` + close-up mata & inti senjata + Adegan Ultimate + Total Damage akumulatif + audio sinkron.
