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
3. **Outer Layer:** Mantel parit Divisi I potongan asimetris (`#2D4668`) terbuka di bawah pinggang, *capelet* pendek khusus bahu kanan dengan garis stensil vernier tipis, dan belahan ekor mantel kembar di belakang (`VRM SpringBone`).
4. **Motif Faksi Lawan (`LCP-02` Disetujui):** **Kertas doa terlipat rapi dari catatan telemetri yang disensor**, terselip di saku dalam dada kiri jaket dengan sudut perkamen gading yang terlihat tipis dekat kancing kerah (kontras halus kertas liturgis di atas seragam sains).
5. **Aksesori Fungsional & Jejak Pemakaian:**
   - Klip telinga *Cortical Slide-Rule* logam-kuningan di telinga kiri.
   - Sarung tangan *recoil* tanpa jari berlapis pelat punggung tangan.
   - Dua peluru rel kuningan yang melayang rendah di dekat pergelangan kanan saat *idle* tempur.
   - *Surface Wear:* Noda hangus jelaga halus di manset lengan kanan akibat tembakan rel berulang, dan goresan cat tipis pada ujung pelat bahu kanan.

---

## 4. Spesifikasi Rambut, Mata, & Material 3D (Route C: VRoid + Blender)

- **Rambut (4 Kelompok Helai):** Dasar potong rapi tengkuk, 3 helai poni tajam miring kanan membingkai alis, 2 kunci samping rahang, dan 1 jambul belakang atas dengan rantai *SpringBone* (`3` tulang per jumbai utama). Sorotan *Angel Ring* melengkung horizontal di atas mahkota.
- **Mata (3 Lapis):** Gradien atas-ke-bawah `#3B5E75` -> `#5E8FA6`, cincin pupil poligonal samar, dan *catchlight* persegi panjang tipis (`Eye` / `Brow` tanpa *self-shadow*).
- **Pembagian Material & Anggaran Segitiga (`REQ-MDL-003` Balanced):**
  - Target total: `<= 8.500` tris (batas keras `<= 10.000` tris termasuk senjata).
  - Rute material: `Face` (normal dipandu tulang `Head`), `Eye`, `Hair`, `Body_Cloth` (mantel + rompi, ramp 3-step dingin), `Acc_Metal` (MatCap *Brushed Steel* 35% blend + kuningan).
  - Bake wajib di Blender: atribut `_SMOOTH_NORMAL` dan mask ketebalan outline di `vertexColor.a` (`0.0` pada mata/lensa, `0.4` kulit, `1.0` mantel luar).

---

## 5. Senjata (`RightHand` Bone)

- **Nama:** *Type-07 Folding Coil-Carbine* (`1.15 m`, anggaran `<= 750` tris).
- **Konstruksi:** Laras rel kembar terbelah dengan celah penghantar tipis (`#8FC3D6`, hanya menyala tenang saat membidik/menembak), popor rangka lipat grafit, dan dial jarak kuningan mekanis di sisi kiri penerima.

---

## 6. Ekspresi (14 VRM Blendshape) & Repertoar Gestur

- **14 Ekspresi Wajib:** `neutral`, `happy`, `angry`, `sad`, `relaxed`, `surprised`, `blink`, `blinkLeft`, `blinkRight`, `aa`, `ih`, `ou`, `ee`, `oh`.
- **Ekspresi Khas (`squint_calculate`):** Kelopak mata menyipit tajam `35%`, alis kanan turun tipis, sudut bibir rata penuh fokus.
- **Idle Cutscene:** Tangan kiri di saku mantel, tangan kanan menggulir peluru kuningan di jari dengan bahu rileks namun waspada.
- **2 Gestur Bicara Khas:** (1) Menunjuk lurus dua jari seperti garis lintasan bidik; (2) Menyentuh klip telinga kiri singkat saat meralat hitungan rekan.
- **Arah Ultimate Cut-In (`Zero-Point Railgun`):** Tembakan profil samping 3/4 dengan garis kalibrasi vernier horisontal melintas mata, memasukkan peluru ke celah rel dengan bunyi klik logam tajam sebelum tembakan garis bersih.
