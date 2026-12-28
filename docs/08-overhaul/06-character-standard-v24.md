# Standar Baku Karakter & Presentasi v2.4 (Acuan Kaelen Blocky)

Dokumen ini mengunci **standar resmi produksi karakter 3D, aset 2D studio 3D, animasi, VFX, kamera, dan HUD** untuk seluruh hero playable dan musuh humanoid di *Aizn Zero: Crossphase*. Standar ini ditetapkan dari prototipe terverifikasi **Kaelen Blocky v2.4** (`src/proto/`, `10 DC` hero, `60 FPS avg` di mobile `844x390`, `47/47` unit test lulus) dan menggantikan seluruh spesifikasi VRoid `.vrm` lama.

> [!IMPORTANT]
> Jangan membuat hero baru atau mengubah hero yang ada sebelum seluruh persyaratan pada dokumen ini terpenuhi. Konstruk mekanik non-humanoid (seperti `enemy_rail_hound.glb`) tetap memakai `.glb` teroptimasi yang menyatu dengan `AnimeToonMaterial` dan wajib mengikuti standar ikon bebas oklusi senjata pada Bagian 3.5.

---

## 1. Standar Rig 3D & Material (`<= 12` Draw Calls per Hero)

Referensi implementasi: [kaelenBlockyRig.ts](../../src/proto/kaelenBlockyRig.ts), [kaelenFaceAtlas.ts](../../src/proto/kaelenFaceAtlas.ts).

### 1.1 Geometri & Proporsi Stylized Blocky-Contoured
- **Bahasa Bentuk:** Seluruh anggota tubuh memakai *super-ellipse contoured loft* (`createContouredLoft`) dan *curved coat panel* (`createCurvedCoatPanel`) agar siluet tampak bergaya anime modern yang kokoh, bukan balok kotak tajam atau primitif silinder mentah.
- **Proporsi Canon:** Tinggi root tepat sesuai lembar karakter (`1.63 m` s.d. `1.88 m`, toleransi `+-2 cm`), kepala `7.0 - 7.5` skala tubuh, dagu pendek-tegas, telinga menempel rapi sedikit maju, dan leher kokoh.
- **Kostum 3 Lapis + Motif `LCP-02`:** Lapisan dalam, tengah, dan luar terpisah tegas secara bentuk dan nilai warna; setiap hero membawa tepat 1 motif fisik faksi lawan sesuai lembar desain.
- **Rambut Berkluster:** Helai poni terpisah menjadi gumpalan jelas yang melengkung di atas alis (bukan gerigi helm), plus `ahoge` / jambul dan rambut belakang pada tulang sekunder terpisah (`hairBangL`, `hairBangR`, `hairBack`).
- **Tangan dengan Jari Menggenggam (`0` Draw Call Tambahan):** `handL` dan `handR` wajib membentuk telapak, pelat buku jari, jari telunjuk/pelatuk, 3 jari tengah-kelingking melengkung bertingkat, serta ibu jari berlawanan, digabung langsung ke bucket `metal` (atau `cloth`/`skin` sesuai desain sarung tangan).

### 1.2 Hierarki Tulang Standar (`32` Tulang)
Setiap hero humanoid wajib memakai peta tulang inti berikut agar clip, grounding solver, dan studio pose bisa berbagi utilitas bersama:
- **Inti & Kepala (6):** `root`, `pelvis`, `spine`, `chest`, `neck`, `head`.
- **Lengan & Tangan (8):** `shoulderL/R`, `upperArmL/R`, `forearmL/R`, `handL/R`.
- **Kaki (6):** `thighL/R`, `shinL/R`, `footL/R`.
- **Gerak Sekunder Kain & Rambut (6):** `coatTailL`, `coatTailR`, `coatTailBack`, `hairBangL`, `hairBangR`, `hairBack` (nama tulang kain dapat disesuaikan untuk jubah/rok/selendang dengan jumlah tulang setara).
- **Senjata & Mekanik Khusus (6):** `weaponMount`, `muzzle` (atau ujung fokus/bilah), ditambah minimal 2-4 tulang mekanik khas karakter (contoh Kaelen: `railSlide`, `chargeLever`, `barrelWingUpper`, `barrelWingLower`).

### 1.3 Anggaran Draw Call & Shader
- **Target Hero:** `10 DC` (batas keras `<= 12 DC`):
  - `5` `SkinnedMesh` bucket (`cloth`, `metal`, `hair`, `skin`, `emissive`) memakai `AnimeToonMaterial`.
  - `1` `SkinnedMesh` outline gabungan ber-normal mulus (`_smooth_normal`) memakai `AnimeOutlineMaterialV3` (`thickness: 0.0032` gameplay, `setOutlineScale(0.5625)` = `0.0018` saat render ikon HUD).
  - `4` layer wajah melengkung (`sclera`, `iris`, `lashBrow`, `mouth`).
- **Rim Faksi & Kulit Aman:** Material `cloth`, `metal`, dan `hair` memakai rim warna faksi (`#7CE8DC` / `#9EECE4` untuk Axiom; `#D6B577` / `#E08C7E` untuk Rite), sementara `skin` wajib memakai rim hangat (`#FFE4CC`) agar wajah tidak pernah tertular warna dingin atau abu-abu.

---

## 2. Standar Wajah (8 Ekspresi) & Animasi Keyframe (`>= 6` Clip)

### 2.1 Atlas Wajah 4-Layer UV (`4x2` Grid)
Setiap hero wajib memiliki 8 ekspresi baku pada atlas UV `1024x512` (`256x256` per sel):
1. `neutral` (rileks alami)
2. `focused` (mata jauh lebih sipit, alis rendah merapat, tegas berbeda dari `determined`)
3. `smirk` (percaya diri, satu sudut bibir naik, alis asimetris)
4. `shout` (mulut kotak-trapesium dengan sudut turun, gigi atas & bawah terlihat, tidak terkesan tertawa)
5. `hurt` (meringis sakit, satu mata terpejam tajam, gigi terkatup)
6. `shocked` (garis luar mata tipis terbuka tidak melingkar penuh agar tidak mirip kacamata, pupil kecil)
7. `determined` (tatapan tajam intens, alis tegas, bibir rapat resolut)
8. `blink` (kelopak tertutup melengkung alami)

Fitur wajah wajib:
- `setGaze(nx, ny)` melacak target kamera/pembicara di dalam batas sclera.
- Auto-blink deterministik non-periodik (`2.9 - 4.6 s`).
- `setIconHighlightMode(true)`: menukar tekstur iris ke varian catchlight putih besar agar mata tetap hidup pada ukuran `64x64 px`.

### 2.2 Clip Animasi & Grounding Solver (`0.05s`)
Referensi implementasi: [kaelenAnimations.ts](../../src/proto/kaelenAnimations.ts), [protoBlocky.test.ts](../../src/proto/__tests__/protoBlocky.test.ts).
- **Minimal 6 Clip Keyframe `AnimationMixer` per Hero:** `idle`, `ready`, `skill`, `ultimate`, `hit`, `victory`.
- **Seamless Loop:** Frame awal dan akhir pada `idle` dan `ready` harus identik (toleransi `<= 0.001`).
- **Zero A-Pose:** Semua layar (`Title`, `Safehouse`, `Roster`, `Battle`) wajib memakai pose berkarakter; A-pose dilarang muncul di build mana pun.
- **Boot-Sole Grounding Test (Wajib Lulus di Unit Test):** Setiap clip disampel tiap `0.05s` dari `0` sampai durasi penuh:
  - Raw keyframe tidak boleh tenggelam dalam (`raw.minY > -0.045 m`).
  - Setelah `groundRigFeetToFloor(root, footL, footR, 0)`: `minY` tepat `0.000 m` (`+-0.0005 m`) dan selisih tinggi kedua telapak (`footSpread`) `< 0.05 m` pada pose berdiri/mendarat.

---

## 3. Standar Paket 5 Aset 2D Berbasis Studio 3D (0 Override AI 2D)

Seluruh aset 2D wajib dirender langsung dari rig 3D karakter lewat studio kamera deterministik (panggil `handleResize()` + `camera.updateMatrixWorld(true)` sebelum proyeksi koordinat agar rasio `16:9` akurat 100%).

### 3.1 Kalibrasi Cahaya Studio (Anti Kulit Abu-Abu)
- **Hero Warm (`splash_action`, `ult_cutin`, `party_bust`):** Key light hangat dari depan-kiri-atas (`keyColor: '#FFD2A2'`, `hemiSky: '#EAD7CA'`, `hemiGround: '#6E5654'`, `shadowTint: '#7E5A62'`). Kulit wajah wajib jatuh di pita peach hangat (`R > G > B`, bebas kelabu). Pascaproses bloom hanya boleh menargetkan piksel emissive inti senjata, dilarang menyapu warna faksi ke wajah.
- **Icon Soft (`portrait_hud`):** Cahaya depan rata-lembut (`keyColor: '#FFDDC0'`, `hemiSky: '#F2E0D4'`, `hemiGround: '#866862'`), bayangan cel 2 tingkat bersih, outline tipis (`0.0018`), dan `setIconFaceMode(true)`.

### 3.2 Spesifikasi 5 Aset Wajib per Karakter
| # | File Aset | Resolusi & Format | Spesifikasi Komposisi Wajib |
| :-: | :--- | :---: | :--- |
| 1 | `<id>_splash_full.png` + `<id>_splash_bg.png` + `<id>_splash_fg.png` | `1920x1080` RGBA transparan (+ BG & FG terpisah) | Crop selutut 3/4, wajah besar & tegas, posisi senjata membuka dada/harness/siluet lengan (tidak menutupi badan/wajah), jari menggenggam terbaca, seluruh rambut & mantel berkibar ke 1 arah angin konsisten. |
| 2 | `<id>_ult_cutin_anim.png` + `<id>_ult_cutin_char.png` + `<id>_ult_cutin_bg.png` | `3840x1440` RGBA (`3x2` = 6 frame `1280x720`) | Komposisi diagonal khusus (bukan crop Splash), wajah besar keluar melewati garis atas banner (`33% -> 24%`), senjata/fokus miring diagonal di dalam banner (`barrelAngleDeg` sekitar `-15°` s.d. `-32°`), 6 frame gerak 3D nyata rambut/mantel/energi dengan posisi mata stabil (`< 2 px`), ekspor `eyeX/Y`, `muzzleX/Y`, `barrelAngleDeg`, `coreX/Y`. |
| 3 | `<id>_portrait.png` | `512x512` PNG (teruji pada `64x64 px`) | Crop wajah ketat, mata tepat di sepertiga atas (`y = 33-38%`), kepala mengisi `~80%` bingkai, ujung rambut/ahoge boleh menyentuh tepi atas, `0%` gangguan baju/senjata, kepala miring khas per karakter, tatapan langsung ke lensa. |
| 4 | `<id>_party_bust.png` | `512x640` RGBA transparan | Potongan setengah badan (pinggang ke atas) bebas oklusi senjata untuk efek pop-out di atas garis Kartu Party. |
| 5 | `<enemy_id>_portrait.png` *(untuk tiap musuh)* | `512x512` PNG (teruji pada `64x64 px`) | Crop kepala musuh bersih di atas latar merah-oxblood dengan bingkai merah, `0%` oklusi senjata atau bagian tubuh depan. |

---

## 4. Standar Koreografi Skill, Ultimate 2-Fase & Battle HUD

### 4.1 Skill Biasa (`~2.0 - 2.2 s`)
- **Satu Kamera Gameplay:** Tetap pada kamera battle utama sepanjang animasi (0 potongan pindah sudut kamera), hanya dorongan FOV halus saat membidik (`39 -> 36.5`) dan directional shake saat tembak/benturan.
- **Bobot Pukulan:** Muzzle/impact VFX 3D tajam (kerucut kilat, cincin kejut, percikan), **hit-stop `0.08 s` (`80 ms`)**, recoil tubuh & senjata nyata namun realistis (laras tidak terangkat ke langit), dan reaksi musuh jelas (terdorong mundur `+1.0 - 1.25 m`, terangkat miring, getaran bodi, hit-flash putih).

### 4.2 Ultimate (`6.0 - 8.0 s`, 2 Fase Berurutan Ketat)
- **Fase A (`0.00 - 1.15 s`): Cut-In Hidup 4-Layer + Eye-Anchored Zoom-Lock:**
  - Layer 1 (latar banner bermask) -> Layer 2 (garis bingkai diagonal) -> Layer 3 (badan 6-frame bermask dalam banner) -> Layer 4 (salinan kepala 6-frame tanpa mask di atas garis, 100% transform & frame identik -> `0` sambungan, `0` bayangan ganda).
  - Dorongan kamera halus (`1.00 -> 1.08`), pendar mata faksi di `(eyeX, eyeY)`.
  - `0.72 - 0.88 s`: Reticle optik/sigil tebal (`196px` desktop / `118px` mobile, `strokeWidth 6.5-8`) mengunci tepat di piksel mata.
  - `0.88 - 0.93 s`: Jeda hentakan wajib **`0.05 s`**.
  - `0.93 - 1.15 s`: Zoom agresif menuju titik mata hingga **`~2.95x`** + radial speed lines -> garis tembakan/aksen pra-kilat (`1.05 - 1.12 s`) -> kilatan warna faksi 2-3 frame (`1.11 - 1.16 s`, berubah menjadi transisi gelap-lembut saat **`Kurangi Kilatan`** aktif).
- **Fase B (`1.15 s - akhir`): Cinema 3D + Domain Shift + Total Damage Akumulatif:**
  - Close-up gestur mekanis/taktil yang memperlihatkan **mata hero dan inti senjata/fokus secara bersamaan** (wajah tidak boleh terpotong).
  - Transisi penuh (iris wipe) menuju **Domain Shift** ruang konseptual faksi (menyembunyikan arena utama -> hemat draw call).
  - Klimaks serangan + **2-frame Anime Impact Frame** + Reality Shatter kembali ke arena.
  - **Total Damage akumulatif** naik perlahan mengikuti setiap hit (dari hit pertama hingga detonasi akhir, tidak langsung meloncat ke angka akhir).
  - **Cinema Gate:** Selama Ultimate berlangsung, **`0` tombol DOM** boleh tampil dan tombol `Esc` dinonaktifkan.

### 4.3 Battle HUD Baku (`1920x1080` & `844x390`)
- **Turn Order Miring (Kiri):** Kartu parallelogram (`skewX(-12deg)`), unit aktif diperbesar (`~1.25x`), musuh bergaris merah, semua potret bebas oklusi senjata.
- **Kartu Party (Bawah):** Portrait setengah badan pop-out di atas tepi atas kartu (padding teks tidak bersentuhan dengan bahu/kerah), bar HP tipis + angka, dan tombol Ultimate bulat menyala saat energi penuh 100%.
- **Angka Combat Default ON** (mode Compact opsional di Settings) + toggle `Kurangi Kilatan` dan `Reduced FX`.

---

## 5. Checklist Gerbang Penerimaan Karakter Baru

Setiap karakter baru baru boleh naik status ke `final` apabila lulus seluruh butir berikut:
1. `heroDrawCalls <= 12` (target `10 DC`) dan `0` console/WebGL error di desktop `1920x1080` dan mobile `844x390`.
2. Seluruh 6 clip lulus uji boot-sole grounding tiap `0.05s` di `vitest`.
3. Inspeksi visual 8 ekspresi dari 1 kamera identik lulus (tidak ada `shout` mirip tawa, `shocked` mirip kacamata, atau `focused` sama dengan `determined`).
4. Inspeksi visual paket 5 aset studio 3D lulus (kulit hangat bebas abu-abu, dada/siluet terbuka, jari terbaca, ikon `64x64` tajam, border breakout `1:1` nol sambungan).
5. Rekaman video MP4 Skill (`1` kamera gameplay + recoil + enemy stagger) dan Ultimate (`2` fase + audio sinkron) lulus tinjauan visual.
6. Mobile `844x390` stabil `>= 55 FPS` (`<= 70 DC`) dan `npm run typecheck`, `npm test`, `palette-lint`, serta `npm run build` lulus exit `0`.
