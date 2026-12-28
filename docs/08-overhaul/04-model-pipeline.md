# Pipeline Produksi Karakter & Aset Studio 3D (Standar Blocky v2.4)

Dokumen ini **menggantikan sepenuhnya** pipeline lama *Route C (VRoid Studio + Blender `.vrm`)* dengan alur produksi in-house yang telah terverifikasi pada prototipe **Kaelen Blocky v2.4** (`10 DC`, `60 FPS avg` di mobile `844x390`, `47/47` test lulus). Kontrak detail tiap metrik dikunci pada [06-character-standard-v24.md](./06-character-standard-v24.md).

---

## 1. Alur Kerja End-to-End Karakter Humanoid (6 Langkah Baku)

```text
[1. Lembar Desain & Palet]   Baca docs/08-overhaul/02-character-sheets/<id>.md dan palette.json.
                             Kunci tinggi canon, siluet 64px, kostum 3 lapis, senjata, & motif LCP-02.
            |
            v
[2. Rig Blocky-Contoured]    Bangun rig 32 tulang di src/scene/rig/<id>Rig.ts memakai shared kit:
   (<= 12 DC, target 10 DC)  createContouredLoft, createCurvedCoatPanel, jari menggenggam (metal),
                             5 bucket SkinnedMesh + 1 welded _smooth_normal outline + 4 layer wajah.
            |
            v
[3. Atlas Wajah & 6 Clip]    Buat atlas wajah 8 ekspresi (neutral, focused, smirk, shout, hurt,
   (AnimationMixer)          shocked, determined, blink) + icon highlight mode.
                             Susun >= 6 clip (idle, ready, skill, ultimate, hit, victory) + uji
                             boot-sole grounding setiap 0.05s via vitest.
            |
            v
[4. Studio 3D Capture]       Definisikan 4 pose studio hero (splash_action, ult_cutin 6 frame,
   (Kulit Peach Hangat)      portrait_hud outline 0.0018, party_bust) + kalibrasi lighting hangat.
                             Jalankan skrip capture headless -> ekspor PNG RGBA + cutinAnchors 16:9.
            |
            v
[5. Kemas Paket 5 Aset 2D]   Bangun aset final ke public/assets/characters/<id>/ (atau proto/):
   (Bloom Lokal Saja)        splash_full RGBA (+ bg/fg), ult_cutin_anim 3x2 (3840x1440),
                             portrait 512x512 (uji 64x64), party_bust 512x640 RGBA.
                             DILARANG menyapu warna faksi/cyan ke kulit wajah di pascaproses.
            |
            v
[6. Audit Visual & Gate]     Inspeksi papan bukti 8 ekspresi, Splash/Cut-In/64x64, border zoom 1:1
                             (0 sambungan), video MP4 Skill (1 cam) & Ultimate (2 fase + audio),
                             serta lulus typecheck, vitest, palette-lint, build, dan mobile >= 55 FPS.
```

---

## 2. Alur Kerja Konstruk Mekanik & Bos Non-Humanoid (`.glb`)

Konstruk mekanik seperti `enemy_rail_hound` (dan kelak `enemy_aegis_construct`, `boss_siege_colossus`, `boss_archon`) tetap memakai jalur `.glb` ringan yang kompatibel penuh dengan `AnimeToonMaterial` dan `ModelAssetLoader`:
1. Sumber mentah disimpan di `assets-raw/models/<id>.glb` (`<= 4.500` tris untuk konstruk reguler, `<= 11.000` tris untuk bos, tekstur `<= 1024px`).
2. Optimasi & pendaftaran manifest via `npm run assets:optimize -- assets-raw/models/<id>.glb <id>` dan validasi via `npm run validate:models`.
3. **Wajib Studio Enemy Portrait:** Setiap musuh `.glb` maupun humanoid wajib memiliki render studio kepala khusus `<id>_portrait.png` (`512x512`, latar merah-oxblood, teruji di `64x64 px`) dengan **`0%` oklusi senjata** untuk kartu Turn Order musuh.

---

## 3. Tabel Anggaran Teknis Resmi (v2.4)

| Kategori Unit | Contoh ID | Jalur Aset | Target DC / Batas Keras | Klip Minimum | Paket Studio 2D Wajib |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Hero Humanoid** | `kaelen`, `sera`, `lyra`, `dante` | Shared Blocky Rig (`SkinnedMesh`) | `10 DC` / **`<= 12 DC`** | `6` (`idle`, `ready`, `skill`, `ultimate`, `hit`, `victory`) | Splash RGBA (+BG/FG), Cut-In `3x2` 6f, Portrait `64x64`, Party Bust RGBA |
| **Musuh Humanoid** | `enemy_choir_stigmatist`, `enemy_vector_enforcer` | Shared Blocky Rig (`SkinnedMesh`) | `<= 10 DC` | `5` (`idle`, `attack`, `skill`, `hit`, `ko`) | Enemy Portrait `512x512` (`0%` oklusi senjata) |
| **Konstruk Mekanik** | `enemy_rail_hound`, `enemy_aegis_construct` | `.glb` Teroptimasi (`<= 4.500` tris) | `<= 8 DC` | `>= 3` (`idle`, `attack`, `hit`) | Enemy Portrait `512x512` (`0%` oklusi senjata) |
| **Bos Kampanye** | `boss_malakor_tribunal`, `boss_archon_meridian` | Blocky Rig (humanoid) atau `.glb` (konstruk) | `<= 14 DC` | `>= 6` (termasuk `channel`, `ultimate`) | Boss Portrait `512x512` + Cut-In/Telegraph |

---

## 4. Kontrak Material, Outline & Cahaya Studio

### 4.1 Bucket Material Hero (`5 + 1 + 4 = 10 DC`)
| Bucket | Peran Shader `AnimeToonMaterial` | Rim Faksi | Catatan Outline |
| :--- | :--- | :--- | :--- |
| `cloth` | Mantel, rompi, kemeja, celana, sabuk | Rim warna faksi (`#7CE8DC` Axiom / `#D6B577` Rite) | Masuk mesh outline welded (`_smooth_normal`) |
| `metal` | Armor, gesper, sarung tangan + **jari menggenggam**, senjata | Rim logam-faksi (`#9EECE4` / `#E0C488`) | Masuk mesh outline welded |
| `hair` | Cap rambut + gumpalan poni + `ahoge` + rambut belakang (`hairStrandTex`) | Rim lembut (`#C8F2EC` / `#F2DFC8`) | Masuk mesh outline welded |
| `skin` | Kepala & leher (`headSkinTex` dengan kontur hidung halus) | **Rim hangat saja (`#FFE4CC`)**, dilarang rim dingin/cyan | Masuk mesh outline welded |
| `emissive` | Inti energi senjata, manset aksen, kristal/visor menyala | Boost HDR via `setChargeLevel()` | Tanpa outline |
| `face_layers` (4) | `sclera`, `iris` (+ varian `irisIconTex`), `lashBrow`, `mouth` | `MeshBasicMaterial` bebas bayangan diri | Tanpa outline |

### 4.2 Disiplin Proyeksi & Preload Aset Studio
1. **Sinkronisasi Rasio Kamera:** Setiap pemanggilan `setStudioPose()` wajib memanggil `handleResize()` dan menyinkronkan `camera.aspect` serta `camera.updateMatrixWorld(true)` **sebelum** menjalankan `projectNorm()` agar `eyeX/Y`, `muzzleX/Y`, dan `barrelAngleDeg` akurat hingga sub-piksel pada `16:9`.
2. **Eager Preload + `img.decode()`:** Seluruh PNG studio (`*_ult_cutin_anim.png`, `*_splash_full.png`, `*_portrait.png`, `*_party_bust.png`, `*_portrait.png` musuh) wajib di-preload dan di-decode saat mount sebelum `isReady()` bernilai `true` agar pemicuan pertama Ultimate bebas kedipan kosong.

---

## 5. Rubrik Penerimaan Karakter (100 Poin, Lulus `>= 85` + 0 Blocker)

| Kriteria | Bobot | Syarat Skor Penuh |
| :--- | :---: | :--- |
| **1. Proporsi, Siluet 64px & Kostum 3 Lapis + `LCP-02`** | `20` | Langsung dikenali pada `64px`, jari menggenggam terbaca, motif faksi lawan terlihat jelas, tinggi tepat canon. |
| **2. 8 Ekspresi Wajah & Hair Clumps** | `20` | Seluruh 8 ekspresi dari 1 kamera identik tajam & tidak ambigu (`shout`, `focused`, `shocked`, `determined` terpisah tegas); poni rapi tidak seperti helm. |
| **3. 6 Clip Animasi & Grounding `0.05s`** | `15` | `vitest` grounding `0.05s` lulus 100%, `idle`/`ready` seamless loop, recoil Skill realistis, nol A-pose. |
| **4. Paket 5 Aset Studio 3D (Kulit Hangat & Anti-Oklusi)** | `20` | Kulit peach hangat bebas abu-abu, dada/siluet Splash terbuka, Cut-In 6 frame hidup (`0` sambungan di zoom `1:1`), Portrait `64x64` mata di `35%`, musuh `0%` oklusi senjata. |
| **5. Koreografi Skill (1 Cam) & Ultimate (2 Fase)** | `15` | Skill 1 kamera + muzzle flash + hit-stop `0.08s` + stagger musuh; Ultimate Cut-In zoom `2.95x` + close-up mata & inti senjata utuh + Domain Shift + damage akumulatif. |
| **6. Performa & Kebersihan Teknis** | `10` | `<= 12 DC` hero, mobile `844x390 >= 55 FPS`, `0` console error, `typecheck` + `test` + `palette-lint` + `build` exit `0`. |
| **Batas Lulus** | **`>= 85 / 100`** | Di bawah `85` atau gagal salah satu gerbang keras wajib iterasi sebelum masuk build utama. |
