# Traceability Matrix (`REQ-*` -> Verifikasi -> Bukti -> Status Nyata)

Matriks ini memetakan **59 requirement** pada [03-requirements.md](./03-requirements.md) beserta **Status Nyata Produk** setelah audit putaran 1-2 dan penguncian Fase 0.

**Legenda Status Teknis (Gate Lama):**
- `PASS_GATE_B`: Lulus pemeriksaan teknis Vertical Slice Stage 1 di Chromium (`1920x1080` & `844x390`), build, dan lint.
- `PASS_GATE_A`: Lulus pemeriksaan teknis aset Stage 1 melalui `npm run validate:models` dan `/dev/model-lab`.
- `PARTIAL_SLICE`: Berfungsi di Stage 1, tetapi melanggar target optimasi atau belum mencakup Stage 2-8.

**Legenda Status Nyata Produk (Kolom Wajib Fase 0+):**
- `placeholder`: Aset/fitur belum punya model, animasi, atau implementasi produksi (disembunyikan lewat `src/config/contentGate.ts`).
- `greybox`: Berfungsi secara teknis, tetapi visual, animasi, audio, atau UX belum mencapai target rilis (*HSR-lite* / keypaint) dan dijadwalkan di Fase 1-4.
- `final`: Siap rilis dan telah lulus seluruh gate baru (**G-Visual**, **G-Playtest**, **G-Perf**, **G-Content**).

---

## 1. Model 3D & Pipeline (`REQ-MDL-001` .. `014`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Teknis | Status Nyata |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| `REQ-MDL-001` | `manifest.json` kosong | Fase 4-7 | `npm run validate:models` (`6/6` Stage 1; 6 hero + 13 musuh belum ada) | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` | `greybox` |
| `REQ-MDL-002` | `100%` hero memakai `StylizedActorBuilder` | Fase 0 / 4 | `contentGate.ts` menyembunyikan 6 hero placeholder; 4 starter masih base sample recolor | [contentGate.ts](../../src/config/contentGate.ts) | `PASS_GATE_B` | `greybox` |
| `REQ-MDL-003` | Batas lama `6500` | Fase 4 | `validate-model.mjs` (`6/6 <= cap`); profil FPS perangkat nyata di Fase 4 | [model-acceptance-report.md](./model-acceptance-report.md) | `PASS_GATE_A` | `greybox` |
| `REQ-MDL-004` | Nol rig humanoid VRM | Fase 4 | Rig humanoid aktif, tetapi gerak masih `sin()` prosedural & A-pose (animasi keyframe di Fase 4) | [AnimeActorUnit.ts](../../src/scene/AnimeActorUnit.ts) | `PASS_GATE_B` | `greybox` |
| `REQ-MDL-005` | `0` ekspresi VRM | Fase 4 | `14/14` ekspresi & lip-sync aktif, tetapi kamera cutscene terlalu jauh (close-up di Fase 4) | [04-cutscene-1920x1080.png](./vertical-slice/04-cutscene-1920x1080.png) | `PASS_GATE_B` | `greybox` |
| `REQ-MDL-006` | `0` SpringBone aktif | Fase 4 | `vrm.update(dt)` aktif setiap frame (`10-17` chains) | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` | `greybox` |
| `REQ-MDL-007` | Tidak ada tekstur hero VRM | Fase 4 | Tekstur masih recolor base sample (kostum 3 lapis painted di Fase 4) | [07-codex-1920x1080.png](./vertical-slice/07-codex-1920x1080.png) | `PASS_GATE_B` | `greybox` |
| `REQ-MDL-008` | Tidak ada `_SMOOTH_NORMAL` | Fase 4 | Dibaca oleh `createAnimeOutlineMaterialV3`; masih ada artefak outline di Dante | [AnimeToonMaterial.ts](../../src/scene/AnimeToonMaterial.ts) | `PASS_GATE_B` | `greybox` |
| `REQ-MDL-009` | Tidak ada mask `COLOR_0.a` | Fase 4 | Dibaca sebagai `outlineMask = color.a` di shader outline | [AnimeToonMaterial.ts](../../src/scene/AnimeToonMaterial.ts) | `PASS_GATE_B` | `greybox` |
| `REQ-MDL-010` | `LICENSES.md` belum ada | Fase 0 / 3-7 | `6/6` entri CC0/Original terverifikasi; diperluas untuk aset 2D/audio/3D baru | [LICENSES.md](../../public/assets/models/LICENSES.md) | `PASS_GATE_A` | `final` |
| `REQ-MDL-011` | Substring ad-hoc di loader | Fase 4 | `classifyMaterialName` memetakan semua prefiks material | [ModelAssetLoader.ts](../../src/scene/ModelAssetLoader.ts) | `PASS_GATE_B` | `final` |
| `REQ-MDL-012` | Senjata primitif terpisah | Fase 4 | Senjata terpasang, tetapi bentuk masih primitif & tongkat Lyra clipping di Safehouse | [03-safehouse-844x390.png](./vertical-slice/03-safehouse-844x390.png) | `PASS_GATE_B` | `greybox` |
| `REQ-MDL-013` | Belum ada `.vrm` | Fase 4 | `0.23 - 3.1 MB <= cap`; kompresi & layar loading di Fase 2/4 | [model-acceptance-report.md](./model-acceptance-report.md) | `PASS_GATE_A` | `greybox` |
| `REQ-MDL-014` | `0` hero diterima | Fase 4-7 | 4 starter masuk overhaul Fase 4; 6 hero sisanya `placeholder` (disembunyikan) | [contentGate.ts](../../src/config/contentGate.ts) | `PASS_GATE_B` | `greybox` |

---

## 2. Identitas Karakter (`REQ-CHR-001` .. `006`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Teknis | Status Nyata |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| `REQ-CHR-001` | Primitif silinder serupa | Fase 4 | 4 starter masih memakai pakaian base sample VRoid (termasuk seragam sekolah Sera) | [01-title-1920x1080.png](./vertical-slice/01-title-1920x1080.png) | `PASS_GATE_B` | `greybox` |
| `REQ-CHR-002` | Nilai gelap seragam | Fase 4 | Kulit terlalu terang/rata dan highlight rambut kurang terbaca di jarak battle | [05-battle-ots-1920x1080.png](./vertical-slice/05-battle-ots-1920x1080.png) | `PASS_GATE_B` | `greybox` |
| `REQ-CHR-003` | Warna Tailwind tumpang tindih | Fase 0+ | `node scripts/palette-lint.mjs --scan-src` (`0` pelanggaran) | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` | `final` |
| `REQ-CHR-004` | Tanpa motif faksi lawan | Fase 4-7 | Motif `LCP-02` ada di 4 starter; 6 hero lain `placeholder` | [07-codex-1920x1080.png](./vertical-slice/07-codex-1920x1080.png) | `PASS_GATE_B` | `greybox` |
| `REQ-CHR-005` | Tinggi seragam + bug `"Dr."` | Fase 0 / 4 | `getShortName` bersih; penamaan seragam dikunci di `docs/GLOSSARY.md` | [GLOSSARY.md](../GLOSSARY.md) | `PASS_GATE_B` | `final` |
| `REQ-CHR-006` | `AvatarRenderer` boneka primitif | Fase 3 | Crop render 3D musuh tidak terbaca di 844x390; diganti bust 2D & ikon 2D di Fase 3 | [05-battle-ots-844x390.png](./vertical-slice/05-battle-ots-844x390.png) | `PASS_GATE_B` | `greybox` |

---

## 3. Rendering, Dunia 3D, & VFX (`REQ-REND-001` .. `007`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Teknis | Status Nyata |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| `REQ-REND-001` | Arah cahaya di-hardcode | Fase 4 | `syncSharedSceneLight` aktif; perlu penyetelan lighting & color grading per lokasi | [AnimeToonMaterial.ts](../../src/scene/AnimeToonMaterial.ts) | `PASS_GATE_B` | `greybox` |
| `REQ-REND-002` | `faceNormalBias` statis; nol *Angel Ring* | Fase 4 | Shader aktif, tetapi skin ramp & *Angel Ring* perlu tuning ulang agar terbaca di battle | [03b-safehouse-rite-corner-1920x1080.png](./vertical-slice/03b-safehouse-rite-corner-1920x1080.png) | `PASS_GATE_B` | `greybox` |
| `REQ-REND-003` | `ModelAssetLoader` lewati `SkinnedMesh` | Fase 4 | Outline `SkinnedMesh` aktif; perlu pembersihan artefak warna di Dante | [ModelAssetLoader.ts](../../src/scene/ModelAssetLoader.ts) | `PASS_GATE_B` | `greybox` |
| `REQ-REND-004` | Bayangan gelap polos | Fase 4 | `PCFSoftShadowMap` (`Standard`) + contact shadow (`Low`) | [04-cutscene-1920x1080.png](./vertical-slice/04-cutscene-1920x1080.png) | `PASS_GATE_B` | `greybox` |
| `REQ-REND-005` | Tanpa post-processing selektif | Fase 4 | `UnrealBloomPass` aktif; color grading keypaint & preset 3-tier di Fase 4 | [ArenaScene.ts](../../src/scene/ArenaScene.ts) | `PASS_GATE_B` | `greybox` |
| `REQ-REND-006` | Pelat gelap + 4 torus aditif | Fase 4-7 | `C1`/`C0`/`C0b` masih greybox tanpa tekstur; `C2-C8` `placeholder` (tersembunyi) | [05-battle-ots-1920x1080.png](./vertical-slice/05-battle-ots-1920x1080.png) | `PASS_GATE_B` | `greybox` |
| `REQ-REND-007` | `wireframe: true` di `AnimeActorUnit.ts` | Fase 4 | `wireframe: true` = `0`; VFX 12 skill + Stagger + Crossphase diperluas di Fase 4 | [VfxManager.ts](../../src/scene/VfxManager.ts) | `PASS_GATE_B` | `greybox` |

---

## 4. Kamera Pertempuran (`REQ-CAM-001` .. `004`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Teknis | Status Nyata |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| `REQ-CAM-001` | Oklusi `36.8% - 101.5%` | Fase 4 | Oklusi rendah, tetapi Dante terpotong tepi kanan & musuh terlalu kecil (framing HSR di Fase 4) | [05-battle-ots-1920x1080.png](./vertical-slice/05-battle-ots-1920x1080.png) | `PASS_GATE_B` | `greybox` |
| `REQ-CAM-002` | Tanpa dither fade koridor | Fase 4 | Bayer 4x4 `uCameraDither` aktif di toon & outline shader | [ArenaScene.ts](../../src/scene/ArenaScene.ts) | `PASS_GATE_B` | `final` |
| `REQ-CAM-003` | Prep 2D statis | Fase 4 | Safehouse 3D aktif, tetapi label menimpa Dante & tongkat Lyra clipping di 844x390 | [03-safehouse-844x390.png](./vertical-slice/03-safehouse-844x390.png) | `PASS_GATE_B` | `greybox` |
| `REQ-CAM-004` | Target tertutup sekutu Slot 2 | Fase 4 | Mode overview masih menumpuk Rail-Hound & Stigmatist (atur ulang slot di Fase 4) | [06-battle-overview-1920x1080.png](./vertical-slice/06-battle-overview-1920x1080.png) | `PASS_GATE_B` | `greybox` |

---

## 5. Cutscene 3D Hidup (`REQ-CUT-001` .. `007`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Teknis | Status Nyata |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| `REQ-CUT-001` | 4 unit berbaris kaku | Fase 4-7 | Blocking khusus hanya ada di Stage 1; Stage 2-8 `placeholder` (tersembunyi) | [cutscenes.ts](../../src/data/cutscenes.ts) | `PASS_GATE_B` | `greybox` |
| `REQ-CUT-002` | `0` lip-sync mulut | Fase 4 | Lip-sync aktif, tetapi tidak terlihat dari kamera jauh (close-up di Fase 4) | [CutsceneDirector.ts](../../src/scene/CutsceneDirector.ts) | `PASS_GATE_B` | `greybox` |
| `REQ-CUT-003` | `0` kedipan & `lookAt` | Fase 4 | Auto-blink & eye `lookAt` aktif, butuh kamera close-up agar terbaca | [AnimeActorUnit.ts](../../src/scene/AnimeActorUnit.ts) | `PASS_GATE_B` | `greybox` |
| `REQ-CUT-004` | Pendengar diam membeku | Fase 4 | Reaksi pendengar terprogram di Stage 1 | [cutscenes.ts](../../src/data/cutscenes.ts) | `PASS_GATE_B` | `greybox` |
| `REQ-CUT-005` | Kamera tunggal statis | Fase 4 | Shot sekarang terlalu jauh; close-up OTS & two-shot diterapkan di Fase 4 | [04-cutscene-1920x1080.png](./vertical-slice/04-cutscene-1920x1080.png) | `PASS_GATE_B` | `greybox` |
| `REQ-CUT-006` | Tanpa letterbox & drift | Fase 4 | Subtitle menimpa karakter di `844x390`; perbaiki layout kotak dialog di Fase 2/4 | [04-cutscene-844x390.png](./vertical-slice/04-cutscene-844x390.png) | `PASS_GATE_B` | `greybox` |
| `REQ-CUT-007` | Potret 2D, `// mood`, `Tap >>` | Fase 2 / 4 | Direvisi per D7: tambah papan nama faksi + close-up 3D + bust 2D di HUD | [DialogueOverlay.tsx](../../src/ui/components/DialogueOverlay.tsx) | `PASS_GATE_B` | `greybox` |

---

## 6. UI Dua Dialek & Aksesibilitas (`REQ-UI-001` .. `008`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Teknis | Status Nyata |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| `REQ-UI-001` | `838` pelanggaran warna Tailwind | Fase 0+ | `node scripts/palette-lint.mjs --scan-src` -> `0` pelanggaran | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` | `final` |
| `REQ-UI-002` | Battle `87/87 < 14px`, mobile `108/108 < 13px` | Fase 2 | Teks minimum lulus, tetapi angka damage 18-22px terlalu kecil (naik ke 36-48px di Fase 2) | [BattleScreen.tsx](../../src/ui/screens/BattleScreen.tsx) | `PASS_GATE_B` | `greybox` |
| `REQ-UI-003` | `20` tombol `< 44px` di mobile | Fase 2 | Target sentuh lulus, tetapi tombol utama Map terpotong di `844x390` (perbaikan di Fase 2) | [02-map-844x390.png](./vertical-slice/02-map-844x390.png) | `PASS_GATE_B` | `greybox` |
| `REQ-UI-004` | Kontras rendah `slate-400` | Fase 0+ | `15/15` pasangan WCAG 2.1 PASS (`5.00:1` - `16.18:1`) | [palette-lint.mjs](../../scripts/palette-lint.mjs) | `PASS_GATE_B` | `final` |
| `REQ-UI-005` | CDN Google Fonts | Fase 0+ | `0` request eksternal, font lokal `public/fonts/*.woff2` | [index.css](../../src/index.css) | `PASS_GATE_B` | `final` |
| `REQ-UI-006` | `80` `chamfer-*`, border `31`/`17`/`5` | Fase 2-3 | Nesting lulus, tetapi gaya masih terasa web dashboard (ornamen & skin game di Fase 2-3) | [07-codex-1920x1080.png](./vertical-slice/07-codex-1920x1080.png) | `PASS_GATE_B` | `greybox` |
| `REQ-UI-007` | Ikon/badge generik | Fase 3 | SVG dasar ada; ikon skill unik (16 buah) & ikon mode buta warna di Fase 3 | [GameIcons.tsx](../../src/ui/icons/GameIcons.tsx) | `PASS_GATE_B` | `greybox` |
| `REQ-UI-008` | Audio & motion homogen | Fase 3 | Audio masih 100% synth oscillator (0 file audio); file `.ogg`/`.mp3` di Fase 3 | [SoundEngine.ts](../../src/audio/SoundEngine.ts) | `PASS_GATE_B` | `placeholder` |

---

## 7. Informasi Pemain (`REQ-INFO-001` .. `006`, Direvisi D1 & D6)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Teknis | Status Nyata |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| `REQ-INFO-001` | `Est 159 (Crit 239 @ 10%)` | Fase 1-2 | Ghost HP ada; perlu tambahan preview pengurangan Stagger & label `Crossphase!` | [BattleScreen.tsx](../../src/ui/screens/BattleScreen.tsx) | `PASS_GATE_B` | `greybox` |
| `REQ-INFO-002` | `+20%` / `-20%` di HUD & Title | Fase 1-2 | Penjelas reaksi hanya tampil 2,1 detik; diganti tutorial T0 + tooltip di Fase 2 | [BattleScreen.tsx](../../src/ui/screens/BattleScreen.tsx) | `PASS_GATE_B` | `greybox` |
| `REQ-INFO-003` | `TIMELINE AV`, `0 -> 81` | Fase 2 | Direvisi D1: kolom giliran vertikal + nilai AV default ON + preview geser | [ActionBar.tsx](../../src/ui/components/ActionBar.tsx) | `PASS_GATE_B` | `greybox` |
| `REQ-INFO-004` | `HP 1050/1050`, `45%`, titik SP | Fase 2 | Direvisi D1: bar HP tebal + angka, papan musuh lengkap (nama/Lv/weakness/Stagger) | [UltimateBar.tsx](../../src/ui/components/UltimateBar.tsx) | `PASS_GATE_B` | `greybox` |
| `REQ-INFO-005` | `4 AP`, `Scale 80%`, `W1: 3` | Fase 0-2 | Nama Map & Stage sudah disamakan di Fase 0; AP temporer dihapus di Fase 1 | [GLOSSARY.md](../GLOSSARY.md) | `PASS_GATE_B` | `greybox` |
| `REQ-INFO-006` | `InspectDrawer` selalu tampilkan angka | Fase 1-2 | Direvisi D1: `Show combat numbers` default ON di Save v3 (mode Ringkas opsional) | [saveStore.ts](../../src/storage/saveStore.ts) | `PASS_GATE_B` | `greybox` |

---

## 8. Kinerja, Engine, & Offline (`REQ-PERF-001` .. `005`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Teknis | Status Nyata |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| `REQ-PERF-001` | `34/34` unit test lulus | Fase 0-7 | Engine murni deterministik + unit test + soak test 50-seed | [combatEngine.test.ts](../../src/engine/__tests__/combatEngine.test.ts) | `PASS_GATE_B` | `final` |
| `REQ-PERF-002` | Belum diukur dengan VRM | Fase 4 | Draw calls masih `509-514` (target `<= 120`); batching `InstancedMesh` & atlas di Fase 4 | [audit-results.json](./vertical-slice/audit-results.json) | `PARTIAL_SLICE` | `greybox` |
| `REQ-PERF-003` | Belum diuji siklus battle | Fase 4 | `geometries delta 0`, `textures delta 0` pada siklus keluar-masuk | [audit-results.json](./vertical-slice/audit-results.json) | `PASS_GATE_B` | `final` |
| `REQ-PERF-004` | Gagal offline (Google Fonts) | Fase 2 / 7 | `externalRequestCount = 0`; layar loading + code-split di Fase 2, uji Capacitor di Fase 7 | [audit-results.json](./vertical-slice/audit-results.json) | `PASS_GATE_B` | `greybox` |
| `REQ-PERF-005` | Build baseline lulus | Fase 0+ | `typecheck`, `test`, `build`, `palette-lint` exit `0` | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` | `final` |

---

## Ringkasan Status Nyata Produk (Pasca Fase 0)

- **Total Requirement:** `59`
- **`final`:** `9` (fondasi engine deterministik, palet/kontras WCAG, font offline, lisensi model, material prefix loader, penamaan singkat, dither kamera, zero GPU leak, pipeline build/lint).
- **`greybox`:** `49` (sistem aktif secara teknis, tetapi masih memerlukan overhaul mekanik/progresi Fase 1, redesign UX/UI Fase 2, art 2D Fase 3, dan overhaul 3D/animasi/C1/draw-calls Fase 4).
- **`placeholder`:** `1` (`REQ-UI-008`: audio masih 100% synth tanpa file audio nyata; plus konten Stage 2-8, 6 hero, Quick Skirmish, dan Local Draft yang disembunyikan lewat `src/config/contentGate.ts`).
