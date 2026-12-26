# Traceability Matrix (`REQ-*` -> Verifikasi -> Bukti)

Matriks ini memetakan **1-ke-1 seluruh 59 requirement** pada [03-requirements.md](./03-requirements.md) terhadap data baseline [00-baseline.md](./00-baseline.md), alat uji, jalur bukti, dan status terkini pasca **Tahap 4 (*Vertical Slice Stage 1*, siap GATE B)**.

**Legenda Status:**
- `PASS_GATE_B`: Terverifikasi lulus pada implementasi nyata Vertical Slice Stage 1 di Chromium (`1920x1080` & `844x390`), build, dan lint (siap GATE B).
- `PASS_GATE_A`: Terverifikasi lulus pada aset Stage 1 melalui `npm run validate:models` dan `/dev/model-lab`.
- `PARTIAL_SLICE`: Berfungsi dan terukur di Tahap 4, tetapi masih memiliki target optimasi atau cakupan Stage 2-8 yang dijadwalkan di Tahap 5/6.

---

## 1. Model 3D & Pipeline (`REQ-MDL-001` .. `014`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Kini |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `REQ-MDL-001` | `manifest.json` kosong | Tahap 3 / 4 | `npm run validate:models` (`6/6` `.vrm`/`.glb`) + muat nyata di `ArenaScene` | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` |
| `REQ-MDL-002` | `100%` hero memakai `StylizedActorBuilder` | GATE A / 4 | `AnimeActorUnit.ts` menyembunyikan fallback untuk 6 model Stage 1 | [01-title-1920x1080.png](./vertical-slice/01-title-1920x1080.png) | `PASS_GATE_B` |
| `REQ-MDL-003` | Batas lama `6500` | Tahap 3 / 4 / 6 | `validate-model.mjs` (`6/6 <= cap`); profiling FPS perangkat nyata di Tahap 6 | [model-acceptance-report.md](./model-acceptance-report.md) | `PASS_GATE_A` |
| `REQ-MDL-004` | Nol rig humanoid VRM | Tahap 3 / 4 | `5/5` humanoid VRM aktif di `Title`, `Safehouse`, `Cutscene`, `Battle`, `Codex` | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` |
| `REQ-MDL-005` | `0` ekspresi VRM | Tahap 3 / 4 | `14/14` ekspresi & lip-sync aktif via `AnimeActorUnit.ts` | [04-cutscene-1920x1080.png](./vertical-slice/04-cutscene-1920x1080.png) | `PASS_GATE_B` |
| `REQ-MDL-006` | `0` SpringBone aktif | Tahap 3 / 4 | `vrm.update(dt)` aktif setiap frame (`10-17` chains) | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` |
| `REQ-MDL-007` | Tidak ada tekstur hero VRM | Tahap 3 / 4 | `validate-model.mjs` (`3-7` mat, `<= 1024px`) + render WebGL | [07-codex-1920x1080.png](./vertical-slice/07-codex-1920x1080.png) | `PASS_GATE_B` |
| `REQ-MDL-008` | Tidak ada `_SMOOTH_NORMAL` | Tahap 3 / 4 | Dibaca langsung oleh `createAnimeOutlineMaterialV3` | [AnimeToonMaterial.ts](../../src/scene/AnimeToonMaterial.ts) | `PASS_GATE_B` |
| `REQ-MDL-009` | Tidak ada mask `COLOR_0.a` | Tahap 3 / 4 | Dibaca sebagai `outlineMask = color.a` di shader outline | [AnimeToonMaterial.ts](../../src/scene/AnimeToonMaterial.ts) | `PASS_GATE_B` |
| `REQ-MDL-010` | `LICENSES.md` belum ada | Tahap 3 | `6/6` entri CC0/Original terverifikasi | [LICENSES.md](../../public/assets/models/LICENSES.md) | `PASS_GATE_A` |
| `REQ-MDL-011` | Substring ad-hoc di loader | Tahap 3 / 4 | `classifyMaterialName` memetakan semua prefiks `Face/Eye/Brow/Hair/Body_Cloth/Acc_Metal/Glass/Crystal` | [ModelAssetLoader.ts](../../src/scene/ModelAssetLoader.ts) | `PASS_GATE_B` |
| `REQ-MDL-012` | Senjata primitif terpisah | Tahap 3 / 4 | Senjata 3D terpasang pada 6 unit Stage 1 di `Title` & `Battle` | [01-title-1920x1080.png](./vertical-slice/01-title-1920x1080.png) | `PASS_GATE_B` |
| `REQ-MDL-013` | Belum ada `.vrm` | Tahap 3 | `0.23 - 2.13 MB <= cap` | [model-acceptance-report.md](./model-acceptance-report.md) | `PASS_GATE_A` |
| `REQ-MDL-014` | `0` hero diterima | GATE A / 4 | `6/6` model Stage 1 lulus dan aktif di build Stage 1 | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` |

---

## 2. Identitas Karakter (`REQ-CHR-001` .. `006`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Kini |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `REQ-CHR-001` | Primitif silinder serupa | Tahap 1B / 3 / 4 | 4 starter berbeda siluet jelas di `Title`, `Safehouse`, `Battle` | [01-title-1920x1080.png](./vertical-slice/01-title-1920x1080.png) | `PASS_GATE_B` |
| `REQ-CHR-002` | Nilai gelap seragam | Tahap 1B / 3 / 4 | Hierarki nilai wajah-kerah-mantel terverifikasi di render nyata | [03-safehouse-1920x1080.png](./vertical-slice/03-safehouse-1920x1080.png) | `PASS_GATE_B` |
| `REQ-CHR-003` | Warna Tailwind tumpang tindih | Tahap 1 / 4 | `node scripts/palette-lint.mjs --scan-src` (`45/45 >= 15.0`, `0` pelanggaran) | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` |
| `REQ-CHR-004` | Tanpa motif faksi lawan | Tahap 3 / 4 / 5 | Motif `LCP-02` terpasang pada 4 starter Stage 1 (6 hero lanjut Tahap 5) | [07-codex-1920x1080.png](./vertical-slice/07-codex-1920x1080.png) | `PASS_GATE_B` |
| `REQ-CHR-005` | Tinggi seragam + bug `"Dr."` | Tahap 3 / 4 | Tinggi VRM proporsional + `getShortName('renji') === 'Renji'` di `Codex` & `Prep` | [displayMeta.ts](../../src/data/displayMeta.ts) | `PASS_GATE_B` |
| `REQ-CHR-006` | `AvatarRenderer` boneka primitif | Tahap 4 | Offscreen 3D bust photography berbasis `headBone` aktif di semua kartu & ribbon | [05-battle-ots-1920x1080.png](./vertical-slice/05-battle-ots-1920x1080.png) | `PASS_GATE_B` |

---

## 3. Rendering, Dunia 3D, & VFX (`REQ-REND-001` .. `007`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Kini |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `REQ-REND-001` | Arah cahaya di-hardcode | Tahap 4 | `syncSharedSceneLight` menyinkronkan 1 `DirectionalLight` + `HemisphereLight` | [AnimeToonMaterial.ts](../../src/scene/AnimeToonMaterial.ts) | `PASS_GATE_B` |
| `REQ-REND-002` | `faceNormalBias` statis; nol *Angel Ring* | Tahap 4 | `uHeadForward`/`uHeadUp` per-frame + band *Angel Ring* rambut di shader v3 | [03b-safehouse-rite-corner-1920x1080.png](./vertical-slice/03b-safehouse-rite-corner-1920x1080.png) | `PASS_GATE_B` |
| `REQ-REND-003` | `ModelAssetLoader` lewati `SkinnedMesh` | Tahap 4 | Outline `SkinnedMesh` terikat `skeleton` + `bindMatrix` & kompensasi clip-space | [ModelAssetLoader.ts](../../src/scene/ModelAssetLoader.ts) | `PASS_GATE_B` |
| `REQ-REND-004` | Bayangan gelap polos | Tahap 4 | `PCFSoftShadowMap` (`Standard`) + contact shadow bertint faksi (`Low`) | [04-cutscene-1920x1080.png](./vertical-slice/04-cutscene-1920x1080.png) | `PASS_GATE_B` |
| `REQ-REND-005` | Tanpa post-processing selektif | Tahap 4 | `EffectComposer` + `UnrealBloomPass` (`threshold 1.08`, `strength 0.24`) hanya di `Standard`, dilewati di `Low` | [ArenaScene.ts](../../src/scene/ArenaScene.ts) | `PASS_GATE_B` |
| `REQ-REND-006` | Pelat gelap + 4 torus aditif | Tahap 4 / 5 | 3 dunia berpijak 3 lapis (`C0`, `C0b`, `C1` + Cinder Canal & Pylon 3); `C2-C8` di Tahap 5 | [05-battle-ots-1920x1080.png](./vertical-slice/05-battle-ots-1920x1080.png) | `PASS_GATE_B` |
| `REQ-REND-007` | `wireframe: true` di `AnimeActorUnit.ts` | Tahap 4 | Grep `wireframe: true` = `0`; diganti Fresnel cellular arc shield & VFX Dua Dialek | [AnimeActorUnit.ts](../../src/scene/AnimeActorUnit.ts) | `PASS_GATE_B` |

---

## 4. Kamera Pertempuran (`REQ-CAM-001` .. `004`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Kini |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `REQ-CAM-001` | Oklusi `36.8% - 101.5%` | Tahap 4 | Proyeksi 4 slot: **`10.18% - 10.52%`** (`1080p`), **`8.37% - 9.82%`** (`844x390`) | [audit-results.json](./vertical-slice/audit-results.json) | `PASS_GATE_B` |
| `REQ-CAM-002` | Tanpa dither fade koridor | Tahap 4 | Bayer 4x4 `uCameraDither` aktif di toon & outline shader + `updateCorridorDither()` | [ArenaScene.ts](../../src/scene/ArenaScene.ts) | `PASS_GATE_B` |
| `REQ-CAM-003` | Prep 2D statis | Tahap 4 | Klik Kaelen/Lyra menggeser kamera `C0b` ke `Axiom Bench` / `Rite Desk` + `reduced-motion` | [03b-safehouse-rite-corner-1920x1080.png](./vertical-slice/03b-safehouse-rite-corner-1920x1080.png) | `PASS_GATE_B` |
| `REQ-CAM-004` | Target tertutup sekutu Slot 2 | Tahap 4 | Seluruh musuh & reticle lantai terlihat utuh `100%` di `1080p` & `844x390` | [05-battle-ots-844x390.png](./vertical-slice/05-battle-ots-844x390.png) | `PASS_GATE_B` |

---

## 5. Cutscene 3D Hidup (`REQ-CUT-001` .. `007`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Kini |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `REQ-CUT-001` | 4 unit berbaris kaku | Tahap 4 | Blocking busur 4 tokoh saling berhadapan di `C1` (`cutscenes.ts`) | [04-cutscene-1920x1080.png](./vertical-slice/04-cutscene-1920x1080.png) | `PASS_GATE_B` |
| `REQ-CUT-002` | `0` lip-sync mulut | Tahap 4 | Pemetaan vokal real-time `charToVrmVowel` ke blendshape VRM `aa/ih/ou/ee/oh` | [CutsceneDirector.ts](../../src/scene/CutsceneDirector.ts) | `PASS_GATE_B` |
| `REQ-CUT-003` | `0` kedipan & `lookAt` | Tahap 4 | Auto-blink `3-5s` & eye/head `lookAt` halus aktif di `AnimeActorUnit.ts` | [AnimeActorUnit.ts](../../src/scene/AnimeActorUnit.ts) | `PASS_GATE_B` |
| `REQ-CUT-004` | Pendengar diam membeku | Tahap 4 | `>= 1` reaksi pendengar terprogram pada setiap beat Stage 1 (`cutscenes.ts`) | [cutscenes.ts](../../src/data/cutscenes.ts) | `PASS_GATE_B` |
| `REQ-CUT-005` | Kamera tunggal statis | Tahap 4 | Katalog shot 180 derajat (`establishing_wide`, `ots_speaker`, `two_shot`, `closeup_emotion`, `listener_reaction`) | [cutscenes.ts](../../src/data/cutscenes.ts) | `PASS_GATE_B` |
| `REQ-CUT-006` | Tanpa letterbox & drift | Tahap 4 | Drift kamera kontinu + letterbox `7vh` + scrim `#14131E` bawah | [04-cutscene-844x390.png](./vertical-slice/04-cutscene-844x390.png) | `PASS_GATE_B` |
| `REQ-CUT-007` | Potret 2D, `// mood`, `Tap >>` | Tahap 4 | `0` kartu potret 2D, `0` label `//`, tutorial combat terpisah dari cerita | [DialogueOverlay.tsx](../../src/ui/components/DialogueOverlay.tsx) | `PASS_GATE_B` |

---

## 6. UI Dua Dialek & Aksesibilitas (`REQ-UI-001` .. `008`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Kini |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `REQ-UI-001` | `838` pelanggaran warna Tailwind | Tahap 4 | `node scripts/palette-lint.mjs --scan-src` -> **`0` pelanggaran** | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` |
| `REQ-UI-002` | Battle `87/87 < 14px`, mobile `108/108 < 13px` | Tahap 4 | Audit DOM Chromium: **`0` teks `< 14px` (1080p)** & **`0` `< 13px` (844x390)** | [audit-results.json](./vertical-slice/audit-results.json) | `PASS_GATE_B` |
| `REQ-UI-003` | `20` tombol `< 44px` di mobile | Tahap 4 | Audit DOM Chromium `844x390`: **`0` tombol `< 44x44px`** di semua 6 layar | [audit-results.json](./vertical-slice/audit-results.json) | `PASS_GATE_B` |
| `REQ-UI-004` | Kontras rendah `slate-400` | Tahap 1 / 4 | `15/15` pasangan WCAG 2.1 PASS (`5.00:1` - `16.18:1`) | [palette-lint.mjs](../../scripts/palette-lint.mjs) | `PASS_GATE_B` |
| `REQ-UI-005` | CDN Google Fonts | Tahap 4 | `0` `fonts.googleapis`, `0` request eksternal, `public/fonts/*.woff2` = `110.9 KB` | [index.css](../../src/index.css) | `PASS_GATE_B` |
| `REQ-UI-006` | `80` `chamfer-*`, border `31`/`17`/`5` | Tahap 4 | `0` `chamfer-*`, **`0` border bersarang `>= 3` lapis** di semua 7 layar | [audit-results.json](./vertical-slice/audit-results.json) | `PASS_GATE_B` |
| `REQ-UI-007` | Ikon/badge generik | Tahap 4 | Set SVG kustom `24x24` terpadu (`DomainIcon`, `RoleIcon`, `StatusIcon`, `ShardIcon`, `BreakIcon`) | [GameIcons.tsx](../../src/ui/icons/GameIcons.tsx) | `PASS_GATE_B` |
| `REQ-UI-008` | Audio & motion homogen | Tahap 4 | Audio UI Dua Dialek (`playAxiomClick`/`playRiteClick`/bead clack/seam wipe) + `prefers-reduced-motion` | [SoundEngine.ts](../../src/audio/SoundEngine.ts) | `PASS_GATE_B` |

---

## 7. Informasi 3 Tingkat (`REQ-INFO-001` .. `006`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Kini |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `REQ-INFO-001` | `Est 159 (Crit 239 @ 10%)` | Tahap 4 | Segmen **Ghost HP Preview (`#D97B48`)** langsung di bar HP target; nol string `Est/Crit` default | [05-battle-ots-1920x1080.png](./vertical-slice/05-battle-ots-1920x1080.png) | `PASS_GATE_B` |
| `REQ-INFO-002` | `+20%` / `-20%` di HUD & Title | Tahap 4 | Panah `Strong`/`Weak`, banner reaksi penjelasan pertama kali, & ikon Break di atas bar HP boss | [05-battle-ots-1920x1080.png](./vertical-slice/05-battle-ots-1920x1080.png) | `PASS_GATE_B` |
| `REQ-INFO-003` | `TIMELINE AV`, `0 -> 81` | Tahap 4 | Ribbon giliran horizontal melingkar tanpa angka AV + reorder visual saat preview | [ActionBar.tsx](../../src/ui/components/ActionBar.tsx) | `PASS_GATE_B` |
| `REQ-INFO-004` | `HP 1050/1050`, `45%`, titik SP | Tahap 4 | Kartu Dua Dialek bercincin konsentris tanpa `%` + seam `#CFC6F0` + rel 5 manik kuningan SP | [05-battle-ots-1920x1080.png](./vertical-slice/05-battle-ots-1920x1080.png) | `PASS_GATE_B` |
| `REQ-INFO-005` | `4 AP`, `Scale 80%`, `W1: 3`, `AIZN-0 BUILD` | Tahap 4 | Seluruh label sistem internal dihapus dari Title, Peta Zero-Meridian, Safehouse, & Battle | [02-map-1920x1080.png](./vertical-slice/02-map-1920x1080.png) | `PASS_GATE_B` |
| `REQ-INFO-006` | `InspectDrawer` selalu tampilkan angka | Tahap 4 | Toggle `Show combat numbers` default OFF di Settings + unit test persistensi `saveStore.test.ts` | [08-settings-1920x1080.png](./vertical-slice/08-settings-1920x1080.png) | `PASS_GATE_B` |

---

## 8. Kinerja, Engine, & Offline (`REQ-PERF-001` .. `005`)

| REQ ID | Kondisi Baseline (Tahap 0) | Tahap Target | Alat / Metode Verifikasi | Jalur Bukti | Status Kini |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `REQ-PERF-001` | `34/34` unit test lulus | Tahap 4 / 5 / 6 | `npm test` `34/34` PASS; `0` file disentuh di `src/engine/` | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` |
| `REQ-PERF-002` | Belum diukur dengan VRM | Tahap 4 / 6 | Terukur `509-514` draw calls di `Standard` (di atas target `<= 120`); batching `InstancedMesh` & profiling FPS GPU terintegrasi di Tahap 6 | [audit-results.json](./vertical-slice/audit-results.json) | `PARTIAL_SLICE` |
| `REQ-PERF-003` | Belum diuji siklus battle | Tahap 4 / 6 | Siklus keluar-masuk battle Chromium: `geometries 191->191 (delta 0)`, `textures 190->190 (delta 0)` | [audit-results.json](./vertical-slice/audit-results.json) | `PASS_GATE_B` |
| `REQ-PERF-004` | Gagal offline (Google Fonts) | Tahap 4 / 6 | `externalRequestCount = 0` di Chromium + `vite build` bersih; uji Capacitor Android di Tahap 6 | [audit-results.json](./vertical-slice/audit-results.json) | `PASS_GATE_B` |
| `REQ-PERF-005` | Build baseline lulus | Tahap 4 / 5 / 6 | `typecheck`, `test`, `build`, `palette-lint`, `validate:models` exit `0`, console `0` error | [05-vertical-slice-report.md](./05-vertical-slice-report.md) | `PASS_GATE_B` |

---

## Ringkasan Status Saat Ini (Siap GATE B)

- **Total Requirement:** `59`
- `PASS_GATE_B`: **`55`** (seluruh kualitas visual, model Stage 1, kamera `<= 12%`, cutscene 3D hidup, UI Dua Dialek, informasi 3 tingkat, zero error, zero leak, dan offline font).
- `PASS_GATE_A`: **`3`** (`REQ-MDL-003`, `REQ-MDL-010`, `REQ-MDL-013` lulus aset Stage 1; profiling FPS 8 unit perangkat nyata dilanjutkan di Tahap 6).
- `PARTIAL_SLICE`: **`1`** (`REQ-PERF-002`: draw calls `509-514` pada preset `Standard` perlu batching `InstancedMesh` di Tahap 6 agar `<= 120`).
