# Lokasi `C1`: Axiom Calibration Yard (Stage 1 - Vertical Slice)

- **Fungsi:** Arena pertempuran dan panggung cutscene Stage 1 (target implementasi pertama pada Tahap 4 Vertical Slice).
- **Konsep Referensi (*REFERENCE ONLY*):** [keypaint-C1-axiom-yard-ref.jpg](../concepts/keypaint-C1-axiom-yard-ref.jpg)
- **Keterkaitan Canon:** Dermaga pengujian balistik tepi Kanal Cinder milik *Axiom Directorate* tempat pasukan regu awal menghadapi penjaga Directorate yang baru mulai mengalami penyimpangan resonansi ([timeline-and-locations.md](../../../02-world-archive/timeline-and-locations.md)).

---

## 1. Waktu, Pencahayaan Termotivasi, & Palet

- **Waktu:** Sore mendung terbuka dengan celah sinar matahari rendah (*Overcast Afternoon over Cinder Canal*).
- **Sumber Cahaya Termotivasi:**
  1. **Celah Matahari Rendah (`Key`):** Sinar miring hangat (`#F0C99A`) menembus awan dari sisi kiri-atas, menyapu dek beton basah dan mencetak bayangan panjang yang tegas pada karakter.
  2. **Langit Mendung Luas (`Fill`):** Cahaya difus dingin abu-biru (`#BFC9CF`) memastikan seluruh kostum gelap (seperti Kaelen dan Dante) tetap terbaca jelas tanpa menyalakan lampu buatan di karakter.
  3. **Suar Gantry Tunggal (`Practical Accent`):** Satu lampu suar kuning-tembaga (`#E58A3A`) di puncak rangka baja sebelah kiri sebagai titik orientasi mata.
- **Skema 4 Warna Resmi (`palette.json -> locations.C1_axiom_yard`):**
  - Langit mendung / kabut jauh: `#BFC9CF`
  - Sorotan celah matahari sore: `#F0C99A`
  - Siluet kanal, jembatan, & menara tepi air: `#5E6F82`
  - Dek beton-porselen pengujian basah: `#CFCDC4`
  - Aksen terbatas: marka bahaya oker pudar (`#D9A233`), lampu suar gantry (`#E58A3A`).

---

## 2. Komposisi 3 Lapis Kedalaman

1. **Lapis Depan (*Foreground*):** Dek pengujian balistik beton-porselen luas yang sedikit basah dengan genangan tipis, garis ukur jarak berwarna putih pudar, marka bahaya oker pudar di sudut luar, kabel daya hitam bergelung di pinggir, karung pasir barikade, dan pagar pengaman dermaga di sisi kanal. **Zona tengah tempat 8 unit berdiri bersih dari halangan agar siluet 100% jernih.**
2. **Lapis Tengah (*Midground*):** Rangka baja *rail gantry* pengujian di tepi kiri panggung, kanal Cinder selebar `45m`, jembatan rangka baja melintang, derek pelabuhan, dan blok bangunan beton Directorate di seberang kanal.
3. **Lapis Belakang (*Background*):** Siluet masif **Pylon 3** terbungkus kabut sore biru-kelabu di kejauhan, menjaga kontinuitas geografi langsung dari layar Title (`C0`).

---

## 3. Tengara Utama, Material Lantai, & Atmosfer

- **Setpiece Tengara:** **Rangka Rail Gantry** di sisi kiri dek (tanda khas lapangan uji Axiom) berpasangan dengan **Jembatan Rangka Kanal & Siluet Pylon** di kejauhan sebagai jangkar arah kamera.
- **Material Lantai (Menyatu dengan Dunia):** Beton porselen berpanel ekspansi dengan variasi kekasaran (*roughness*) antara permukaan kering dan genangan hujan tipis, tanda ukur balistik yang terkelupas sebagian, serta dinding dermaga penuh turun hingga permukaan air kanal (menghapus total kesan pelat mengambang di kehampaan).
- **Gerak Ambien:** Riak air kanal bergerak pelan, kabel tergantung di rangka gantry berayun halus, kabut rendah bergulung lambat di bawah jembatan, lampu suar gantry berkedip teratur setiap `2.4s`.
- **Partikel:** `10-16` butir debu/serat kabut tertiup angin sore lintas dek; tidak ada hujan deras atau cahaya neon yang mengurangi kontras karakter.

---

## 4. Titik Blocking Cutscene & Hubungan Waktu Axiom-Rite

- **Titik Blocking Cutscene (`>= 4`):**
  1. `B1_ArrivalWide`: Pengambilan lebar dari tepi utara dek menampakkan jembatan kanal dan Pylon; regu melangkah masuk dari sudut kanan-bawah ke formasi dek.
  2. `B1_KaelenOverShoulder`: Bidikan *over-the-shoulder* `50mm` di kanan bahu Kaelen menghadap barisan penjaga Directorate di dekat gantry, memperlihatkan ekspresi wajah Kaelen dan jarak lapangan uji.
  3. `B1_LyraDanteTwoShot`: Bidikan dua tokoh sejajar dengan pagar kanal di belakang untuk dialog keraguan Rite di wilayah Axiom.
  4. `B1_EnemyAdvance`: Bidikan sudut rendah dari dekat karung pasir saat gelombang musuh bergerak masuk membawa senapan kalibrasi.
- **Hubungan Dua Dialek:** Lingkungan ini murni **Dialek Axiom** (garis ukur lurus, pelat persegi, simetri rekayasa, cat marka teknis). Ketika **Lyra** atau **Dante** melepaskan `Rite Sigil` di atas beton porselen basah ini, kontras visual tinta oxblood dan cincin perunggu melawan dek porselen bersih langsung menjelaskan tema benturan dua faksi tanpa sepatah kata pun.
- **Suasana Audio:** Angin sungai tenang, tepukan air kanal pada dinding beton, dengung listrik transformator gantry yang stabil, dan langkah sepatu tegas di atas beton lembap.
- **Daftar Larangan:** Nol latar langit hitam gelap (menggantikan arena gelap lama), nol pendaran lantai biru-sian, nol dinding penghalang di antara kamera OTS dan karakter yang menyebabkan oklusi `> 12%`, nol teks angka melayang di udara sebagai dekorasi panggung.
