# Daftar Usulan Tambahan Lore & Motif Visual (`V1` / Tes Lore)

Dokumen ini mencatat seluruh elemen narasi atau motif visual **baru** yang diusulkan dalam *Visual Compendium Tahap 1* di luar isi eksplisit [docs/02-world-archive/](../../../02-world-archive/) dan [docs/03-character-dossiers/](../../../03-character-dossiers/). Setiap butir tidak melanggar canon yang sudah ada, namun membutuhkan persetujuan user sebelum dikunci ke Tahap 1B dan Tahap 2.

---

## Ringkasan Keputusan yang Diminta

| ID | Elemen Usulan | Dasar Canon yang Dijaga | Status |
| :--- | :--- | :--- | :---: |
| **LCP-01** | **Seam Safehouse (Depot Trem Kanal Cinder)** sebagai hub persiapan (`C0b`) | Koalisi campuran regu Axiom & Rite membutuhkan ruang netral di perbatasan kanal; arsip lama belum menamai ruang jeda antar misi. | Menunggu Persetujuan |
| **LCP-02** | **Motif Faksi Lawan pada 10 Karakter** (1 detail kecil personal di kostum/aksesori) | Memperkuat tema "retakan dan rekonsiliasi" antar tokoh tanpa mengubah seragam utama canon mereka. | Menunggu Persetujuan |
| **LCP-03** | **Wujud Fisik Korupsi Choir: Pita Kaca Beku & Cincin Abu Menggantung (*Standing Fracture*)** | Menggantikan pendaran merah klise agar korupsi Choir terasa seperti "waktu yang tersangkut", sejalan dengan kosmologi Crossphase. | Menunggu Persetujuan |
| **LCP-04** | **Rel SP Gabungan: Sempoa + Tasbih (5 Manik Kuningan)** | Menyatukan alat hitung presisi Axiom dan untaian hitung liturgi Rite ke dalam satu metafora HUD yang nyata di dalam dunia. | Menunggu Persetujuan |

---

## Detail Usulan

### `LCP-01`: Seam Safehouse (Depot Trem Kanal Cinder)
- **Usulan:** Bekas depot trem kota sebelum perpecahan *Zero-Meridian* yang berdiri tepat di tepi Kanal Cinder. Ruang ini dipakai regu untuk menyusun peta operasi sebelum setiap Stage (menggantikan layar kotak 2D `PreBattlePrepScreen`).
- **Dampak Visual:** Setiap tokoh memiliki sudut hidup sendiri di dalam depot (meja cetak biru, bengkel ragum, meja arsip tinta, pilar lilin & kain bersih, rak apotek).
- **Alternatif Jika Ditolak:** Gunakan panggung dermaga terbuka sementara atau aula netral yang dipilih user.

### `LCP-02`: Satu Motif Faksi Lawan per Karakter (Detail Kecil Kostum)
Setiap karakter tetap memakai kostum canonnya, ditambah 1 benda kecil dari budaya faksi seberang sebagai penanda busur cerita mereka ([relationships-and-arcs.md](../../../03-character-dossiers/relationships-and-arcs.md)):
1. **Kaelen Vance (Axiom):** Kertas doa terlipat rapi dari catatan telemetri yang disensor, terselip di saku dalam jaket.
2. **Sera Kuroda (Axiom):** Lonceng paroki besi mungil terikat di tali sepatu kiri (hadiah selamat dari distrik bawah).
3. **Dr. Renji Takeda (Axiom):** Segel lilin merah tua (*cinnabar*) pada pengunci koper medisnya, peninggalan rekan klinik di wilayah Rite.
4. **Mira Solis (Axiom):** Balutan kain klinik berjahit benang merah dari Vespera pada lengan pelindung bengkelnya.
5. **Noel Axis (Axiom):** Simpul kain pelindung distrik pengungsi terikat di gagang tameng/ikat pinggang, dan bekas jahitan lencana pangkat yang dicopot di dada mantel.
6. **Lyra Ashford (Rite):** Pengukur tekanan kuningan buatan Directorate terpasang fungsional pada tongkat liturginya, ditambah **3 tahap visual *Vein Frost*** yang perlahan meningkat sepanjang cerita (Stage 1-3: halus di pergelangan; Stage 4-6: merambat ke punggung tangan; Stage 7-8: garis dingin terlihat di tulang selangka).
7. **Dante Vesper (Rite):** Catatan kalkulus halus tertulis di samping aksara tinta perkamennya dan pena berujung penggaris geser (*slide-rule stylus*).
8. **Isolde Cinder (Rite):** Liontin lempeng peringatan Pylon yang meleleh di leher; setelah Stage 2, menyimpan peluru rel Kaelen di ikat pinggang sebagai pengingat utang nyawa/duel.
9. **Malakor Veyne (Rite):** Buku catatan operasional Axiom berjilid kuningan terselip di sabuknya untuk mempelajari taktik musuh.
10. **Vespera Nyx (Rite):** Deretan ampul gelas surplus Directorate berlabel kode garis (*barcode*) yang diisi ulang dengan ramuan kliniknya.

### `LCP-03`: Visualisasi Korupsi Choir (*Standing Fracture*)
- **Usulan:** Musuh dan ruangan yang terkorupsi Choir tidak memancarkan api atau kabut merah menyala. Sebaliknya, mereka menampilkan **pita kaca tipis membeku di udara** (`#CFC6F0` bertepi `#382D54`) dan **cincin abu halus yang berhenti jatuh** di sekitar retakan, menegaskan konsep waktu yang terkunci dan terbelah.
- **Keterkaitan Canon:** Selaras penuh dengan definisi distorsi resonansi pada [enemies-and-bosses.md](../../../02-world-archive/enemies-and-bosses.md) dan [cosmology-and-crossphase.md](../../../02-world-archive/cosmology-and-crossphase.md).

### `LCP-04`: Rel SP Sempoa + Tasbih
- **Usulan:** Sumber daya *Skill Points* (`0-5 SP`) digambarkan sebagai 5 manik kuningan-kayu yang digeser pada satu batang ramping: sisi kiri dibingkai garis ukur vernier Axiom, sisi kanan dibingkai simpul ujung tali Rite.
- **Alasan Desain:** Mempertahankan mekanik persis `src/engine/` (`0..5 SP`), namun menggantikan 5 titik neon generik dengan benda yang hanya mungkin lahir di dunia *Aizn Zero: Crossphase*.
