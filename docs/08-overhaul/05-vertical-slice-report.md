# Tahap 4: Laporan Vertical Slice Stage 1 & GATE B (`Aizn Zero: Crossphase`)

Dokumen ini mencatat seluruh hasil implementasi dan verifikasi langsung **Tahap 4 (*Vertical Slice Stage 1*)** sebagai bahan peninjauan **GATE B** sebelum masuk ke Tahap 5 (6 hero *unlockable* & Stage 2-8).

---

## 1. Perbandingan Terukur: Baseline (Tahap 0) vs Vertical Slice (Tahap 4)

Seluruh angka di bawah diukur langsung pada Chromium (`1920x1080` dan `844x390`), skrip lint palet, dan runner Vitest tanpa modifikasi apa pun pada `src/engine/`.

| Metrik Audit | Baseline (Tahap 0) | Vertical Slice (Tahap 4) | Status |
| :--- | :---: | :---: | :---: |
| **Teks `< 14px` di Desktop (`1920x1080`)** | `84.6% - 100%` (`87/87` di Battle) | **`0`** di semua 7 layar (`Title`, `Settings`, `Codex`, `StageSelect`, `Safehouse`, `Cutscene`, `BattleOTS`) | **PASS** |
| **Teks `< 13px` di Mobile (`844x390`)** | `84.6% - 100%` (`108/108` di Battle) | **`0`** di semua 6 layar mobile | **PASS** |
| **Tombol `< 44x44px` di Mobile (`844x390`)** | `20` tombol di Battle | **`0`** di semua 6 layar mobile | **PASS** |
| **Kotak Border Bersarang `>= 3` Lapis** | `31` (Codex), `17` (Prep), `5` (Battle) | **`0`** di semua 7 layar | **PASS** |
| **Oklusi Kamera OTS (`1920x1080`, target `<= 12%`)** | `36.8% - 101.5%` (4/4 slot FAIL) | **`10.18% - 10.52%`** (`slot0: 10.41%`, `slot1: 10.52%`, `slot2: 10.39%`, `slot3: 10.18%`) | **PASS** |
| **Oklusi Kamera OTS (`844x390`, target `<= 12%`)** | `32.5% - 92.3%` (4/4 slot FAIL) | **`8.37% - 9.82%`** (`slot0: 9.61%`, `slot1: 9.82%`, `slot2: 8.54%`, `slot3: 8.37%`) | **PASS** |
| **Pelanggaran Warna Default Tailwind (`palette-lint --scan-src`)** | `838` pelanggaran di 23 file | **`0`** di seluruh `src/` | **PASS** |
| **Wireframe Shield / `chamfer-*` / `transition-all` / CDN Font** | Ada di kode & `index.html` | **`0`** di seluruh `src/` dan `index.html` | **PASS** |
| **Permintaan Jaringan Eksternal (`Network.requestWillBeSent`)** | Google Fonts CDN | **`0`** (font lokal `public/fonts/*.woff2`, total `110.9 KB`) | **PASS** |
| **Error Console / Exception Browser** | - | **`0`** | **PASS** |
| **Siklus Masuk-Keluar Battle (Kebocoran GPU)** | Belum diuji | `geometries: 191 -> 191` (`delta 0`), `textures: 190 -> 190` (`delta 0`) | **PASS** |
| **Integritas `src/engine/` & Unit Test (`npm test`)** | `34/34` lulus | **`34/34` lulus**, `0` file diubah di `src/engine/` | **PASS** |
| **Draw Calls & Triangles (`Standard` dengan Shadow + Bloom)** | Belum diukur | `509-514` draw calls, `~213k` tris *(melebihi target ideal `<= 120` draw calls; dicatat untuk batching `InstancedMesh` di Tahap 6)* | **CATATAN PERFORMA** |

---

## 2. Ringkasan Implementasi Tahap 4

1. **Toon Shader v3, Outline `SkinnedMesh` & Pipeline VRM/GLB**
   - [AnimeToonMaterial.ts](../../src/scene/AnimeToonMaterial.ts): 1 `DirectionalLight` + `HemisphereLight` sinkron ke semua material toon, normal bias wajah berbasis `headBone`, *Angel Ring* rambut, specular `Acc_Metal`, `Glass/Crystal` Fresnel, Bayer 4x4 screen-door dither (`uCameraDither`), serta outline clip-space `SkinnedMesh` berbasis `_SMOOTH_NORMAL` & `COLOR_0.a`.
   - [ModelAssetLoader.ts](../../src/scene/ModelAssetLoader.ts): Pemetaan material berdasar prefiks `REQ-MDL-011`, cache `ArrayBuffer` per model, dukungan animasi `AnimationMixer` untuk `enemy_rail_hound.glb`, dan kloning outline `SkinnedMesh` terikat pada `skeleton` yang sama.
   - [AnimeActorUnit.ts](../../src/scene/AnimeActorUnit.ts): Menghapus total bola `wireframe: true` dan menggantinya dengan **Fresnel Cellular Arc Shield**, menambahkan auto-blink `3-5s`, lip-sync vokal (`aa/ih/ou/ee/oh`), eye `lookAt`, dan gestur cutscene.
   - [AvatarRenderer.ts](../../src/scene/AvatarRenderer.ts): Memotret potret bust 3D transparan (`256x300`) langsung dari model `.vrm`/`.glb` berpusat pada `headBone` untuk seluruh unit Stage 1.

2. **Tiga Lokasi 3D Berpijak (`C0`, `C0b`, `C1`), Kamera Anti-Oklusi & VFX**
   - [StageBackdropBuilder.ts](../../src/scene/StageBackdropBuilder.ts) & [ArenaScene.ts](../../src/scene/ArenaScene.ts): `C0` (*Pylon 3 Overlook* dusk), `C0b` (*Seam Safehouse* depot trem dengan 4 sudut pribadi + kamera geser mulus), dan `C1` (*Axiom Calibration Yard* siang mendung berair di tepi *Cinder Canal* + jembatan rangka besi + skyline + *Severed Pylon 3*), dilengkapi `PCFSoftShadowMap` + `UnrealBloomPass` selektif khusus preset `Standard` (dilewati total di `Low`).
   - [CameraRig.ts](../../src/scene/CameraRig.ts) & [VfxManager.ts](../../src/scene/VfxManager.ts): Kamera OTS elevated flank (`<= 10.52%` desktop, `<= 9.82%` mobile) + koridor Bayer dither, serta VFX Dua Dialek non-wireframe dan `Active Cross-Phase Bridge`.

3. **Cutscene 3D Hidup Stage 1**
   - [cutscenes.ts](../../src/data/cutscenes.ts), [CutsceneDirector.ts](../../src/scene/CutsceneDirector.ts), dan [DialogueOverlay.tsx](../../src/ui/components/DialogueOverlay.tsx): Blocking busur 4 karakter saling berhadapan, 6 tipe shot pada belahan 180 derajat dengan drift halus, lip-sync vokal real-time + blip suara khas per karakter, reaksi pendengar terprogram, serta letterbox `7vh` + scrim subtitle bawah tanpa kotak potret 2D atau label `// mood`.

4. **Antarmuka Frameless Dua Dialek (HSR-Primary + Aksen Grafis P5), Font Lokal & Kebijakan Informasi 3 Tingkat**
   - Font lokal `public/fonts/*.woff2` (`110.9 KB`), ikon SVG kustom + reticle bidik + kristal SP di [GameIcons.tsx](../../src/ui/icons/GameIcons.tsx), audio UI Dua Dialek [SoundEngine.ts](../../src/audio/SoundEngine.ts), `shortName` (`"Renji"`) di [displayMeta.ts](../../src/data/displayMeta.ts), serta `SettingsModal` (`Show combat numbers` default OFF, tersimpan di [saveStore.ts](../../src/storage/saveStore.ts)).
   - **Battle HUD Frameless (`1 A`):** [ActionBar.tsx](../../src/ui/components/ActionBar.tsx) menjadi pita giliran vertikal menempel sisi kiri (`left: 0`, tanpa kotak luar); [UltimateBar.tsx](../../src/ui/components/UltimateBar.tsx) menjadi potret bust 3D melayang + orb Ultimate melingkar terpisah di kiri-bawah tanpa kartu kotak (seluruh 4 hero muat tanpa scrollbar bahkan di `844x390`); [TacticalPreviewBar.tsx](../../src/ui/components/TacticalPreviewBar.tsx) berpindah ke pita miring tipis di tengah-atas; [BattleScreen.tsx](../../src/ui/screens/BattleScreen.tsx) menghapus kotak nama musuh biasa, menambahkan reticle bidik 3D di dada target + stempel miring P5 (`STRONG`/`WEAK`/`PHASE FRACTURE`/`RESONANT COLLAPSE`/`BREAK`), Boss HP Bar sinematik di tengah-atas, konter SP kristal melayang, orb aksi diagonal kanan-bawah tanpa tombol `Act` terpisah (dukungan shortcut `Q`/`E`/`G` dan `1`/`2`/`3`), serta kontrol kanan-atas tanpa kotak.
   - **Title & Seam Safehouse Editorial Frameless (`2 B`):** [TitleScreen.tsx](../../src/ui/screens/TitleScreen.tsx) mengganti tombol kotak bertumpuk dengan daftar menu editorial tanpa bingkai + indikator `Shards`/`Settings` melayang; [PreBattlePrepScreen.tsx](../../src/ui/screens/PreBattlePrepScreen.tsx) menghapus kotak header/recon/kartu squad di sisi 3D menjadi bust 3D melayang seragam dengan Battle HUD serta baris modul bergaris tipis (*hairline editorial rows*) di panel kanan.

---

## 3. Daftar Bukti Tangkapan Layar (`docs/08-overhaul/vertical-slice/`)

| Layar | Desktop (`1920x1080`) | Mobile Landscape (`844x390`) |
| :--- | :--- | :--- |
| **Title (`C0` Pylon 3)** | [01-title-1920x1080.png](./vertical-slice/01-title-1920x1080.png) | [01-title-844x390.png](./vertical-slice/01-title-844x390.png) |
| **Zero-Meridian Map** | [02-map-1920x1080.png](./vertical-slice/02-map-1920x1080.png) | [02-map-844x390.png](./vertical-slice/02-map-844x390.png) |
| **Seam Safehouse (`C0b`)** | [03-safehouse-1920x1080.png](./vertical-slice/03-safehouse-1920x1080.png) / [03b-safehouse-rite-corner-1920x1080.png](./vertical-slice/03b-safehouse-rite-corner-1920x1080.png) | [03-safehouse-844x390.png](./vertical-slice/03-safehouse-844x390.png) |
| **Cutscene 3D Stage 1 (`C1`)** | [04-cutscene-1920x1080.png](./vertical-slice/04-cutscene-1920x1080.png) | [04-cutscene-844x390.png](./vertical-slice/04-cutscene-844x390.png) |
| **Battle OTS (`C1`)** | [05-battle-ots-1920x1080.png](./vertical-slice/05-battle-ots-1920x1080.png) | [05-battle-ots-844x390.png](./vertical-slice/05-battle-ots-844x390.png) |
| **Battle Overview + Ghost HP** | [06-battle-overview-1920x1080.png](./vertical-slice/06-battle-overview-1920x1080.png) | - |
| **Codex Dossier 3D** | [07-codex-1920x1080.png](./vertical-slice/07-codex-1920x1080.png) | [07-codex-844x390.png](./vertical-slice/07-codex-844x390.png) |
| **Settings Modal** | [08-settings-1920x1080.png](./vertical-slice/08-settings-1920x1080.png) | - |
| **Data Audit JSON** | [audit-results.json](./vertical-slice/audit-results.json) | - |

---

## 4. Item Belum Diuji / Dijadwalkan di Tahap 5-6

- **Optimasi Draw Call `REQ-PERF-002`:** Draw calls saat ini `509-514` pada preset `Standard` (`PCFSoftShadowMap` + `UnrealBloomPass` + properti arsitektur individual). Batching `InstancedMesh` untuk properti panggung serta profiling FPS nyata di GPU terintegrasi dan WebView Capacitor Android dijadwalkan di Tahap 6.
- **6 Hero Unlockable & Stage 2-8:** Model `.vrm`/`.glb` final untuk 6 karakter tersisa (`isolde`, `renji`, `malakor`, `mira`, `vespera`, `noel`), musuh/boss Stage 2-8, serta 7 latar lokasi khusus (`C2`-`C8`) akan dikerjakan di Tahap 5 setelah **GATE B** disetujui.
