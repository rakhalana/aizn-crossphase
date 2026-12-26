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
3. **Outer Layer:** Jubah pendek satu-bahu warna anggur-gelap (`#3B2A3A`) dengan lapisan dalam teal-slate (`#44635C`) dan jumbai perunggu di tepi bawah (`VRM SpringBone`).
4. **Motif Faksi Lawan (`LCP-02` Disetujui):** **Catatan kalkulus halus tertulis di samping aksara perkamen** pada gulungan saku rompi + **pena stylus berujung penggaris geser (*slide-rule stylus*)** khas rekayasa Axiom di tangan kanannya.
5. **Aksesori Fungsional & Jejak Pemakaian:**
   - Buku catatan saku berantai perunggu tergantung di sisi kanan ikat pinggang.
   - 4 botol kecil tinta raksa-cinnabar terpasang rapi di selempang kulit dada.
   - *Surface Wear:* Noda tinta gelap samar di ujung jari telunjuk dan tengah kanan, serta sudut kertas perkamen yang terlipat keluar dari saku rompi.

---

## 4. Spesifikasi Rambut, Mata, & Material 3D (Route C: VRoid + Blender)

- **Rambut (4 Kelompok Helai):** Rambut acak-teratur di bagian puncak, poni miring panjang menyapu tipis atas alis kiri, kunci samping lembut, dan kuncir rendah longgar di tengkuk (`3-bone SpringBone`).
- **Mata (3 Lapis):** Kelopak atas rileks turun (`half-lidded` alami), iris `#44635C` -> `#6FB8A6` ke tepi bawah perunggu hangat `#D6B577`, *catchlight* sabit tipis.
- **Pembagian Material & Anggaran Segitiga (`REQ-MDL-003` Balanced):**
  - Target total: `<= 8.500` tris (batas keras `<= 10.000` tris termasuk astrolab dan stylus).
  - Rute material: `Face`, `Eye`, `Hair`, `Body_Cloth` (jubah satu-bahu + rompi + kemeja), `Acc_Metal` (MatCap *Aged Bronze* 35% blend pada astrolab & rantai), `Glass_Vials` (kaca transparan botol tinta, `outline = 0`).
  - Pengaturan *SpringBone* wajib: ujung jubah satu-bahu kiri memiliki 2 rantai tulang independen agar berkibar elegan mengikuti gerakan tangan tanpa melintasi torso.

---

## 5. Senjata (`LeftHand` + `OrbitDummy` & `RightHand`)

- **Nama:** *Quicksilver Astrolabe & Slide-Rule Stylus* (diameter `0.42 m`, anggaran `<= 680` tris total).
- **Konstruksi:** Dua cincin gimbal perunggu berukir garis derajat dan persamaan diferensial halus yang berputar tenang di atas telapak kiri (`OrbitDummy`), dipadukan pena stylus perunggu ramping di jari kanan untuk menggores jejak tinta ke udara.

---

## 6. Ekspresi (14 VRM Blendshape) & Repertoar Gestur

- **14 Ekspresi Wajib:** `neutral`, `happy`, `angry`, `sad`, `relaxed`, `surprised`, `blink`, `blinkLeft`, `blinkRight`, `aa`, `ih`, `ou`, `ee`, `oh`.
- **Ekspresi Khas (`amused_smirk`):** Satu alis terangkat halus, senyum miring jenaka dengan kelopak rileks.
- **Idle Cutscene:** Bahu kiri sedikit maju, tangan kanan menopang dagu santai atau memutar stylus perlahan.
- **2 Gestur Bicara Khas:** (1) Mengangkat bahu lebar dengan kedua telapak terbuka saat meredakan argumen; (2) Mengayunkan stylus di udara seakan menggambar diagram koordinat.
- **Arah Ultimate Cut-In (`Astra Convergence`):** Pengambilan dekat mata *half-lidded* di balik putaran cincin perunggu astrolab, diikuti sapuan tinta gelap-teal yang mekar menjadi jaring koordinat Rite di seluruh lantai arena.
