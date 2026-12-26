# Resep Produksi Route C: Dante Vesper (`dante.vrm`)

- **Rujukan Desain:** [dante.md](../02-character-sheets/dante.md) | **Konsep (*REFERENCE ONLY*):** [dante-turnaround-ref.jpg](../02-character-sheets/concepts/dante-turnaround-ref.jpg)
- **Anggaran Target / Batas Keras:** `<= 8.500` tris / `<= 10.000` tris | **Tinggi Root Final:** `1.77 m` (`7.4` kepala) | **Ukuran Maks:** `<= 3.5 MB`

---

## 1. Langkah VRoid Studio (Basis Wajah, Proporsi, Rambut, & 14 Ekspresi)

1. **Base Model:** Pilih preset *Male*, tinggi `1.77 m`, proporsi ramping elegan `7.4` kepala, bahu sedikit lebih ramping dan santai dibanding Kaelen.
2. **Mata & Alis (`Eye`, `Brow`):**
   - Bentuk kelopak *half-lidded* santai alami; iris gradien `#44635C` (atas) -> `#6FB8A6` (tengah) -> `#D6B577` (tepi bawah tipis), *catchlight* sabit tipis.
3. **Rambut (`Hair`):**
   - Puncak acak-teratur, poni miring panjang menyapu tipis atas alis kiri, kunci samping lembut, dan kuncir rendah longgar di tengkuk (`3-bone SpringBone`, `stiffness: 1.0`, `drag: 0.45`).
   - Warna dasar hitam-anggur `#1D1519` dengan sorotan ujung merah-anggur halus `#7C2A3A`.
4. **Pakaian Basis:** Kemeja gading `#EFE8DA` dengan lengan digulung di bawah siku + celana bahan gelap pas.
5. **Ekspresi (14 + 1):** Pastikan 14 preset VRM aktif penuh + ekspresi khas `amused_smirk` (satu alis naik, senyum miring jenaka dengan kelopak setengah turun).
6. **Ekspor VRoid:** Export `VRM 1.0` / `0.x` ke `dante_base.vrm`.

---

## 2. Langkah Blender (Kostum 3 Lapis, Motif `LCP-02`, Astrolab, & Bake)

1. **Impor VRM** dan kunci tinggi total = `1.77 m` pada telapak sepatu `Y = 0`.
2. **Kostum 3 Lapis (`Body_Cloth`, target `~3.200` tris):**
   - *Base:* Kemeja gading tergulung lengan + sarung tangan setengah-jari hitam di tangan kanan (lukis noda tinta gelap samar pada ujung jari telunjuk dan tengah kanan).
   - *Mid:* Rompi pas badan gelap (`#1B1830` / `#3B2A3A`) berkancing perunggu ganda + selempang dada kulit memuat 4 botol tinta kaca kecil (`Glass_Vials`).
   - *Outer:* **Jubah pendek satu-bahu** warna anggur-gelap (`#3B2A3A`) yang hanya menyampir di **bahu kiri** dengan lapisan dalam **teal-slate alkimia (`#44635C`)** dan lis perunggu (`#B28A45`). Pasang 2 rantai `SpringBone` pada tepi jubah menggantung (`stiffness: 0.85`, `drag: 0.55`, collider di `LeftUpperArm` dan `Spine`).
3. **Motif Faksi Lawan (`LCP-02` - Wajib Terlihat):**
   - Gulungan perkamen kecil dengan **notasi kalkulus halus di samping aksara Rite** menyembul dari saku rompi dada + **pena *slide-rule stylus* kuningan** bergaris ukur di tangan kanan (`RightHand` bone).
4. **Aksesori & Senjata (`LeftHand` / `OrbitDummy` & `RightHand`, target `<= 680` tris total):**
   - *Quicksilver Astrolabe* (`0.42 m`): dua cincin gimbal perunggu berukir skala derajat dan persamaan diferensial halus terpasang pada node anak `OrbitDummy` di atas telapak kiri (diputar prosedural pada `AnimationMixer` / scene loop).
   - Buku catatan saku berantai perunggu tergantung di pinggang kanan (`Hips` bone).
5. **Penamaan Material Baku (`REQ-MDL-011`, total `<= 7` material):**
   - `Face`, `Eye`, `Brow`, `Hair`, `Body_Cloth`, `Acc_Metal`, `Glass_Vials`.
6. **Bake Wajib (`REQ-MDL-008`, `009`):**
   - Jalankan skrip bake `_SMOOTH_NORMAL` + `COLOR_0.a`: `Face = 0.40`, `Eye/Brow = 0.00`, `Glass_Vials = 0.00`, `Hair = 0.85`, `Body_Cloth = 1.00`, `Acc_Metal = 1.00`.
7. **Tekstur (`REQ-MDL-007`):** Maks `1024x1024` `WebP`, simpan ke `assets-raw/models/dante.vrm`.

---

## 3. Verifikasi Perintah

```powershell
npm run assets:optimize -- assets-raw/models/dante.vrm dante --role=hero
npm run validate:models
```
Buka `http://localhost:5179/dev/model-lab/`, periksa siluet `64px` (garis diagonal jubah satu-bahu + kuncir tengkuk + cincin astrolab), cek warna dalam jubah `#44635C` agar terpisah tegas dari plum Vespera, dan skor rubrik `>= 80/100`.
