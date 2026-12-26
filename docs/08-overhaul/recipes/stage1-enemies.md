# Resep Produksi Musuh Stage 1 (`Axiom Calibration Yard`)

Mengacu pada konfigurasi aktual Wave 1 di [stages.ts:10-16](../../../src/data/stages.ts#L10-L16) (`['enemy_rail_hound', 'enemy_rail_hound', 'enemy_choir_stigmatist']`), Tahap 4 (*Vertical Slice Stage 1*) membutuhkan tepat **2 model musuh** valid:

---

## 1. `enemy_rail_hound.glb` (Axiom Rail-Hound - Konstruk Quadruped Mekanik)

- **Format & Anggaran (`REQ-MDL-003`):** `.glb` (glTF 2.0) | Target `<= 2.500` tris (batas keras `<= 3.200` tris) | Maks `4` material | Ukuran `<= 2.0 MB`.
- **Dimensi & Skala:** Panjang `1.35 m`, tinggi bahu `0.78 m`, postur anjing pemburu mekanik merunduk siap menerjang.
- **Konstruksi Blender (*Hard-Surface Structural Detail Bar*):**
  1. *Rangka & Engsel Nyata:* Tubuh pelat baja-grafit bersudut (`#262A2E` & `#4D5A66`) dengan pelat porselen retak (`#E9E7DF`) di punggung; empat kaki memiliki **engsel hidrolik bersumbu nyata** (bukan kotak menempel).
  2. *Tulang Punggung Koil:* Rel paralel sepanjang punggung dengan kabel daya terikat klem mekanis.
  3. *Wujud Korupsi Choir (`LCP-03` Disetujui):* Rahang depan dan satu lensa kamera optik (`#C8402D`) dibelah oleh **pita kaca pucat beku (`#CFC6F0` / `#382D54`)** kecil dan serpihan kristal garam tanpa pendaran neon merah berlebihan.
- **Rig & Animasi Minimal (3 Clip di `.glb`):**
  - Rig quadruped `14-18` tulang (`Root`, `Spine`, `Head`, 4 kaki 3-segmen).
  - Klip animasi: `Idle` (bernapas/mengintai rendah), `Attack_Lunge` (terjangan cepat ke depan), `Hit_React` (tersentak mundur).
- **Material (`REQ-MDL-011`):** `Body_Cloth` (pelat matte porselen-grafit), `Acc_Metal` (engsel & rel baja *Brushed Steel*), `Crystal_Fracture` (pita kaca beku Choir, `outline = 0`).
- **Bake & Verifikasi:** Bake `_SMOOTH_NORMAL` dan `COLOR_0.a` (`1.0` bodi/logam, `0.0` kaca/kristal), lalu:
  ```powershell
  npm run assets:optimize -- assets-raw/models/enemy_rail_hound.glb enemy_rail_hound --role=construct
  npm run validate:models
  ```

---

## 2. `enemy_choir_stigmatist.vrm` (Choir Stigmatist - Humanoid Rite Terkorupsi)

- **Format & Anggaran (`REQ-MDL-003`):** `.vrm` (atau `.glb` ber-rig humanoid) | Target `<= 5.200` tris (batas keras `<= 6.000` tris) | Maks `6` material | Ukuran `<= 2.0 MB`.
- **Tinggi & Siluet (`64px`):** `1.74 m`, jubah bertudung runcing miring menutup separuh wajah + topeng perunggu berlubang mata sempit + pedupaan berantai ayun di tangan kanan.
- **Konstruksi Route C (VRoid Base Ringkas + Blender):**
  1. Pakai rig humanoid VRoid standar tanpa detail rambut panjang (tertutup tudung) untuk memangkas poligon di bawah `5.200` tris.
  2. *Kostum:* Jubah usang warna oxblood-arang (`#6B1F2E` / `#1B1830`), keliman robek berdebu garam, selempang kain bersegel Choir.
  3. *Topeng & Wujud Korupsi Choir (`LCP-03` Disetujui):* Topeng setengah wajah perunggu tua (`#B08A4A`) dengan celah mata gelap dan **2 serpihan kaca pucat `#CFC6F0` membeku di bahu kiri** (*Standing Fracture*).
  4. *Senjata (`RightHand` Bone):* Pedupaan besi-perunggu berantai (`3-bone SpringBone`, `<= 420` tris).
- **Material (`REQ-MDL-011`):** `Body_Cloth`, `Acc_Metal`, `Face` (rahang bawah terlihat), `Crystal_Fracture` (`outline = 0`).
- **Ekspresi:** Karena wajah tertutup topeng, hanya wajib memiliki `neutral` (musuh non-cutscene tidak membutuhkan 14 ekspresi penuh; `validate-model.mjs` menerapkan aturan 14 ekspresi ketat khusus untuk kategori `hero`).
- **Bake & Verifikasi:**
  ```powershell
  npm run assets:optimize -- assets-raw/models/enemy_choir_stigmatist.vrm enemy_choir_stigmatist --role=enemy_humanoid
  npm run validate:models
  ```
