# Lembar Desain Karakter: Sera Kuroda (`sera`)

- **Faksi / Domain / Role:** Axiom Directorate (Division I Recon & Rapid Interdiction) | `Phase` | `Disruptor`
- **Usia / Status Kampanye:** 19 tahun | Karakter Awal (Stage 1)
- **Konsep Referensi (*REFERENCE ONLY - `V7`*):** [sera-turnaround-ref.jpg](./concepts/sera-turnaround-ref.jpg)
- **Rujukan Canon:** [character-profiles-axiom.md](../../03-character-dossiers/character-profiles-axiom.md) & [lore-change-proposals.md](../10-visual-compendium/lore-change-proposals.md) (`LCP-02` Disetujui)

---

## 1. Proporsi, Postur, & Bahasa Tubuh

- **Tinggi & Proporsi:** `163 cm`, skala anime kompak `7.0` kepala (paling pendek dari 4 tokoh awal), pusat gravitasi rendah, postur pelari jarak pendek yang lentur.
- **Siluet Pengait (`64px` Hitam Solid):** Jaket pelari pendek berkerah corong tinggi + dua helai antena rambut (*ahoge*) di puncak kepala + dua bilah *Tonfa-Blades* menjulur ke belakang dari kedua lengan bawah membentuk huruf `V` runcing.
- **Kebiasaan Tubuh & Identitas:** Pelari cepat impulsif yang tidak betah diam karena trauma kelumpuhan 6 bulan akibat *Neural Burn* di masa kecil. Berat badannya terus bergeser ringan antara tumit dan ujung sepatu.

---

## 2. Palet Terkunci (`palette.json -> characters.sera`)

| Slot Warna | Hex Resmi | Fungsi Material & Permukaan |
| :--- | :---: | :--- |
| **Base (Identitas Lineup)** | `#EDEBE4` | Jaket pendek porselen-putih bersih (terpisah `ΔE00 = 16.89` dari sampanye-gading Lyra `#DFC592`). |
| **Secondary** | `#4D5A66` | Baju kompresi grafit-abu, celana pendek lipit taktis, dan bantalan karet sepatu. |
| **Accent** | `#27B0A2` | Aksen teal teredam pada lapisan dalam rambut, garis kalibrasi lengan, dan tepi optik *visor*. |
| **Shadow Hue** | `#5B6F86` | Bayangan cel-shading dingin kain porselen dan abu teknis. |
| **Outline** | `#151A20` | Garis tepi gelap dingin (`0.0x` pada *half-visor* optik transparan!). |
| **Hair (Base -> Tip)** | `#12161E` -> `#27B0A2` | Hitam pekat di lapisan luar, semburat teal teredam di helai dalam tengkuk. |
| **Eye (Heterokromia)** | `#38A8A5` / `#D9A441` | Gradien iris atas teal ke bawah emas-hangat yang langsung mencuri perhatian. |

---

## 3. Kostum 3 Lapis, Motif Faksi Lawan, & Detail Pemakaian

1. **Base Layer:** Baju kompresi grafit-abu (`#4D5A66`) pas badan dengan jahitan garis pemantau otot paha dan punggung.
2. **Mid Layer:** Celana pendek taktis berlipit asimetris + sabuk *limiter* medis rancangan Dr. Renji di pinggang dengan modul ringkas di punggung bawah.
3. **Outer Layer:** Jaket pelari pendek (*cropped*) warna porselen (`#EDEBE4`) berkerah corong tinggi, ritsleting terbuka seperempat, manset lengan diperkuat karet matte gelap.
4. **Motif Faksi Lawan (`LCP-02` Disetujui):** **Lonceng paroki besi mungil terikat pada tali sepatu kiri** (hadiah warga distrik bawah yang ia pakai sebagai penanda ritme langkah). Detail logam tua berkarat lembut ini kontras langsung dengan sepatu teknis porselennya.
5. **Aksesori Fungsional & Jejak Pemakaian:**
   - *Half-visor* optik tipis semi-transparan di pangkal hidung (kelas material kaca tanpa outline `BackSide`).
   - Modul *neural limiter* kecil di punggung bawah dengan satu titik indikator teal tenang (nol pendaran neon lebar).
   - Sepatu tempur bertapak *gyro-tread* tebal untuk pengereman mendadak.
   - *Surface Wear:* Plester kasa putih di lutut kanan (atau tulang pipi) dan goresan aspal abu-abu pada ujung depan kedua sepatu.

---

## 4. Spesifikasi Rambut, Mata, & Material 3D (Standar Blocky-Stylized v2.4)

- **Rambut (5-7 Gumpalan Tapered):** Potongan *bob* asimetris lebih panjang di pipi kiri, lapisan dalam tengkuk teal teredam `#27B0A2`, poni pendek terpisah jelas di atas visor (nol tepi helm), dan 2 *ahoge* puncak bertulang sekunder. Telinga menempel rapi ke kepala.
- **Mata & Wajah (Atlas UV `1024x512`):** Gradien vertikal heterokromia `#38A8A5` -> `#D9A441`, pupil gelap tajam, *catchlight* panah kecil yang tetap terbaca menembus *half-visor* (diperbesar di `iconMode` untuk potret `64x64`).
- **Pembagian Material & Anggaran Draw Call (`06-character-standard-v24.md`):**
  - Target total: `<= 12` draw calls (`10` DC target) pada `Shared Blocky Rig Kit` (`32` tulang).
  - Kelas material: `Skin` (key light studio hangat), `FaceOverlay` (UV 8 ekspresi), `Hair`, `Cloth`, `Metal`, `Weapon`, `Glass_Visor` (transparan Fresnel tipis, **`outline = 0`** agar nol bingkai hitam di depan mata).

---

## 5. Senjata (`LeftForearm` & `RightForearm` + Jari Menggenggam)

- **Nama:** *Twin Inertia Tonfa-Blades* (`0.58 m` per bilah).
- **Konstruksi:** Batang pengait ergonomis menyatu sepanjang lengan bawah dengan gagang digenggam pas oleh jari berartikulasi dan bilah pemotong porselen-baja bertepi teal `#27B0A2`.

---

## 6. Atlas 8 Ekspresi UV & Repertoar Aksi v2.4

- **8 Ekspresi UV Wajib:** `neutral`, `blink`, `determined`, `smirk` (senyum miring percaya diri ciri khas Sera), `shout` (kotak bergigi, bukan tertawa), `focused` (mata jauh lebih sipit), `shocked` (kontur tipis terbuka), `relaxed`.
- **Idle & Gestur:** Postur pelari siaga (nol A-pose), mengetuk sisi *visor* dua kali, atau menyilangkan kedua tonfa cepat di depan dada.
- **Skill Biasa:** 1 kamera gameplay kontinu + *afterimage* siluet + hit-stop `0.08s` + enemy stagger.
- **Ultimate (*Absolute Deceleration*):** Cut-In 4-lapis frame-breakout (`6` frame hidup, kedua tonfa miring diagonal) -> Zoom-Lock retikel `196px` + jeda `0.05s` + zoom `2.95x` + kilatan teal `2-3` frame -> Domain Shift ruang waktu beku + close-up mata & visor + tebasan multi-hit dengan Total Damage akumulatif.
