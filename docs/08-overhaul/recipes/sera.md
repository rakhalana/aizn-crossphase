# Resep Produksi Blocky-Stylized v2.4: Sera Kuroda (`sera`)

- **Rujukan Desain:** [sera.md](../02-character-sheets/sera.md) | **Standar Induk:** [06-character-standard-v24.md](../06-character-standard-v24.md)
- **Target Jadwal:** Milestone `M2` (Golden Stage 1) menggunakan `Shared Blocky Rig Kit` (`src/scene/rig/`).
- **Anggaran & Skala:** **`<= 12` draw calls** (target `10` DC) | **Tinggi Root Final:** `1.63 m` (`7.0` kepala, paling kompak di regu awal).

---

## 1. Rig 32 Tulang, Siluet, Rambut, & Visor

1. **Proporsi & Postur:** Skala kompak `1.63 m`, pusat gravitasi rendah, bahu ramping, kaki atletis; idle dinamis dengan tumpuan berat bergeser ringan (nol A-pose).
2. **Rambut Berlapis (5-7 Gumpalan Tapered):**
   - Potongan *bob* asimetris (lebih panjang di pipi kiri), lapisan luar hitam pekat `#12161E`, lapisan dalam tengkuk teal teredam `#27B0A2`.
   - Dua helai *ahoge* puncak di-rig pada tulang sekunder rambut agar memantul saat berlari dan tetap utuh pada crop potret.
3. **Telinga & Half-Visor:** Telinga menempel rapi ke samping kepala; *half-visor* optik semi-transparan (`#27B0A2`, alpha `0.32`) menempel di pangkal hidung dengan **outline = `0`** agar tidak membentuk garis hitam di depan mata.
4. **Kostum 3 Lapis (`palette.json -> characters.sera`):**
   - *Base:* Bodysuit kompresi grafit `#4D5A66` dengan garis ukur otot tipis.
   - *Mid:* Celana pendek lipit asimetris + sabuk *neural limiter* di pinggang dengan modul ringkas di punggung bawah.
   - *Outer:* Jaket *cropped* porselen `#EDEBE4` berkerah corong tinggi, ritsleting terbuka seperempat, manset gelap `#262A2E`, plester kasa putih di lutut kanan.
   - *Motif Faksi Lawan (`LCP-02`):* Satu lonceng paroki besi mungil berikat benang merah `#7A2430` **hanya pada tali sepatu kiri**.
5. **Tangan & Senjata (`LeftForearm` / `RightForearm` + jari menggenggam):**
   - *Twin Inertia Tonfa-Blades* (`0.58 m` per bilah) menempel sejajar sisi luar lengan bawah membentuk huruf `V` saat siaga, gagang digenggam pas oleh jari berartikulasi.

---

## 2. Atlas Wajah UV 8 Ekspresi + `iconMode`

- **Atlas `1024x512` (8 Ekspresi Wajib):** `neutral`, `blink`, `determined`, `smirk` (ekspresi ciri khas percaya diri menggantikan `cocky_grin` VRM), `shout`, `focused`, `shocked`, `relaxed`.
- **Iris Mata:** Heterokromia vertikal `#38A8A5` (atas) ke `#D9A441` (bawah) dengan *catchlight* panah kecil yang tetap terbaca menembus *half-visor*.
- **Kalibrasi Kulit & Ekspresi:** Patuhi aturan `shout` kotak bergigi, `focused` mata jauh lebih sipit, `shocked` garis luar tipis terbuka, dan key light kulit hangat (`RGB ~221, 204, 189` disesuaikan rona kulit Sera, rim teal hanya di tepi).

---

## 3. Animasi (6 Klip + Grounding `0.05s`) & Koreografi Tempur

1. **6 Klip Inti:** `idle_combat`, `basic_attack`, `skill_cast` (*Phase Blink* dash + tebasan silang), `ult_cast` (*Absolute Deceleration*), `hit_recoil`, `victory_pose`. Semua klip lulus grounding `0.05s`.
2. **Skill Biasa (1 Kamera Gameplay Kontinu):** Tanpa pindah-pindah kamera; tampilkan dua *afterimage* siluet teal singkat + tebasan silang + hit-stop `0.08s` + enemy stagger.
3. **Ultimate (*Absolute Deceleration* - 2 Fase):**
   - Fase 1: Cut-In 4-lapis frame-breakout (`6` frame hidup, kedua tonfa miring diagonal, visor berkilau, rambut bob berkibar) -> Zoom-Lock retikel `196px` pada mata -> jeda `0.05s` -> zoom `2.95x` + kilatan teal `2-3` frame (`Kurangi Kilatan` didukung).
   - Fase 2: Ultimate Domain ruang waktu beku (jam vernier berhenti) -> close-up mengetuk visor (mata + bilah tonfa sama-sama terlihat) -> tebasan kecepatan tinggi multi-hit dengan **Total Damage akumulatif** + audio `.wav` lokal.

---

## 4. Paket 5 Aset 2D Studio & Cek Kualitas

Output di `public/assets/studio/sera/`: `splash_cutout.png` (pose lari rendah dinamis, tonfa tidak menutupi dada/wajah), `splash_bg.png`, `ult_cutin_frames/` (6 RGBA), `hud_portrait.png` (`64x64` tajam, mata di sepertiga atas, tanpa tonfa menutupi wajah), dan `party_bust.png` (pop-out untuk Kartu Party). Lulus cek 6-poin [06-character-standard-v24.md](../06-character-standard-v24.md) dan skor rubrik `>= 85/100`.
