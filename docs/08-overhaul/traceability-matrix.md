# Traceability Matrix v2 (`REQ-*` -> Verifikasi -> Bukti -> Status Nyata)

Matriks ini memetakan **59 requirement** pada [03-requirements.md](./03-requirements.md) setelah penyelarasan penuh ke **Standar Karakter Blocky v2.4** ([06-character-standard-v24.md](./06-character-standard-v24.md)) dan **Master Plan v2** ([07-master-plan-v2.md](./07-master-plan-v2.md)).

**Legenda Status Nyata Produk:**
- `placeholder`: Aset/fitur belum punya implementasi produksi (disembunyikan lewat `src/config/contentGate.ts`).
- `greybox`: Berfungsi di game utama secara teknis, tetapi masih memakai jalur VRM/UI/audio lama dan menunggu migrasi pada M1-M2.
- `proto_verified`: Terbukti lulus penuh di sandbox Kaelen v2.4 (`?proto=blocky`, `10 DC`, `60 FPS avg` mobile, `47/47` test) dan siap dipromosikan ke jalur produksi pada M1-M2.
- `final`: Sudah aktif di build utama dan lulus seluruh gate rilis (**G-Visual**, **G-Playtest**, **G-Perf**, **G-Content**).

---

## 1. Rig 3D Karakter & Pipeline (`REQ-MDL-001` .. `014`)

| REQ ID | Target Milestone | Metode Verifikasi | Jalur Bukti Terbaru | Status Nyata |
| :--- | :---: | :--- | :--- | :---: |
| `REQ-MDL-001` | M2 - M5 | Rig Blocky-Contoured (`src/proto/kaelenBlockyRig.ts`) + `.glb` konstruk (`enemy_rail_hound.glb`) | [kaelenBlockyRig.ts](../../src/proto/kaelenBlockyRig.ts) | `proto_verified` (Kaelen) / `greybox` (lainnya) |
| `REQ-MDL-002` | M2 | Nol `StylizedActorBuilder` & nol VRoid CC0 pada Kaelen v2.4; 3 hero starter lain menunggu M2 | [06-character-standard-v24.md](./06-character-standard-v24.md) | `proto_verified` (Kaelen) / `greybox` (3 starter) |
| `REQ-MDL-003` | M2 - M5 | Kaelen terukur **`10 DC`** (`<= 12 DC`), `enemy_rail_hound.glb` tervalidasi | [protoBlocky.test.ts](../../src/proto/__tests__/protoBlocky.test.ts) | `proto_verified` |
| `REQ-MDL-004` | M2 | Hierarki 32 tulang baku teruji unit test di `buildKaelenBoneHierarchy()` | [kaelenBlockyRig.ts](../../src/proto/kaelenBlockyRig.ts) | `proto_verified` |
| `REQ-MDL-005` | M2 | 8 ekspresi UV 4-layer + gaze + auto-blink + `setIconHighlightMode(true)` terverifikasi | [kaelenFaceAtlas.ts](../../src/proto/kaelenFaceAtlas.ts) | `proto_verified` |
| `REQ-MDL-006` | M2 | Tulang sekunder `hairBangL/R`, `hairBack`, `coatTailL/R/Back` aktif di seluruh 6 clip & 6f Cut-In | [kaelenAnimations.ts](../../src/proto/kaelenAnimations.ts) | `proto_verified` |
| `REQ-MDL-007` | M2 | 5 bucket `SkinnedMesh` + 1 outline + 4 face layers = `10 DC` tanpa bloat VRAM | [kaelenBlockyRig.ts](../../src/proto/kaelenBlockyRig.ts) | `proto_verified` |
| `REQ-MDL-008` | M2 | `_smooth_normal` terlas otomatis pada `kaelen_silhouette_outline` (`0` retak sudut) | [kaelenBlockyRig.ts](../../src/proto/kaelenBlockyRig.ts) | `proto_verified` |
| `REQ-MDL-009` | M2 | `setOutlineScale()` beralih bersih `0.0032` (gameplay) <-> `0.0018` (`portrait_hud`) | [kaelenBlockyRig.ts](../../src/proto/kaelenBlockyRig.ts) | `proto_verified` |
| `REQ-MDL-010` | M0 / M2-M5 | Lisensi aset tercatat di `LICENSES.md` (akan diperluas saat aset M2 masuk produksi) | [LICENSES.md](../../public/assets/models/LICENSES.md) | `final` |
| `REQ-MDL-011` | M2 | Rim faksi pada `cloth`/`metal`/`hair` + rim hangat `#FFE4CC` khusus `skin` | [kaelenBlockyRig.ts](../../src/proto/kaelenBlockyRig.ts) | `proto_verified` |
| `REQ-MDL-012` | M2 | Jari menggenggam (`handL`/`handR`) dalam bucket `metal` (`0` DC ekstra) + tuas/slide/sayap senjata | [kaelenBlockyRig.ts](../../src/proto/kaelenBlockyRig.ts) | `proto_verified` |
| `REQ-MDL-013` | M2 | Sprite sheet Cut-In `3840x1440` (`< 4096px` GPU-safe), PNG studio RGBA & `.glb` ringan | [public/assets/proto/](../../public/assets/proto/) | `proto_verified` |
| `REQ-MDL-014` | M2 - M5 | `vitest` (`47/47` lulus) + audit browser headless desktop/mobile + 4 lembar bukti & 2 MP4 | [protoBlocky.test.ts](../../src/proto/__tests__/protoBlocky.test.ts) | `proto_verified` (Kaelen) / `greybox` (lainnya) |

---

## 2. Identitas Karakter (`REQ-CHR-001` .. `006`)

| REQ ID | Target Milestone | Metode Verifikasi | Jalur Bukti Terbaru | Status Nyata |
| :--- | :---: | :--- | :--- | :---: |
| `REQ-CHR-001` | M2 / M4-M5 | Ikon `64x64` Kaelen & Rail-Hound terbaca tajam; 3 starter lain menunggu M2 | [kaelen_portrait.png](../../public/assets/proto/kaelen_portrait.png) | `proto_verified` (Kaelen) / `greybox` (lainnya) |
| `REQ-CHR-002` | M2 / M4-M5 | Kulit wajah studio terukur peach hangat `RGB(221, 204, 189)` bebas abu-abu | [blockyProtoRunner.ts](../../src/proto/blockyProtoRunner.ts) | `proto_verified` |
| `REQ-CHR-003` | M0 / M2 | `node scripts/palette-lint.mjs --scan-src` -> `45/45` pasangan CIEDE2000 `>= 15.0` (min `16.63`) | [palette-lint.mjs](../../scripts/palette-lint.mjs) | `final` |
| `REQ-CHR-004` | M2 / M4-M5 | Motif `LCP-02` untuk Kaelen, Sera, Lyra, Dante dikunci di lembar karakter & dipindah ke rig M2 | [00-starter-lineup-and-tests.md](./02-character-sheets/00-starter-lineup-and-tests.md) | `greybox` |
| `REQ-CHR-005` | M0 / M2 | `shortName` eksplisit & glosarium tunggal terkunci | [GLOSSARY.md](../GLOSSARY.md) | `final` |
| `REQ-CHR-006` | M2 / M4-M5 | Paket 5 aset studio 3D Kaelen + `hound_portrait.png` (`0%` oklusi senjata) + `cutinAnchors` terverifikasi | [protoCutInAnchors.ts](../../src/proto/protoCutInAnchors.ts) | `proto_verified` |

---

## 3. Rendering, Dunia 3D, & VFX (`REQ-REND-001` .. `007`)

| REQ ID | Target Milestone | Metode Verifikasi | Jalur Bukti Terbaru | Status Nyata |
| :--- | :---: | :--- | :--- | :---: |
| `REQ-REND-001` | M2 | `SHARED_SCENE_LIGHT` + preset warm hero & icon soft teruji di studio & arena | [AnimeToonMaterial.ts](../../src/scene/AnimeToonMaterial.ts) | `proto_verified` |
| `REQ-REND-002` | M2 | `faceNormalBias` + *Hair Angel Ring* + 4-layer unlit face aktif di Kaelen v2.4 | [kaelenBlockyRig.ts](../../src/proto/kaelenBlockyRig.ts) | `proto_verified` |
| `REQ-REND-003` | M2 | Outline `SkinnedMesh` clip-space bebas retak + skala tipis untuk ikon | [AnimeToonMaterial.ts](../../src/scene/AnimeToonMaterial.ts) | `proto_verified` |
| `REQ-REND-004` | M2 | Uji boot-sole grounding tiap `0.05s` lulus 100% pada 6 clip di `protoBlocky.test.ts` | [protoBlocky.test.ts](../../src/proto/__tests__/protoBlocky.test.ts) | `proto_verified` |
| `REQ-REND-005` | M2 | Selective bloom aktif di `Standard`, nonaktif di `Mobile` & `Reduced FX` | [blockyProtoRunner.ts](../../src/proto/blockyProtoRunner.ts) | `proto_verified` |
| `REQ-REND-006` | M2 - M5 | `axiomYardLookdev.ts` + `ballisticDomain.ts` terverifikasi di sandbox; integrasi penuh `C0`/`C0b`/`C1` di M2 | [axiomYardLookdev.ts](../../src/proto/axiomYardLookdev.ts) | `proto_verified` (sandbox) / `greybox` (utama) |
| `REQ-REND-007` | M2 | `0` wireframe; 3D muzzle flash + sparks + hit-stop `0.08s` + 2-frame impact frame + Shatter | [zeroPointRailgunVfx.ts](../../src/proto/zeroPointRailgunVfx.ts) | `proto_verified` |

---

## 4. Kamera Pertempuran & Cinema (`REQ-CAM-001` .. `004`)

| REQ ID | Target Milestone | Metode Verifikasi | Jalur Bukti Terbaru | Status Nyata |
| :--- | :---: | :--- | :--- | :---: |
| `REQ-CAM-001` | M2 | Skill 1 kamera gameplay kontinu + shake terverifikasi di sandbox; migrasi ke `CameraRig.ts` di M2 | [blockyProtoRunner.ts](../../src/proto/blockyProtoRunner.ts) | `proto_verified` (sandbox) / `greybox` (utama) |
| `REQ-CAM-002` | M2 | Bayer 4x4 `uCameraDither` aktif di toon & outline shader | [ArenaScene.ts](../../src/scene/ArenaScene.ts) | `final` |
| `REQ-CAM-003` | M2 | Close-up charging Ultimate (`1.15-2.05s`) memperlihatkan mata & inti senjata bersamaan di desktop + mobile | [blockyProtoRunner.ts](../../src/proto/blockyProtoRunner.ts) | `proto_verified` (Ult) / `greybox` (Safehouse) |
| `REQ-CAM-004` | M2 | Stagger & knockback Rail-Hound `+1.24m` terbaca utuh; penataan ulang slot Overview 4v4 di M2 | [blockyProtoRunner.ts](../../src/proto/blockyProtoRunner.ts) | `proto_verified` (duel) / `greybox` (4v4) |

---

## 5. Cutscene 3D Hidup (`REQ-CUT-001` .. `007`)

| REQ ID | Target Milestone | Metode Verifikasi | Jalur Bukti Terbaru | Status Nyata |
| :--- | :---: | :--- | :--- | :---: |
| `REQ-CUT-001` | M2 - M5 | Blocking busur Stage 1 akan disesuaikan ke rig Blocky v2.4 pada M2 | [cutscenes.ts](../../src/data/cutscenes.ts) | `greybox` |
| `REQ-CUT-002` | M2 | Atlas 8 ekspresi siap dipakai oleh `CutsceneDirector.ts` di M2 | [kaelenFaceAtlas.ts](../../src/proto/kaelenFaceAtlas.ts) | `greybox` |
| `REQ-CUT-003` | M2 | Auto-blink & `setGaze` aktif di rig v2.4; penyambungan cutscene close-up di M2 | [kaelenFaceAtlas.ts](../../src/proto/kaelenFaceAtlas.ts) | `greybox` |
| `REQ-CUT-004` | M2 | Reaksi pendengar terprogram Stage 1 diperbarui bersama shot close-up M2 | [cutscenes.ts](../../src/data/cutscenes.ts) | `greybox` |
| `REQ-CUT-005` | M2 | Shot close-up OTS & two-shot menggantikan kamera jauh lama di M2 | [CutsceneDirector.ts](../../src/scene/CutsceneDirector.ts) | `greybox` |
| `REQ-CUT-006` | M2 | Kotak dialog `<= 22%` bebas tumpang tindih wajah di `844x390` dikerjakan di M1-M2 | [DialogueOverlay.tsx](../../src/ui/components/DialogueOverlay.tsx) | `greybox` |
| `REQ-CUT-007` | M1 / M2 | Papan nama faksi + tombol Auto/Log/Skip + pemisahan Tutorial `T0` dikerjakan di M1 | [DialogueOverlay.tsx](../../src/ui/components/DialogueOverlay.tsx) | `greybox` |

---

## 6. UI Dua Dialek, Cut-In 4-Layer & Aksesibilitas (`REQ-UI-001` .. `008`)

| REQ ID | Target Milestone | Metode Verifikasi | Jalur Bukti Terbaru | Status Nyata |
| :--- | :---: | :--- | :--- | :---: |
| `REQ-UI-001` | M0 / M1 | `node scripts/palette-lint.mjs --scan-src` -> `0` pelanggaran Tailwind | [palette-lint.mjs](../../scripts/palette-lint.mjs) | `final` |
| `REQ-UI-002` | M1 / M2 | Angka damage `44-68px` & judul Cut-In `66px` terverifikasi di sandbox; adopsi ke `BattleScreen.tsx` di M1 | [ProtoBlockyApp.tsx](../../src/proto/ProtoBlockyApp.tsx) | `proto_verified` (sandbox) / `greybox` (utama) |
| `REQ-UI-003` | M1 | Target sentuh `>= 44x44px` & perbaikan Map `844x390` dijadwalkan di M1 | [StageSelectScreen.tsx](../../src/ui/screens/StageSelectScreen.tsx) | `greybox` |
| `REQ-UI-004` | M0 / M1 | `15/15` pasangan kontras WCAG 2.1 PASS (`5.00:1` - `16.18:1`) | [palette-lint.mjs](../../scripts/palette-lint.mjs) | `final` |
| `REQ-UI-005` | M0 | `0` request eksternal; font `.woff2` lokal aktif di `public/fonts/` | [index.css](../../src/index.css) | `final` |
| `REQ-UI-006` | M1 / M2 | Skin panel/tombol game seragam (non-dashboard) untuk semua layar di M1-M2 | [DESIGN.md](../../DESIGN.md) | `greybox` |
| `REQ-UI-007` | M1 / M2 | 4-layer Cut-In breakout (`0` sambungan, reticle `196px`, zoom `2.95x`, `0` tombol DOM saat Ult) teruji di sandbox | [ProtoBlockyApp.tsx](../../src/proto/ProtoBlockyApp.tsx) | `proto_verified` (Cut-In) / `greybox` (ikon 16 skill) |
| `REQ-UI-008` | M1 / M2 | 8 cue WAV lokal + `Kurangi Kilatan` + `Reduced FX` lulus di sandbox; BGM + SFX penuh game utama di M2 | [protoAudio.ts](../../src/proto/protoAudio.ts) | `proto_verified` (SFX Kaelen) / `placeholder` (BGM utama) |

---

## 7. Informasi Pemain (`REQ-INFO-001` .. `006`, Default ON - D1 & D6)

| REQ ID | Target Milestone | Metode Verifikasi | Jalur Bukti Terbaru | Status Nyata |
| :--- | :---: | :--- | :--- | :---: |
| `REQ-INFO-001` | M1 | Ghost HP + preview Stagger + indikator `Crossphase!` di `BattleScreen.tsx` | [BattleScreen.tsx](../../src/ui/screens/BattleScreen.tsx) | `greybox` |
| `REQ-INFO-002` | M1 | Tutorial interaktif `T0` + tooltip + Archive dikerjakan di M1 | [07-master-plan-v2.md](./07-master-plan-v2.md) | `greybox` |
| `REQ-INFO-003` | M1 / M2 | Strip Turn Order miring (`skewX(-12deg)`, aktif besar, musuh merah `0%` oklusi senjata) terverifikasi di sandbox | [ProtoBlockyApp.tsx](../../src/proto/ProtoBlockyApp.tsx) | `proto_verified` (sandbox) / `greybox` (utama) |
| `REQ-INFO-004` | M1 / M2 | Kartu Party pop-out setengah badan + bar HP + tombol Ultimate bulat menyala terverifikasi di sandbox | [ProtoBlockyApp.tsx](../../src/proto/ProtoBlockyApp.tsx) | `proto_verified` (sandbox) / `greybox` (utama) |
| `REQ-INFO-005` | M0 / M1 | Penamaan glosarium selesai di Fase 0; hapus AP sementara & ganti progresi permanen di M1 | [GLOSSARY.md](../GLOSSARY.md) | `greybox` |
| `REQ-INFO-006` | M1 | `Show combat numbers` default ON + mode Ringkas + i18n `EN/ID` + Save v3 di M1 | [saveStore.ts](../../src/storage/saveStore.ts) | `greybox` |

---

## 8. Kinerja, Engine, & Offline (`REQ-PERF-001` .. `005`)

| REQ ID | Target Milestone | Metode Verifikasi | Jalur Bukti Terbaru | Status Nyata |
| :--- | :---: | :--- | :--- | :---: |
| `REQ-PERF-001` | M0 - M5 | `47/47` unit test + soak test 50-seed AI vs AI lulus (`src/engine/` tetap murni) | [combatEngine.test.ts](../../src/engine/__tests__/combatEngine.test.ts) | `final` |
| `REQ-PERF-002` | M2 / M4-M5 | Sandbox mobile `844x390`: `60 FPS avg`, `50-53 DC`; arena utama 4v4 masih `509-514 DC` (migrasi di M2) | [blockyProtoRunner.ts](../../src/proto/blockyProtoRunner.ts) | `proto_verified` (sandbox) / `greybox` (utama) |
| `REQ-PERF-003` | M2 | `geometries delta 0`, `textures delta 0` pada siklus battle keluar-masuk | [audit-results.json](./vertical-slice/audit-results.json) | `final` |
| `REQ-PERF-004` | M1 / M5 | `0` request eksternal; layar loading + code-split di M1, verifikasi Capacitor penuh di M5 | [vite.config.ts](../../vite.config.ts) | `greybox` |
| `REQ-PERF-005` | M0 - M5 | `typecheck`, `test` (`47/47`), `palette-lint` (`0` pelanggaran), `build` exit `0` | [package.json](../../package.json) | `final` |
