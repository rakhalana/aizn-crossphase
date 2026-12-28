# Lembar Desain Karakter: Kaelen Vance (`kaelen`)

- **Faksi / Domain / Role:** Axiom Directorate (Division I Squad Lead) | `Kinetic` | `Striker`
- **Usia / Status Kampanye:** 23 tahun | Karakter Awal (Stage 1)
- **Konsep Referensi (*REFERENCE ONLY - `V7`*):** [kaelen-turnaround-ref.jpg](./concepts/kaelen-turnaround-ref.jpg)
- **Rujukan Canon:** [character-profiles-axiom.md](../../03-character-dossiers/character-profiles-axiom.md) & [lore-change-proposals.md](../10-visual-compendium/lore-change-proposals.md) (`LCP-02` Disetujui)

---

## 1. Proporsi, Postur, & Bahasa Tubuh

- **Tinggi & Proporsi:** `179 cm`, skala anime realistis `7.4` kepala, bahu tegap ramping, pinggang bersih, tungkai atletis.
- **Siluet Pengait (`64px` Hitam Solid):** Mantel parit asimetris terbuka di pinggang dengan *capelet* bahu kanan + laras panjang *Type-07 Folding Coil-Carbine* memotong diagonal tubuh + jambul rambut miring ke kanan.
- **Kebiasaan Tubuh & Identitas:** Komandan lapangan analitis yang menyembunyikan rasa bersalah penyintas di balik kalkulasi cepat. Saat berpikir, ibu jari kanannya memutar peluru rel kuningan rendah di antara buku jari dan kepalanya miring `4-6` derajat ke kiri.

---

## 2. Palet Terkunci (`palette.json -> characters.kaelen`)

| Slot Warna | Hex Resmi | Fungsi Material & Permukaan |
| :--- | :---: | :--- |
| **Base (Identitas Lineup)** | `#2D4668` | Mantel parit Divisi I kobalt-grafit matte (terpisah `ΔE00 = 20.14` dari Malakor `#17151A` dan `16.63` dari Vespera `#493058`). |
| **Secondary** | `#E6E4DC` | Rompi taktis porselen berleher tinggi dan pita stensil kalibrasi tipis. |
| **Accent** | `#C98B3A` | Gesper kuningan tua, klip pengukur telinga, dan selongsong peluru rel. |
| **Shadow Hue** | `#4A5A78` | Bayangan cel-shading dingin kain dan logam (nol abu-abu mati). |
| **Outline** | `#14181F` | Garis tepi arang dingin (`1.0x` kain/logam, `0.4x` kulit dengan `#4A2B2B`). |
| **Hair (Base -> Tip)** | `#C9CED2` -> `#8FC3D6` | Perak-abu dingin di pangkal memudar halus ke ujung biru-es pucat. |
| **Eye** | `#5E8FA6` | Iris baja-biru gradien vertikal dengan pantulan persegi tipis ala lensa instrumen. |

---

## 3. Kostum 3 Lapis, Motif Faksi Lawan, & Detail Pemakaian

1. **Base Layer:** Kemeja kompresi grafit gelap berlengan pas + rompi taktis porselen matte (`#E6E4DC`) berkerah tegak melindungi tulang selangka.
2. **Mid Layer:** Harness selempang kulit gelap di dada kiri memuat 3 slot peluru rel kuningan + sabuk utilitas pengait kunci kalibrasi + celana tempur gelap berlipit lutut ergonomis.
3. **Outer Layer:** Mantel parit Divisi I potongan asimetris (`#2D4668`) terbuka di bawah pinggang, *capelet* pendek khusus bahu kanan dengan garis stensil vernier tipis, dan belahan ekor mantel kembar di belakang (tulang sekunder `coatTailL/R` pada rig 32 tulang).
4. **Motif Faksi Lawan (`LCP-02` Disetujui):** **Kertas doa terlipat rapi dari catatan telemetri yang disensor**, terselip di saku dalam dada kiri jaket dengan sudut perkamen gading yang terlihat tipis dekat kancing kerah (kontras halus kertas liturgis di atas seragam sains).
5. **Aksesori Fungsional & Jejak Pemakaian:**
   - Klip telinga *Cortical Slide-Rule* logam-kuningan di telinga kiri.
   - Sarung tangan *recoil* tanpa jari berlapis pelat punggung tangan.
   - Dua peluru rel kuningan yang melayang rendah di dekat pergelangan kanan saat *idle* tempur.
   - *Surface Wear:* Noda hangus jelaga halus di manset lengan kanan akibat tembakan rel berulang, dan goresan cat tipis pada ujung pelat bahu kanan.

---

## 4. Spesifikasi Rambut, Mata, & Material 3D (Standar Blocky-Stylized v2.4 - Terverifikasi)

- **Rambut (5-7 Gumpalan Tapered):** Dasar potong rapi tengkuk, beberapa gumpalan poni tajam terpisah menyapu kanan membingkai alis (nol tepi bergerigi helm), 2 kunci samping rahang, dan jambul belakang atas bertulang sekunder. Telinga dimajukan sedikit dan menempel rapi ke kepala.
- **Mata & Wajah (Atlas UV `1024x512`):** Gradien atas-ke-bawah `#3B5E75` -> `#5E8FA6`, cincin pupil poligonal samar, dan *catchlight* persegi panjang tipis (diperbesar pada `iconMode` untuk potret `64x64`).
- **Pembagian Material & Anggaran Draw Call (`06-character-standard-v24.md`):**
  - Target total: `<= 12` draw calls (**terverifikasi `10` DC** di `?proto=blocky`, `60 FPS avg` mobile `844x390`).
  - Kelas material: `Skin` (key light studio hangat `RGB ~221, 204, 189`, rim teal hanya di tepi), `FaceOverlay` (UV 8 ekspresi), `Hair`, `Cloth`, `Metal`, `Weapon`, `Emissive`, dan `Outline` (`0.0` pada mata/lensa, `0.4` kulit, `1.0` mantel luar).

---

## 5. Senjata (`RightHand` + `LeftHand` Grip Berartikulasi)

- **Nama:** *Type-07 Folding Coil-Carbine* (`1.15 m`, jari tangan berartikulasi menempel pas di gagang dan pengaman laras).
- **Konstruksi:** Laras rel kembar terbelah dengan celah penghantar tipis (`#8FC3D6`, menyala saat membidik/charging), popor rangka lipat grafit, tuas kokang mekanis, dan dial jarak kuningan di sisi kiri.

---

## 6. Atlas 8 Ekspresi UV & Repertoar Aksi v2.4

- **8 Ekspresi UV Wajib:** `neutral`, `blink`, `determined`, `smirk`, `shout` (mulut kotak bersudut turun dengan gigi atas-bawah, bukan tertawa), `focused` (mata jauh lebih sipit & alis rendah merapat), `shocked` (garis luar mata tipis terbuka, bukan kacamata), `relaxed`.
- **Idle & Gestur:** Kuda-kuda siaga analitis (nol A-pose), ibu jari memutar peluru kuningan, dan klip telinga saat meralat hitungan.
- **Skill (*Rail Trajectory*):** 1 kamera gameplay kontinu + muzzle flash 3D + hentakan senjata/badan + hit-stop `0.08s` + enemy stagger.
- **Ultimate (*Zero-Point Railgun*):** Cut-In 4-lapis frame-breakout (`6` frame hidup, senjata diagonal) -> Zoom-Lock retikel `196px` + jeda `0.05s` + zoom `2.95x` + kilatan teal `2-3` frame -> Domain Shift close-up (mata + inti senjata bersamaan) -> menarik tuas kokang -> tembakan multi-hit dengan **Total Damage akumulatif**.
