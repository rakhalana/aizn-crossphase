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

## 4. Spesifikasi Rambut, Mata, & Material 3D (Route C: VRoid + Blender)

- **Rambut (4 Kelompok Helai):** Potongan *bob* pendek asimetris lebih panjang di sisi pipi kiri, lapisan dalam tengkuk berwarna teal teredam `#27B0A2` yang mengembang saat bergerak, poni pendek bergerigi bebas di atas visor, dan 2 antena rambut kecil aktif *SpringBone*.
- **Mata (3 Lapis):** Gradien vertikal heterokromia `#38A8A5` -> `#D9A441`, pupil gelap tajam, *catchlight* berbentuk panah/kilat kecil agar terbaca jelas menembus *half-visor*.
- **Pembagian Material & Anggaran Segitiga (`REQ-MDL-003` Balanced):**
  - Target total: `<= 8.000` tris (batas keras `<= 10.000` tris termasuk dua tonfa).
  - Rute material: `Face`, `Eye`, `Hair`, `Body_Cloth` (jaket porselen + kompresi), `Acc_Metal` (limiter + lonceng sepatu), `Glass_Visor` (transparan Fresnel tipis, `outline = 0`).
  - Bake wajib di Blender: `_SMOOTH_NORMAL` pada kerah corong dan jaket pendek; `vertexColor.a = 0` di seluruh mesh *visor* agar tidak muncul bingkai hitam di depan mata.

---

## 5. Senjata (`LeftForearm` & `RightForearm` Bones)

- **Nama:** *Twin Inertia Tonfa-Blades* (`0.58 m` per bilah, anggaran `<= 580` tris total).
- **Konstruksi:** Batang pengait ergonomis menyatu sepanjang lengan bawah dengan pegangan karet matte dan bilah pemotong porselen-baja tipis bertepi teal `#27B0A2` yang hanya memancarkan riak geser saat menebas.

---

## 6. Ekspresi (14 VRM Blendshape) & Repertoar Gestur

- **14 Ekspresi Wajib:** `neutral`, `happy`, `angry`, `sad`, `relaxed`, `surprised`, `blink`, `blinkLeft`, `blinkRight`, `aa`, `ih`, `ou`, `ee`, `oh`.
- **Ekspresi Khas (`cocky_grin`):** Senyum miring sebelah kanan penuh percaya diri, satu alis terangkat ringan.
- **Idle Cutscene:** Kedua tangan di pinggang atau terlipat santai di belakang kepala, satu kaki mengetuk pelan.
- **2 Gestur Bicara Khas:** (1) Mengetuk sisi kanan *visor* dua kali saat mengejek musuh yang lambat; (2) Menyilangkan kedua tonfa cepat di depan dada saat bersiap lari.
- **Arah Ultimate Cut-In (`Absolute Deceleration`):** Potongan kamera miring cepat 3 sudut (*afterimage* siluet tipis di belakangnya) sebelum hentakan kunci waktu yang membekukan latar selama 2 frame bersih.
