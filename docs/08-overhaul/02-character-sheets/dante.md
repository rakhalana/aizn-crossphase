# Lembar Desain Karakter: Dante Vesper (`dante`)

- **Faksi / Domain / Role:** Crimson Rite (Astrolabe Scriptorium, Senior Field Transcriber) | `Phase` | `Tactician`
- **Usia / Status Kampanye:** 26 tahun | Karakter Awal (Stage 1)
- **Konsep Referensi (*REFERENCE ONLY - `V7`*):** [dante-turnaround-ref.jpg](./concepts/dante-turnaround-ref.jpg)
- **Rujukan Canon:** [character-profiles-rite.md](../../03-character-dossiers/character-profiles-rite.md) & [lore-change-proposals.md](../10-visual-compendium/lore-change-proposals.md) (`LCP-02` Disetujui)

---

## 1. Proporsi, Postur, & Bahasa Tubuh

- **Tinggi & Proporsi:** `177 cm`, skala anime ramping elegan `7.4` kepala, bahu rileks asimetris dengan tumpuan berat santai di satu pinggul.
- **Siluet Pengait (`64px` Hitam Solid):** Jubah pendek Scriptorium tersampir **hanya di bahu kiri** (garis diagonal tajam yang langsung terpisah dari mantel penuh Kaelen) + dua cincin *Quicksilver Astrolabe* mengambang di atas telapak kiri + kuncir rambut rendah di tengkuk.
- **Kebiasaan Tubuh & Identitas:** Pengarsip jenaka dan diplomatis yang diam-diam menyelundupkan catatan pra-ruptur. Ia memutar pena stylus di sela jari kanan saat menganalisis krisis agar rekan-rekannya tetap tenang.

---

## 2. Palet Terkunci (`palette.json -> characters.dante`)

| Slot Warna | Hex Resmi | Fungsi Material & Permukaan |
| :--- | :---: | :--- |
| **Base (Identitas Lineup)** | `#44635C` | Lapisan dalam jubah, pipa kerah, dan tinta alkimia teal-slate (memisahkan identitas Dante dari plum Vespera `#493058`). |
| **Secondary** | `#3B2A3A` | Jubah satu-bahu wol anggur-gelap Scriptorium dan rompi pas badan. |
| **Accent** | `#B28A45` | Cincin gimbal astrolab perunggu tua, kancing rompi ganda, dan ujung stylus. |
| **Shadow Hue** | `#4A3452` | Bayangan cel-shading ungu-tinta hangat pada kain dan kemeja gading. |
| **Outline** | `#150F13` | Garis tepi tinta gelap hangat (`0.4x` pada kulit `#4A2B2B`). |
| **Hair (Base -> Tip)** | `#1D1519` -> `#7C2A3A` | Hitam-anggur gelap berujung kilau merah-anggur samar. |
| **Eye** | `#6FB8A6` | Iris hijau-teal pucat (*half-lidded*) penuh ketenangan tajam. |

---

## 3. Kostum 3 Lapis, Motif Faksi Lawan, & Detail Pemakaian

1. **Base Layer:** Kemeja putih gading bersih (`#EFE8DA`) dengan kedua lengan digulung rapi hingga bawah siku + sarung tangan setengah-jari hitam di tangan kanan (tangan penulis tinta).
2. **Mid Layer:** Rompi pas badan gelap (`#1B1830` / `#3B2A3A`) berkancing perunggu ganda + selempang kulit diagonal menyilang dada memuat **4 vial tinta kaca** + celana bahan gelap potongan rapi.
3. **Outer Layer:** Jubah pendek satu-bahu warna anggur-gelap (`#3B2A3A`) dengan lapisan dalam teal-slate (`#44635C`) dan jumbai perunggu di tepi bawah (tulang sekunder pada rig 32 tulang).
4. **Motif Faksi Lawan (`LCP-02` Disetujui):** **Catatan kalkulus halus tertulis di samping aksara perkamen** pada gulungan saku rompi + **pena stylus berujung penggaris geser (*slide-rule stylus*)** khas rekayasa Axiom di tangan kanannya.
5. **Aksesori Fungsional & Jejak Pemakaian:**
   - Buku catatan saku berantai perunggu tergantung di sisi kanan ikat pinggang.
   - 4 botol kecil tinta raksa-cinnabar terpasang rapi di selempang kulit dada.
   - *Surface Wear:* Noda tinta gelap samar di ujung jari telunjuk dan tengah kanan, serta sudut kertas perkamen yang terlipat keluar dari saku rompi.

---

## 4. Spesifikasi Rambut, Mata, & Material 3D (Standar Blocky-Stylized v2.4)

- **Rambut (5-7 Gumpalan Tapered):** Puncak acak-teratur, poni miring panjang terpisah dalam gumpalan jelas menyapu atas alis kiri (nol tepi helm), kunci samping lembut, dan kuncir rendah longgar di tengkuk bertulang sekunder. Telinga menempel rapi ke kepala.
- **Mata & Wajah (Atlas UV `1024x512`):** Kelopak atas rileks turun (`half-lidded` alami), iris `#44635C` -> `#6FB8A6` ke tepi bawah perunggu hangat `#D6B577`, *catchlight* sabit tipis (diperbesar di `iconMode` untuk potret `64x64`).
- **Pembagian Material & Anggaran Draw Call (`06-character-standard-v24.md`):**
  - Target total: `<= 12` draw calls (`10-11` DC target) pada `Shared Blocky Rig Kit` (`32` tulang).
  - Kelas material: `Skin` (key light studio hangat), `FaceOverlay` (UV 8 ekspresi), `Hair`, `Cloth`, `Metal`, `Glass_Vials` (`outline = 0`). Ujung jubah satu-bahu kiri berkibar bebas tanpa menembus torso.

---

## 5. Senjata (`LeftHand` + `OrbitDummy` & `RightHand` Berartikulasi)

- **Nama:** *Quicksilver Astrolabe & Slide-Rule Stylus* (diameter `0.42 m`).
- **Konstruksi:** Dua cincin gimbal perunggu berukir skala derajat berputar di atas telapak kiri (`OrbitDummy`), dipadukan pena stylus perunggu yang digenggam pas jari kanan untuk menggores jejak tinta ke udara.

---

## 6. Atlas 8 Ekspresi UV & Repertoar Aksi v2.4

- **8 Ekspresi UV Wajib:** `neutral` (*half-lidded* santai), `blink`, `determined`, `smirk` (senyum miring jenaka ciri khas Dante), `shout` (kotak bergigi, bukan tertawa), `focused` (mata jauh lebih sipit), `shocked` (kontur tipis terbuka), `relaxed`.
- **Idle & Gestur:** Tumpuan santai di satu pinggul (nol A-pose), memutar stylus di jari kanan, atau mengangkat bahu lebar meredakan argumen.
- **Skill Biasa:** 1 kamera gameplay kontinu + sapuan koordinat tinta di lantai + hit-stop `0.08s` + enemy stagger.
- **Ultimate (*Astra Convergence*):** Cut-In 4-lapis frame-breakout (`6` frame hidup, cincin astrolab miring diagonal + jubah berkibar) -> Zoom-Lock retikel astrolab `196px` + jeda `0.05s` + zoom `2.95x` + kilatan lembut `2-3` frame -> Domain Shift jaring koordinat tinta + close-up mata & astrolab + ledakan akumulatif.
