# Lembar Desain Karakter: Lyra Ashford (`lyra`)

- **Faksi / Domain / Role:** Crimson Rite (Order of Sanctuary Wardens, St. Jude) | `Arcane` | `Warden`
- **Usia / Status Kampanye:** 22 tahun | Karakter Awal (Stage 1)
- **Konsep Referensi (*REFERENCE ONLY - `V7`*):** [lyra-turnaround-ref.jpg](./concepts/lyra-turnaround-ref.jpg)
- **Rujukan Canon:** [character-profiles-rite.md](../../03-character-dossiers/character-profiles-rite.md) & [lore-change-proposals.md](../10-visual-compendium/lore-change-proposals.md) (`LCP-02` Disetujui)

---

## 1. Proporsi, Postur, & Bahasa Tubuh

- **Tinggi & Proporsi:** `168 cm`, skala anime anggun `7.2` kepala, bahu tegak tenang, siluet melebar halus ke bawah menyerupai lonceng katedral.
- **Siluet Pengait (`64px` Hitam Solid):** Kerudung liturgis setengah bahu berbingkai lengkung + mantel berpinggang pas dengan rok lipit panjang + tongkat tinggi *Crozier of the Salt Bell* (`1.85 m`) berujung cincin halo yang melampaui tinggi kepala.
- **Kebiasaan Tubuh & Identitas:** Penjaga suaka berempati kuat namun keras kepala melindungi pengungsi. Tanpa sadar ia sering menggenggam pergelangan tangan kirinya untuk menyembunyikan kalsifikasi *Vein Frost* dari rekan-rekannya.

---

## 2. Palet Terkunci (`palette.json -> characters.lyra`)

| Slot Warna | Hex Resmi | Fungsi Material & Permukaan |
| :--- | :---: | :--- |
| **Base (Identitas Lineup)** | `#DFC592` | Mantel liturgis sampanye-gading hangat (terpisah `ΔE00 = 16.89` dari putih Sera `#EDEBE4` dan `> 22` dari tembaga-mustard Mira `#C27B24`). |
| **Secondary** | `#7A2430` | Rok lipit panjang wol oxblood dan lis tepi kerudung liturgis. |
| **Accent** | `#B8934A` | Sulaman kerah perunggu tua, bros Segel St. Jude, dan rangka cincin *Crozier*. |
| **Shadow Hue** | `#8A6A78` | Bayangan cel-shading mawar-plum hangat pada kain gading dan wol. |
| **Outline** | `#2A1A1E` | Garis tepi cokelat-plum hangat (bukan hitam keras). |
| **Hair (Base -> Tip)** | `#EBD9A8` -> `#C9964A` | Pirang-sampanye lembut memudar hangat ke ujung emas madu. |
| **Eye** | `#A83A3E` | Iris merah-delima hangat dengan pendar bawah perunggu lembut. |

---

## 3. Kostum 3 Lapis, Motif Faksi Lawan, & Detail Pemakaian

1. **Base Layer:** Tunik dalam panjang warna tinta indigo (`#1B1830`) berlengan panjang rapat yang menutupi lengan kiri.
2. **Mid Layer:** Rok lipit panjang warna oxblood (`#7A2430`) bersulam garis perunggu tua di tepi bawah + sepatu bot kulit gelap bergesper besi.
3. **Outer Layer:** Mantel liturgis berpinggang pas warna sampanye-gading (`#DFC592`) dengan ekor mantel terbelah di belakang agar langkah kaki bebas + kerudung pendek setengah bahu berpinggiran oxblood (`VRM SpringBone`).
4. **Motif Faksi Lawan (`LCP-02` Disetujui):** **Pengukur tekanan kuningan buatan Axiom Directorate** terpasang fungsional pada batang atas tongkat *Crozier*-nya (dipakai memantau lonjakan anomali di klinik pengungsi).
5. **Progresi Visual 3 Tahap *Vein Frost* (`LCP-02` Disetujui):**
   - *Stage 1-3 (Vertical Slice):* Endapan garis kristal garam putih halus baru terlihat sedikit di tepi manset sarung tangan kiri.
   - *Stage 4-6:* Pola kristal garam merambat ke punggung tangan kiri saat beban perisai meningkat.
   - *Stage 7-8:* Garis dingin tipis terlihat samar di tulang selangka kiri (didukung variasi tekstur/overlay lengan di Tahap 5).
6. **Aksesori Fungsional & Jejak Pemakaian:** Bros perunggu Segel St. Jude di dada, kantong kulit kecil garam bersih di pinggang, dan debu garam putih tipis di keliman bawah rok oxblood.

---

## 4. Spesifikasi Rambut, Mata, & Material 3D (Route C: VRoid + Blender)

- **Rambut (4 Kelompok Helai):** Satu kepangan panjang jatuh ke punggung bawah (`4-bone SpringBone`), 2 helai samping lembut membingkai pipi di bawah kerudung, poni tengah terbelah halus, dan penutup atas menyatu rapi dengan kerudung tanpa *clipping*.
- **Mata (3 Lapis):** Gradien atas `#7A2430` -> `#A83A3E` ke tepi bawah emas hangat `#D6B577`, *catchlight* bulat kembar lembut.
- **Pembagian Material & Anggaran Segitiga (`REQ-MDL-003` Balanced):**
  - Target total: `<= 8.500` tris (batas keras `<= 10.000` tris termasuk *Crozier*).
  - Rute material: `Face`, `Eye`, `Hair`, `Body_Cloth` (mantel gading + rok wol oxblood + kerudung, ramp 3-step hangat `#8A6A78`), `Acc_Metal` (MatCap *Aged Bronze* 35% blend), `Crystal_Prism` (prisma garam merah di tengah halo, Fresnel tanpa outline).
  - Pengaturan *SpringBone* wajib: collider kapsul pada paha kiri/kanan dan punggung agar ekor mantel dan rok lipit tidak menembus tungkai saat berjalan.

---

## 5. Senjata (`RightHand` Bone)

- **Nama:** *Crozier of the Salt Bell* (`1.85 m`, anggaran `<= 720` tris).
- **Konstruksi:** Batang besi gelap dan kuningan tua dengan pengukur tekanan Axiom terpasang pada sambungan leher batang, puncak cincin halo terbuka melengkung, serta prisma kristal garam merah tergantung di tengah dengan rantai kecil (*SpringBone* 2 tulang).

---

## 6. Ekspresi (14 VRM Blendshape) & Repertoar Gestur

- **14 Ekspresi Wajib:** `neutral`, `happy`, `angry`, `sad`, `relaxed`, `surprised`, `blink`, `blinkLeft`, `blinkRight`, `aa`, `ih`, `ou`, `ee`, `oh`.
- **Ekspresi Khas (`gentle_resolve`):** Alis teguh sedikit merapat namun kelopak bawah lembut penuh empati.
- **Idle Cutscene:** Kedua tangan menyatu tenang di depan pinggang atau tangan kanan memegangi lengan kiri dengan halus.
- **2 Gestur Bicara Khas:** (1) Meletakkan telapak kanan di dada saat meyakinkan lawan bicara; (2) Mengangkat telapak terbuka menengahi ketegangan antara Kaelen dan Isolde/Dante.
- **Arah Ultimate Cut-In (`Cathedral of Salt`):** Kamera mendongak lembut membingkai wajah Lyra di dalam lengkung cincin halo *Crozier*, busur astrolab perunggu berputar tenang sebelum tongkat dihentakkan mencetak mandala garam ke lantai.
