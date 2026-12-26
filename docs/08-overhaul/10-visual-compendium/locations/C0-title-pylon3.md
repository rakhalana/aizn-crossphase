# Lokasi `C0`: Pylon 3 - Night of the Severed Pylons (Title Screen)

- **Fungsi:** Panggung 3D hidup layar Title (`TitleScreen`).
- **Konsep Referensi (*REFERENCE ONLY*):** [keypaint-C0-title-pylon3-ref.jpg](../concepts/keypaint-C0-title-pylon3-ref.jpg)
- **Keterkaitan Canon:** Memvisualisasikan malam pemicu sejarah *Night of the Severed Pylons* dari [timeline-and-locations.md](../../../02-world-archive/timeline-and-locations.md), tempat kota terbelah di antara menara Directorate dan katedral Crimson Rite.

---

## 1. Waktu, Pencahayaan Termotivasi, & Palet

- **Waktu:** Senja biru-hangat sesudah hujan ringan (*Warm-Blue Dusk*).
- **Sumber Cahaya Termotivasi:**
  1. **Cahaya Langit & Matahari Terbenam Rendah (`Key`):** Cahaya hangat aprikot (`#D9906A`) dari sisi kanan-belakang menyapu permukaan atap basah dan menciptakan sorotan tepi (*rim light*) hangat pada keempat tokoh utama.
  2. **Isian Langit Senja (`Fill`):** Biru-indigo dingin (`#2B2E44` / `#4A5A72`) menerangi sisi bayangan agar bentuk karakter tidak tenggelam ke hitam pekat.
  3. **Pantulan Genangan Atap:** Cerminan pasif langit senja di atas ubin beton basah (`#CFCDC4`), bukan lampu sorot neon lantai.
- **Skema 4 Warna Resmi (`palette.json -> locations.C0_title_pylon3`):**
  - Langit atas / bayangan jauh: `#2B2E44`
  - Cakrawala senja / rim light: `#D9906A`
  - Siluet kota & jembatan kanal: `#4A5A72`
  - Lantai atap porselen-beton basah: `#CFCDC4`

---

## 2. Komposisi 3 Lapis Kedalaman

1. **Lapis Depan (*Foreground*):** Dek observasi atap beton-porselen berlapis sambungan pelat presisi, genangan air hujan tipis, pagar besi rendah berkarat ringan di tepi depan, dan siluet 4 tokoh awal (`Kaelen`, `Sera`, `Lyra`, `Dante`) berdiri menghadap cakrawala pada posisi asimetris di sisi kanan-tengah agar sisi kiri bawah lega untuk judul dan tombol Title.
2. **Lapis Tengah (*Midground*):** Kanal Cinder dengan dua jembatan batu-baja melengkung. **Sisi kiri** ditempati kompleks blok brutalis persegi *Axiom Directorate*; **sisi kanan** ditempati menara batu dan penyangga lengkung katedral *Crimson Rite*.
3. **Lapis Belakang (*Background*):** **Pylon 3** menjulang di tengah-kanan cakrawala, bagian atasnya terputus gelap dan mengepulkan asap tipis ke arah langit senja.

---

## 3. Tengara Utama, Material Lantai, & Atmosfer

- **Setpiece Tengara:** Menara **Dampening Pylon 3** yang terpotong pada sepertiga atasnya, dengan kepulan asap tenang dan kilatan sesekali yang sangat halus di tepi retakan puncak.
- **Material Lantai (Menyatu dengan Dunia):** Pelat porselen-beton kusam bertekstur sambungan ekspansi, baut sudut, noda hujan, dan masker *roughness* basah untuk genangan tipis yang menyambung mulus ke dinding parapet beton (bukan pelat mengambang).
- **Gerak Ambien:** Kepulan asap Pylon bergerak pelan, air kanal beriak tenang, jas dan rambut keempat tokoh berayun ringan tertiup angin atap (*VRM SpringBone*).
- **Partikel:** `18-24` serpihan abu sangat kecil dan kabut tipis melintas pelan dekat parapet, nol partikel cahaya neon.

---

## 4. Titik Blocking & Hubungan Waktu Axiom-Rite

- **Titik Blocking Kamera (`>= 3`):**
  1. `B0_HeroWide`: Kamera lebar `38mm` dari sudut kiri-belakang parapet memperlihatkan 4 tokoh di kanan-tengah dan Pylon 3 di latar belakang; ruang kiri bawah bersih untuk teks Title.
  2. `B0_PressStartPush`: Kamera meluncur lembut `1.8m` ke depan melewati bahu Kaelen dan Lyra saat pemain menekan `Continue` / `New Operation` menuju transisi seam `#CFC6F0`.
  3. `B0_ParallaxIdle`: Geseran napas kamera mikro (`<= 0.12m`) merespons gerak kursor atau *gyro* lembut.
- **Hubungan Dua Dialek:** Komposisi cakrawala membelah kota menjadi dua arsitektur (kiri Axiom persegi, kanan Rite melengkung) yang dipertemukan oleh sungai kanal dan Pylon 3 yang retak di tengah.
- **Suasana Audio:** Angin atap senja lirih, dengung rendah mesin pompa kanal dari kejauhan, diselingi dentang lonceng gereja jauh yang sangat pelan.
- **Daftar Larangan:** Nol papan iklan neon, nol grid hologram di langit, nol kabut hitam pekat yang mematikan warna senja, nol teks UI bertumpuk di atas kepala karakter.
