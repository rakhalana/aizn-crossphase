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
3. **Outer Layer:** Mantel liturgis berpinggang pas warna sampanye-gading (`#DFC592`) dengan ekor mantel terbelah di belakang agar langkah kaki bebas + kerudung pendek setengah bahu berpinggiran oxblood (tulang sekunder pada rig 32 tulang).
4. **Motif Faksi Lawan (`LCP-02` Disetujui):** **Pengukur tekanan kuningan buatan Axiom Directorate** terpasang fungsional pada batang atas tongkat *Crozier*-nya (dipakai memantau lonjakan anomali di klinik pengungsi).
5. **Progresi Visual 3 Tahap *Vein Frost* (`LCP-02` Disetujui):**
   - *Stage 1-3 (Vertical Slice):* Endapan garis kristal garam putih halus baru terlihat sedikit di tepi manset sarung tangan kiri.
   - *Stage 4-6:* Pola kristal garam merambat ke punggung tangan kiri saat beban perisai meningkat.
   - *Stage 7-8:* Garis dingin tipis terlihat samar di tulang selangka kiri (didukung variasi tekstur/overlay lengan di Tahap 5).
6. **Aksesori Fungsional & Jejak Pemakaian:** Bros perunggu Segel St. Jude di dada, kantong kulit kecil garam bersih di pinggang, dan debu garam putih tipis di keliman bawah rok oxblood.

---

## 4. Spesifikasi Rambut, Mata, & Material 3D (Standar Blocky-Stylized v2.4)

- **Rambut (5-7 Gumpalan Tapered):** Satu kepangan panjang punggung bertulang sekunder, 2 gumpalan samping lembut membingkai pipi di bawah kerudung, dan poni tengah terbelah rapi di atas alis (`>= 1.5 cm` di bawah tepi depan kerudung agar nol *clipping*).
- **Mata & Wajah (Atlas UV `1024x512`):** Gradien atas `#7A2430` -> `#A83A3E` ke tepi bawah emas hangat `#D6B577`, *catchlight* bulat kembar lembut (diperbesar di `iconMode` untuk potret `64x64`).
- **Pembagian Material & Anggaran Draw Call (`06-character-standard-v24.md`):**
  - Target total: `<= 12` draw calls (`10-11` DC target) pada `Shared Blocky Rig Kit` (`32` tulang).
  - Kelas material: `Skin` (key light studio hangat), `FaceOverlay` (UV 8 ekspresi), `Hair`, `Cloth`, `Metal`, `Crystal_Prism` (Fresnel tanpa outline). Animasi rok lipit dijamin bersih tanpa tembus paha dan lulus grounding `0.05s`.

---

## 5. Senjata (`RightHand` + Jari Menggenggam)

- **Nama:** *Crozier of the Salt Bell* (`1.85 m`).
- **Konstruksi:** Batang besi gelap dan kuningan tua digenggam pas oleh jari berartikulasi, pengukur tekanan Axiom terpasang di leher batang, puncak cincin halo terbuka melengkung, serta prisma kristal garam merah tergantung di tengah.

---

## 6. Atlas 8 Ekspresi UV & Repertoar Aksi v2.4

- **8 Ekspresi UV Wajib:** `neutral`, `blink`, `determined` (teguh penuh empati), `smirk` (senyum hangat tenang), `shout` (kotak bergigi, bukan tertawa), `focused` (mata jauh lebih sipit), `shocked` (kontur tipis terbuka), `relaxed`.
- **Idle & Gestur:** Berdiri tenang bertumpu *Crozier* (nol A-pose), tangan kanan menyentuh dada atau menggenggam pergelangan kiri halus.
- **Skill Biasa:** 1 kamera gameplay kontinu + riak perisai Fresnel tipis (`<= 0.08` opasitas tengah) tanpa menutupi wajah.
- **Ultimate (*Cathedral of Salt*):** Cut-In 4-lapis frame-breakout (`6` frame hidup, cincin halo miring diagonal membingkai wajah) -> Zoom-Lock retikel astrolab `196px` + jeda `0.05s` + zoom `2.95x` + kilatan lembut `2-3` frame -> Domain Shift katedral garam + close-up prisma & mata + hentakan mandala lantai dengan angka akumulatif.
