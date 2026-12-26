# Resep Produksi Route C: Sera Kuroda (`sera.vrm`)

- **Rujukan Desain:** [sera.md](../02-character-sheets/sera.md) | **Konsep (*REFERENCE ONLY*):** [sera-turnaround-ref.jpg](../02-character-sheets/concepts/sera-turnaround-ref.jpg)
- **Anggaran Target / Batas Keras:** `<= 8.000` tris / `<= 10.000` tris | **Tinggi Root Final:** `1.63 m` (`7.0` kepala) | **Ukuran Maks:** `<= 3.5 MB`

---

## 1. Langkah VRoid Studio (Basis Wajah, Proporsi, Rambut, & 14 Ekspresi)

1. **Base Model:** Pilih preset *Female*, tinggi `1.63 m` (paling kompak dari 4 tokoh awal), proporsi `7.0` kepala, postur pelari lincah dengan bahu ramping dan kaki atletis.
2. **Mata & Alis (`Eye`, `Brow`):**
   - Mata tajam ekspresif; lukis heterokromia vertikal pada iris (`#38A8A5` bagian atas ke `#D9A441` bagian bawah, atau mata kanan teal / kiri amber lembut sesuai referensi) dengan *catchlight* tanda panah/kilat kecil agar menembus *half-visor*.
3. **Rambut (`Hair`):**
   - Potongan *bob* asimetris pendek (sedikit lebih panjang di pipi kiri), lapisan luar hitam pekat `#12161E`, lapisan dalam tengkuk berwarna teal teredam `#27B0A2`.
   - Tambahkan 2 helai antena puncak (*ahoge*) dengan `SpringBone` aktif (`stiffness: 1.1`, `drag: 0.35`).
4. **Pakaian Basis:** Bodysuit kompresi gelap `#4D5A66` + celana pendek taktis; hapus geometri kulit torso yang tertutup bodysuit.
5. **Ekspresi (14 + 1):** Pastikan 14 preset VRM lengkap + ekspresi khas `cocky_grin` (sudut bibir kanan naik tegas, alis kiri naik ringan).
6. **Ekspor VRoid:** Export `VRM 1.0` / `0.x` ke `sera_base.vrm`.

---

## 2. Langkah Blender (Kostum 3 Lapis, Motif `LCP-02`, Visor, Senjata, & Bake)

1. **Impor VRM** dan kunci tinggi total = `1.63 m` pada telapak sepatu `Y = 0`.
2. **Kostum 3 Lapis (`Body_Cloth`, target `~2.800` tris):**
   - *Base:* Bodysuit kompresi `#4D5A66` dengan garis ukur otot tipis di paha/pinggang.
   - *Mid:* Celana pendek taktis berlipit asimetris + sabuk pinggang dan modul *neural limiter* kompak di punggung bawah (tulang `Spine`).
   - *Outer:* Jaket *cropped* porselen (`#EDEBE4`) berkerah corong tinggi, ritsleting terbuka seperempat (sesuai spesifikasi final [sera.md](../02-character-sheets/sera.md)), manset karet matte gelap `#262A2E`.
   - *Surface Wear:* Plester kasa putih di lutut kanan (dilukis bersih pada tekstur kulit/mesh tipis) dan goresan aspal di ujung depan sepatu.
3. **Half-Visor Optik (`Glass_Visor`, target `~120` tris):**
   - Lensa lengkung tipis menempel di pangkal hidung (parent ke `Head` bone), material `Glass_Visor` semi-transparan tint `#27B0A2` (alpha `0.32`), **wajib `COLOR_0.a = 0.00`** agar nol garis hitam di depan mata!
4. **Motif Faksi Lawan (`LCP-02` - Wajib Terlihat & Konsisten):**
   - Buat 1 lonceng paroki besi mungil (`~90` tris, logam kusam tua berikat benang merah `#7A2430`) **hanya pada tali sepatu kiri** (`LeftFoot` bone). *(Catatan: jangan duplikasi ke sepatu kanan seperti variasi kecil pada gambar konsep referensi!)*
5. **Senjata (`LeftForearm` & `RightForearm` Bones, target `<= 580` tris total):**
   - *Twin Inertia Tonfa-Blades* (`0.58 m` per bilah): dipasang rapi sejajar sisi luar lengan bawah mengarah ke belakang membentuk huruf `V` saat posisi siaga, pegangan karet matte dan tepi porselen-logam bergaris `#27B0A2`.
6. **Penamaan Material Baku (`REQ-MDL-011`, total `<= 7` material):**
   - `Face`, `Eye`, `Brow`, `Hair`, `Body_Cloth`, `Acc_Metal`, `Glass_Visor`.
7. **Bake Wajib (`REQ-MDL-008`, `009`):**
   - Jalankan skrip bake `_SMOOTH_NORMAL` + `COLOR_0.a`: `Face = 0.40`, `Eye/Brow = 0.00`, `Glass_Visor = 0.00`, `Hair = 0.85`, `Body_Cloth = 1.00`, `Acc_Metal = 1.00`.
8. **Tekstur (`REQ-MDL-007`):** Maks `1024x1024` `WebP`, simpan ke `assets-raw/models/sera.vrm`.

---

## 3. Verifikasi Perintah

```powershell
npm run assets:optimize -- assets-raw/models/sera.vrm sera --role=hero
npm run validate:models
```
Buka `http://localhost:5179/dev/model-lab/`, verifikasi siluet `64px` (kerah tinggi + bob + tonfa huruf `V`), pastikan *half-visor* tanpa garis hitam, lonceng hanya di sepatu kiri, dan skor rubrik `>= 80/100`.
