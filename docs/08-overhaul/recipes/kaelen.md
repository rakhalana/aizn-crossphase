# Resep Produksi Route C: Kaelen Vance (`kaelen.vrm`)

- **Rujukan Desain:** [kaelen.md](../02-character-sheets/kaelen.md) | **Konsep (*REFERENCE ONLY*):** [kaelen-turnaround-ref.jpg](../02-character-sheets/concepts/kaelen-turnaround-ref.jpg)
- **Anggaran Target / Batas Keras:** `<= 8.500` tris / `<= 10.000` tris | **Tinggi Root Final:** `1.79 m` (`7.4` kepala) | **Ukuran Maks:** `<= 3.5 MB`

---

## 1. Langkah VRoid Studio (Basis Wajah, Proporsi, Rambut, & 14 Ekspresi)

1. **Base Model:** Pilih preset *Male*, atur tinggi total mendekati `1.79 m`, bahu tegap ramping, ukuran kepala proporsional `7.4` kepala, dagu sedikit tirus dan tegas.
2. **Mata & Alis (`Eye`, `Brow`):**
   - Bentuk mata menyipit datar (analitis), iris gradien `#3B5E75` (atas) ke `#5E8FA6` (bawah), pupil poligonal tipis, *catchlight* persegi panjang kecil di kanan-atas iris.
   - Alis lurus agak turun di sudut dalam, warna abu-perak `#7D8590`.
3. **Kulit (`Face`):** Rona hangat pucat netral tanpa kilap plastik; lukis bayangan lembut pipi/telinga mendekati `#C98272`.
4. **Rambut (`Hair`):**
   - 4 kelompok: rambut belakang potong rapi di atas kerah, 3 helai poni tajam menyapu kanan di atas alis, 2 kunci samping rahang, dan 1 jambul belakang atas.
   - Tekstur gradien pangkal `#9BA4AE` -> tengah `#C9CED2` -> ujung tipis `#8FC3D6`.
   - Atur `SpringBone` pada 3 helai poni ujung dan jambul belakang (`stiffness: 1.4`, `drag: 0.45`).
5. **Pakaian Basis Minimal:** Gunakan celana lurus gelap dan turtleneck kompresi grafit (`#262A2E`) saja di VRoid; hapus mesh dada/pinggang yang nantinya tertutup rompi & mantel di Blender demi menghemat poligon.
6. **Ekspresi (14 + 1):** Pastikan seluruh 14 preset VRM aktif penuh, lalu buat blendshape tambahan `squint_calculate` (kelopak menyipit `35%`, alis kanan turun `15%`, bibir datar).
7. **Ekspor VRoid:** Export `VRM 1.0` (atau `0.x`) dengan opsi *Delete Transparent Meshes* aktif dan *Combine Hair Meshes* aktif -> simpan sementara `kaelen_base.vrm`.

---

## 2. Langkah Blender (Kostum 3 Lapis, Motif `LCP-02`, Senjata, & Bake)

1. **Impor VRM** memakai *VRM Add-on for Blender*; periksa tinggi dari telapak sepatu `Y = 0` ke puncak rambut = `1.79 m`.
2. **Kostum 3 Lapis (`Body_Cloth`, target `~3.200` tris):**
   - *Rompi Taktis (`#E6E4DC`):* Kerah tegak pas di atas turtleneck, garis panel bersih dengan jahitan tipis `#8E979E`.
   - *Harness Selempang Dada:* Sabuk kulit diagonal bahu kanan ke pinggang kiri memuat 3 kantong peluru kuningan (`#C98B3A`).
   - *Mantel Parit Divisi I (`#2D4668`):* Potongan terbuka di bawah pinggang dengan belahan ekor belakang kembar (weight-paint ke 2 rantai `SpringBone` ekor mantel, `stiffness: 0.9`, `drag: 0.55`, pasang collider kapsul pada `LeftUpperLeg` dan `RightUpperLeg`) + *capelet* pendek bahu kanan berpola stensil vernier.
3. **Motif Faksi Lawan (`LCP-02` - Wajib Terlihat):**
   - Tambahkan mesh kertas doa terlipat kecil (`~24` tris, warna perkamen `#EFE8DA` dengan guratan halus) menyembul `3-4 cm` dari saku dada kiri dalam mantel dekat kancing kerah.
4. **Aksesori & Detail Pemakaian (`Acc_Metal`, target `~700` tris):**
   - Klip telinga *Cortical Slide-Rule* di telinga kiri (`Head` bone), sarung tangan recoil tanpa jari, pelat gesper kuningan, noda jelaga recoil lembut dilukis di tekstur manset lengan kanan.
5. **Senjata (`RightHand` Bone, target `<= 750` tris):**
   - *Type-07 Folding Coil-Carbine* (`1.15 m`): laras rel kembar terbelah (`#262A2E` + celah tipis `#8FC3D6`), popor lipat, dial jarak kuningan di sisi kiri. Posisikan origin di gagang pegangan tangan kanan.
6. **Penamaan Material Baku (`REQ-MDL-011`, total `<= 7` material):**
   - `Face`, `Eye`, `Brow`, `Hair`, `Body_Cloth`, `Acc_Metal`.
7. **Bake Wajib (`REQ-MDL-008`, `009`):**
   - Jalankan skrip bake `_SMOOTH_NORMAL` dari [04-model-pipeline.md](../04-model-pipeline.md#L50-L92): `Face = 0.40`, `Eye/Brow = 0.00`, `Hair = 0.85`, `Body_Cloth = 1.00`, `Acc_Metal = 1.00`.
8. **Tekstur (`REQ-MDL-007`):** Gabung atlas pakaian dan senjata menjadi maksimal `1024x1024` `WebP`; simpan hasil ke `assets-raw/models/kaelen.vrm`.

---

## 3. Verifikasi Perintah

```powershell
npm run assets:optimize -- assets-raw/models/kaelen.vrm kaelen --role=hero
npm run validate:models
```
Buka `http://localhost:5179/dev/model-lab/`, cek siluet `64px` (mantel asimetris + laras diagonal), *Grayscale* (rompi `#E6E4DC` membingkai wajah), 14 ekspresi, dan skor rubrik `>= 80/100`.
