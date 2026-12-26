# Lokasi `C0b`: Seam Safehouse - Cinder Canal Tram Depot (Pre-Battle Prep Hub)

- **Fungsi:** Hub persiapan 3D penuh menggantikan layar kotak 2D `PreBattlePrepScreen`.
- **Konsep Referensi (*REFERENCE ONLY*):** [keypaint-C0b-seam-safehouse-ref.jpg](../concepts/keypaint-C0b-seam-safehouse-ref.jpg)
- **Status Lore:** Diusulkan sebagai lokasi markas netral baru dalam [lore-change-proposals.md](../lore-change-proposals.md) (`LCP-01`) karena lokasi pertemuan bersama regu campuran belum diberi ruang fisik spesifik di arsip lama.

---

## 1. Waktu, Pencahayaan Termotivasi, & Palet

- **Waktu:** Malam awal (*Warm Tungsten Interior Evening*) dengan kabut senja dingin di luar jendela lengkung kanal.
- **Sumber Cahaya Termotivasi:**
  1. **Lampu Gantung Tungsten (`Key`):** 3 kap lampu industri gantung memancarkan cahaya emas hangat (`#E8B36B`) di atas meja peta tengah, meja bengkel, dan meja arsip.
  2. **Lilin & Tungku Kecil (`Accent`):** Nyala lilin di samping pilar batu dan bara tungku besi di ceruk belakang memberikan gradasi hangat lembut tanpa *bloom* berlebih.
  3. **Cahaya Jendela Kanal (`Rim / Fill`):** Biru-kelabu kabut senja masuk melalui deretan jendela lengkung tinggi di dinding kanan, memberi kontras suhu dingin pada bahu karakter.
- **Skema 4 Warna Resmi (`palette.json -> locations.C0b_seam_safehouse`):**
  - Bayangan bata & kayu tua: `#2A2422`
  - Kolam lampu tungsten hangat: `#E8B36B`
  - Batu lantai & kayu meja kerja: `#7A6A5B`
  - Kertas cetak biru & kain gading: `#E9E7DF`

---

## 2. Komposisi 3 Lapis Kedalaman & Sudut Personal Karakter

1. **Lapis Depan (*Foreground*):** Meja peta taktis kayu berat di tengah ruangan berisi cetak biru kanal, penggaris segitiga, jangka kuningan, dan gulungan perkamen (zona **Kaelen** & **Noel**); lantai batu terbelah rel trem baja tertanam rata.
2. **Lapis Tengah (*Midground*):**
   - **Sudut Kiri (Bengkel):** Meja besi ber-ragum, kunci pas gantung, dan sarung tangan mekanik (zona **Mira** & **Sera**).
   - **Sudut Kanan (Arsip & Pilar):** Meja baca kayu bertumpuk buku dijilid, botol tinta, dan lampu meja kuningan (zona **Dante** & **Malakor**); di sisi pilar batu tersusun lipatan kain gading bersih dan deretan lilin tenang (zona **Lyra** & **Isolde**).
3. **Lapis Belakang (*Background*):** Ceruk lengkung bata berisi rak apotek dengan stoples gelas, ikatan herbal kering, dan tungku besi hangat (zona **Dr. Renji** & **Vespera**); jendela lengkung tinggi menghadap pantulan lampu kanal di kejauhan.

---

## 3. Tengara Utama, Material Lantai, & Atmosfer

- **Setpiece Tengara:** Rangka atap kuda-kuda baja paku keling dengan katrol rantai gantung dan **meja peta dua-faksi** di tengah ruangan yang menggabungkan cetak biru teknis Axiom di atas lembaran perkamen Rite.
- **Material Lantai (Menyatu dengan Dunia):** Batu ubin bengkel usang, jalur rel trem besi tertanam penuh, dan papan kayu hangat di bawah meja peta (tanpa tepi lantai terputus).
- **Gerak Ambien:** Api tungku dan nyala lilin bergetar tenang, debu halus menari pelan di dalam kerucut cahaya lampu gantung, tirai air hujan ringan tipis di luar kaca jendela.
- **Partikel:** `12-16` butiran debu hangat hanya di dalam kerucut cahaya lampu tungsten.

---

## 4. Titik Blocking Kamera & Hubungan Waktu Axiom-Rite

- **Titik Blocking Kamera (`>= 4`):**
  1. `B0b_OverviewMap`: Kamera serong lebar dari dekat pintu masuk, membingkai meja peta dan 4 anggota regu aktif yang berdiri santai di posisi masing-masing.
  2. `B0b_FocusAxiomBench`: Kamera meluncur ke sudut bengkel/meja peta (`Kaelen`, `Sera`, `Mira`, `Noel`) saat pemain mengklik kartu karakter Axiom di dok bawah.
  3. `B0b_FocusRiteArchive`: Kamera meluncur ke meja arsip & pilar lilin (`Lyra`, `Dante`, `Isolde`, `Malakor`) saat pemain memilih karakter Rite.
  4. `B0b_FocusApothecary`: Kamera meluncur ke ceruk rak stoples belakang (`Renji`, `Vespera`) dengan pembingkaian hangat.
- **Hubungan Dua Dialek:** Bangunan depot tua sebelum perpecahan kota menjadi tempat barang teknik (jangka, cetak biru, perkakas) berbagi meja secara tenang dengan benda liturgi (lilin, perkamen, segel, ramuan), menegaskan koalisi rapuh di atas batas kota.
- **Suasana Audio:** Dengkuran pelan tungku api, bunyi air kanal di luar jendela, detak jam dinding mekanik yang tenang, dan sesekali lembaran kertas dibalik saat pemain mengganti karakter.
- **Daftar Larangan:** Nol monitor hologram futuristik di dalam depot, nol rak senjata bercahaya biru-ungu, nol tekstur dinding datar polos tanpa bata/pilar, nol kartu UI yang menutupi wajah karakter saat kamera fokus.
