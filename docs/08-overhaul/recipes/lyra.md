# Resep Produksi Route C: Lyra Ashford (`lyra.vrm`)

- **Rujukan Desain:** [lyra.md](../02-character-sheets/lyra.md) | **Konsep (*REFERENCE ONLY*):** [lyra-turnaround-ref.jpg](../02-character-sheets/concepts/lyra-turnaround-ref.jpg)
- **Anggaran Target / Batas Keras:** `<= 8.500` tris / `<= 10.000` tris | **Tinggi Root Final:** `1.68 m` (`7.2` kepala) | **Ukuran Maks:** `<= 3.5 MB`

---

## 1. Langkah VRoid Studio (Basis Wajah, Proporsi, Rambut, & 14 Ekspresi)

1. **Base Model:** Pilih preset *Female*, tinggi `1.68 m`, proporsi `7.2` kepala, bahu tegak anggun dan tenang.
2. **Mata & Alis (`Eye`, `Brow`):**
   - Mata bulat-lembut penuh empati; iris gradien `#7A2430` (atas) -> `#A83A3E` (tengah) -> `#D6B577` (tepi bawah hangat), dua *catchlight* bundar lembut.
   - Alis tipis melengkung hangat warna `#B59B6A`.
3. **Rambut (`Hair`):**
   - Poni tengah terbelah halus, 2 kunci lembut membingkai pipi, dan 1 kepang panjang tunggal jatuh lurus ke punggung bawah (`4-bone SpringBone`, `stiffness: 1.0`, `drag: 0.50`, collider pada `Spine` dan `Chest`).
   - Warna gradien `#EBD9A8` -> ujung hangat `#C9964A`.
4. **Pakaian Basis:** Tunik lengan panjang tinta indigo `#1B1830` di bagian dalam lengan/dada; hapus geometri paha/pinggul yang tertutup rok panjang di Blender untuk menghemat segitiga.
5. **Ekspresi (14 + 1):** Pastikan 14 preset VRM aktif penuh + ekspresi khas `gentle_resolve` (alis teguh merapat `20%`, kelopak bawah tersenyum tenang).
6. **Ekspor VRoid:** Export `VRM 1.0` / `0.x` ke `lyra_base.vrm`.

---

## 2. Langkah Blender (Kostum 3 Lapis, Motif `LCP-02`, *Vein Frost*, Senjata, & Bake)

1. **Impor VRM** dan kunci tinggi total = `1.68 m` pada telapak sepatu `Y = 0`.
2. **Kostum 3 Lapis (`Body_Cloth`, target `~3.400` tris):**
   - *Base:* Tunik dalam lengan panjang tinta indigo (`#1B1830`) dan sarung tangan kulit gelap pada kedua tangan.
   - *Mid:* Rok lipit panjang wol oxblood (`#7A2430`) dengan bordir tipis perunggu (`#B8934A`) dan debu garam putih samar di keliman bawah. Pasang `SpringBone` 4-6 rantai sekeliling rok + collider kapsul ketat pada `LeftUpperLeg` & `RightUpperLeg` (mencegah paha menembus rok saat lari).
   - *Outer:* Mantel liturgis sampanye-gading (`#DFC592`) pas pinggang dengan ekor mantel terbelah dua di belakang + kerudung pendek setengah bahu berlis oxblood (`SpringBone` tepi belakang kerudung; pastikan tepi depan kerudung berada `>= 1.5 cm` di atas alis agar tidak memotong mata seperti baseline!).
3. **Progresi Visual *Vein Frost* (`LCP-02`):**
   - Untuk model Stage 1 (`lyra.vrm`), lukis endapan kristal garam putih halus tepat di celah kulit pergelangan kiri di atas manset sarung tangan kiri.
   - Siapkan 2 variasi peta tekstur albedo lengan kiri terpisah (untuk di-swap pada Stage 4-6 dan Stage 7-8 di Tahap 5) sehingga tidak perlu mengganti mesh.
4. **Senjata & Motif Faksi Lawan (`RightHand` Bone, target `<= 720` tris):**
   - *Crozier of the Salt Bell* (`1.85 m`, melampaui puncak kepala): batang besi gelap dan kuningan tua (`Acc_Metal`), cincin halo terbuka melengkung di puncak, prisma kristal garam merah tergantung di tengah (`Crystal_Prism`, Fresnel tanpa outline, `2-bone SpringBone` rantai kecil).
   - **Motif Faksi Lawan (`LCP-02`):** Pasang **pengukur tekanan kuningan Axiom Directorate** (`~85` tris, dial bundar kecil dengan kaca dan jarum penunjuk) menempel fungsional tepat di leher atas batang *Crozier* di bawah cincin halo.
5. **Penamaan Material Baku (`REQ-MDL-011`, total `<= 7` material):**
   - `Face`, `Eye`, `Brow`, `Hair`, `Body_Cloth`, `Acc_Metal`, `Crystal_Prism`.
6. **Bake Wajib (`REQ-MDL-008`, `009`):**
   - Jalankan skrip bake `_SMOOTH_NORMAL` + `COLOR_0.a`: `Face = 0.40`, `Eye/Brow = 0.00`, `Crystal_Prism = 0.00`, `Hair = 0.85`, `Body_Cloth = 1.00`, `Acc_Metal = 1.00`.
7. **Tekstur (`REQ-MDL-007`):** Maks `1024x1024` `WebP`, simpan ke `assets-raw/models/lyra.vrm`.

---

## 3. Verifikasi Perintah

```powershell
npm run assets:optimize -- assets-raw/models/lyra.vrm lyra --role=hero
npm run validate:models
```
Buka `http://localhost:5179/dev/model-lab/`, periksa siluet `64px` (kerudung + rok lonceng + tongkat halo menjulang), cek collider rok saat diayun, pastikan kerudung tidak memotong mata, dan skor rubrik `>= 80/100`.
