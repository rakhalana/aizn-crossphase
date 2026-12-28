# Lokasi & Panggung 3D (`docs/world/locations.md`)

Dokumen ini mengunci geografi **New Meridian**, dua panggung hub (`C0` Title dan `C0b` Safehouse), serta seluruh **10 lokasi resmi Arc 1** (Stage 1 sampai Stage 10). Setiap arena 3D dibangun dari kit `InstancedMesh` ringan (`<= 18` draw calls per latar) agar total pertempuran tetap di bawah anggaran performa ([docs/tech/architecture.md](../tech/architecture.md)).

---

## 1. Geografi Kota New Meridian

New Meridian adalah kota pelabuhan vertikal yang dibangun mengelilingi kawah karantina **Sector Aizn-0** dan dibelah oleh **Kanal Cinder**:
- **Axiom Bank (Utara):** Viaduk mag-rail bertingkat, menara beton-porselen brutalis, dek pengujian balistik, dan tiga Pylon utara.
- **Rite Bank (Selatan):** Katedral batu basalt berpenyangga besi, ruang bawah tanah reliquary, galeri tua, dan tiga Pylon selatan.
- **Seam (Sabuk Perbatasan):** Dermaga feri, pasar malam, dinding 14.000 nama, depot trem tua, klinik warga, dan plaza Pylon yang menghadap kawah Aizn-0.

---

## 2. Panggung Hub (`C0` & `C0b`)

### `C0`: Cincin Waktu yang Pecah (Layar Judul)
- **Waktu & Cahaya:** Langit badai berkabut FBM terbelah diagonal antara teal pekat Axiom di kiri (`#0F2E36` / `#1F555E`) dan asap merah anggur gelap Rite di kanan (`#361322` / `#632135`), dengan sorotan kabut luka Seam (`#CFC6F0`) merembes miring dari celah Pylon 3.
- **Komposisi (Nol Karakter):**
  - Dua lapis siluet kota rendah setengah padam pasca sabotase (menara persegi Axiom kiri, katedral runcing & lengkung Rite kanan) dipisahkan kabut rendah kanal, tidak melewati tengah cincin.
  - Cincin portal 6 segmen (6 Pylon) berdiameter `~75%` tinggi layar dengan inti gerhana gelap (`#0B0B14`); 3 ruas kiri bergaya baja/vernier Axiom, 2 ruas kanan bergaya batu/perunggu retak Rite, dan ruas kanan atas (**Pylon 3**) hilang menjadi garis putus-putus redup beserta ujung patahan bergerigi.
  - Retakan diagonal bercabang warna Seam membelah cincin tanpa menutup huruf judul `AIZN ZERO / CROSSPHASE` (tipografi *Prasasti Retak / Time Shear*) di pusat gelap cincin.
  - `7` pecahan besar melayang (termasuk 1 pecahan kaca retak yang memantulkan siluet Pylon utuh) dan serpihan kecil `InstancedMesh` + abu/debu waktu.
- **Keadaan Progres:** Saat Arc 1 berjalan tampil `5` ruas + `1` ruas Pylon 3 hilang; setelah stage terakhir Arc 1 dirilis `contentGate` dan ditamatkan, tampil `6` ruas utuh ditambah `1` pecahan kecil ketujuh melayang diam di bawah cincin tanpa teks penjelasan.
- **Gerak & Interaksi:** Sisi Axiom *mendahului* (garis proyeksi muncul lebih dulu), sisi Rite *mengulang* (mundur dengan jejak samar), abu Rite berbalik gravitasi, detak macet mikro Pylon 3, paralaks halus pointer / napas sentuh; kondisi awal diam (`Tekan untuk mulai` / `Press to start`), intro `<= 4` detik sekali per sesi (ketuk kedua melewati), dan transisi masuk `~0,8` detik menembus celah Pylon 3 (menghormati `reduceFlash` dan `prefers-reduced-motion`). `[ADA: src/scene/title/, src/ui/screens/TitleScreen.tsx]`

### `C0b`: Safehouse - Depot Trem Kanal Cinder
- **Waktu & Cahaya:** Malam awal dengan lampu gantung tungsten hangat (`#E8B36B`), bayangan bata-kayu (`#2A2422`), lantai batu ber-rel trem (`#7A6A5B`), dan kabut dingin kanal di balik jendela lengkung tinggi.
- **Komposisi & Sudut Personal:**
  - Meja peta kayu tengah berisi cetak biru Axiom di atas perkamen Rite (`Kaelen`, `Noel`).
  - Sudut bengkel kiri ber-ragum & perkakas (`Sera`, `Mira`).
  - Sudut arsip kanan ber-rak buku, botol tinta, & pilar lilin (`Dante`, `Lyra`, `Isolde`, `Malakor`).
  - Ceruk apotek belakang ber-stoples kaca & tungku besi (`Renji`, `Vespera`).
- **Larangan:** Nol layar hologram neon futuristik di dalam depot tua.

---

## 3. Sepuluh Lokasi Kampanye Arc 1 (Nama Tunggal Resmi)

| Stage | Nama Lokasi Tunggal | Wilayah | Jam & Cuaca | Identitas Visual & Setpiece Kunci |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Axiom Yard** | Axiom Bank | `21.40`, gerimis malam | Dek pengujian balistik beton-porselen basah (`#CFCDC4`), marka oker pudar (`#D9A233`), karung pasir, rangka *rail gantry* bersuar kuning-tembaga (`#E58A3A`), gudang Pak Oren di tepi dek, jembatan rangka Kanal Cinder & siluet Pylon 3 gelap di latar. |
| **2** | **Jalur Dermaga Kanal Cinder** | Tepi Seam | `22.05`, gerimis & kabut tipis | Dermaga batu-baja basah dengan feri malam Ibu Maris terhenti di tengah air, deretan lampion pasar malam yang mati separuh, dinding 14.000 nama di tepi utara, lampu sirene berputar kontras dengan menara lonceng paroki di seberang. |
| **3** | **Plaza Dampening Pylon 3** | Seam | `22.40`, udara berat bergetar Geser | Lapangan lingkaran batu di kaki menara Pylon 3 yang gelap; retakan pucat `#CFC6F0` melayang diam di udara, barikade darurat paroki, sirkuit lonceng penahan di sisi selatan, dan siluet Klinik Seam di gang belakang. |
| **4** | **Mag-Rail Conduit 09** | Axiom Bank | `00.15`, mendung tinggi berangin | Jembatan viaduk barang berjalur rel ganda di ketinggian, pelengkung kabel berpercik busur teal-amber, awan rendah bergerak cepat di bawah lantai dek, kotak pengalih daya yang dimodifikasi paksa. |
| **5** | **Salt-Rune Vault** | Rite Bank | `02.10`, ruang bawah tanah lembap | Ruang arsip basalt di bawah Katedral St. Jude bertatahkan cincin perunggu-merah, deretan pilar reliquary besi, bandul rantai gantung, pencahayaan tungku bara hangat, dan peti bersegel Synod yang dibongkar dari dalam. |
| **6** | **Iron Spire Bastion** | Axiom Bank | `04.30`, dini hari berkabut | Benteng kontrol heksagonal baja-batu pelindung gardu Pylon; sirip penstabil vertikal, gerbang blokade berperisai, tanda bahaya Divisi II, dan dinding samping yang jebol diterobos sarung tinju piston. |
| **7** | **Cursed Gallery of St. Ash** | Rite Bank | `07.15`, pagi kelabu berabu | Bekas museum-katedral yang dikarantina sejak Tahun 0; lantai marmer papan catur retak tertutup abu merah tipis, lengkung gotik miring, patung warga terkalsifikasi, kristal garam melayang pelan, dan jalur menuju klinik tersembunyi Vespera. |
| **8** | **Vector Convergence Plaza** | Seam | `11.40`, siang mendung pekat | Konkurs kereta sipil luas menghadap dinding ledak raksasa Sector Aizn-0; Kereta Evakuasi 7 bersiap berangkat di peron samping, gerbang bundar raksasa di belakang membocorkan cahaya celah `#CFC6F0`. |
| **9** | **Twin Theorem Collider Bridge** | Seam | `15.20`, sore berawan badai | Landasan logam panjang melintasi jurang luar Aizn-0 di bawah dua cincin akselerator raksasa miring yang berputar berlawanan (satu cincin heksagonal Axiom, satu cincin astrolab Rite), lengkap dengan ruang kendali pemutus manual Tahun 0. |
| **10** | **Meridian Sanctum** | Sector Aizn-0 | `19.30` -> Fajar `06.00` | Lantai obsidian terbelah di pusat kawah Tahun 0 dengan reruntuhan batu melayang, petir beku, dan dua relai kembar mengapit inti Konvergensi; penutup beralih ke dermaga pagi Kanal Cinder berkabut cerah. |
