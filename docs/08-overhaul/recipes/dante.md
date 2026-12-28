# Resep Produksi Blocky-Stylized v2.4: Dante Vesper (`dante`)

- **Rujukan Desain:** [dante.md](../02-character-sheets/dante.md) | **Standar Induk:** [06-character-standard-v24.md](../06-character-standard-v24.md)
- **Target Jadwal:** Milestone `M2` (Golden Stage 1) menggunakan `Shared Blocky Rig Kit` (`src/scene/rig/`).
- **Anggaran & Skala:** **`<= 12` draw calls** (target `10-11` DC) | **Tinggi Root Final:** `1.77 m` (`7.4` kepala).

---

## 1. Rig 32 Tulang, Siluet, Rambut, & Jubah Satu-Bahu

1. **Proporsi & Postur:** Tinggi `1.77 m`, bahu ramping santai, tumpuan berat asimetris di satu pinggul; idle memutar *slide-rule stylus* di tangan kanan sementara *Astrolabe* berputar pelan di atas telapak kiri (nol A-pose).
2. **Rambut Berlapis (5-7 Gumpalan Tapered):**
   - Puncak acak teratur, poni miring panjang terpisah dalam gumpalan jelas menyapu atas alis kiri, kunci samping halus, dan kuncir rendah longgar di tengkuk pada rantai tulang sekunder.
   - Warna hitam-anggur `#1D1519` dengan sorotan ujung merah-anggur `#7C2A3A`.
3. **Telinga & Kostum 3 Lapis (`palette.json -> characters.dante`):**
   - *Base:* Kemeja gading `#EFE8DA` lengan digulung bawah siku + sarung tangan setengah-jari hitam di tangan kanan (noda tinta samar di ujung jari).
   - *Mid:* Rompi gelap `#1B1830` / `#3B2A3A` kancing perunggu ganda + selempang kulit memuat 4 vial tinta kaca (outline `0`) + celana ramping gelap + buku catatan saku berantai di pinggang kanan.
   - *Outer:* **Jubah pendek satu-bahu** anggur-gelap `#3B2A3A` **hanya di bahu kiri**, berlapiskan bagian dalam **teal-slate alkimia `#44635C`** dan lis perunggu `#B28A45` (tulang sekunder berkibar diagonal).
   - *Motif Faksi Lawan (`LCP-02`):* Gulungan perkamen dengan notasi kalkulus di saku rompi dada + pena *slide-rule stylus* kuningan di tangan kanan.
4. **Tangan & Senjata (`LeftHand` / `OrbitDummy` & `RightHand`):**
   - *Quicksilver Astrolabe* (`0.42 m`): dua cincin gimbal perunggu berputar pada node anak `OrbitDummy` di atas telapak kiri; jari kanan menggenggam pas *slide-rule stylus*.

---

## 2. Atlas Wajah UV 8 Ekspresi + `iconMode`

- **Atlas `1024x512` (8 Ekspresi Wajib):** `neutral` (kelopak rileks *half-lidded* alami), `blink`, `determined`, `smirk` (senyum miring jenaka ciri khas Dante), `shout`, `focused`, `shocked`, `relaxed`.
- **Iris Mata:** Gradien `#44635C -> #6FB8A6 -> #D6B577` dengan *catchlight* sabit tipis.
- **Kalibrasi Kulit & Ekspresi:** Patuhi aturan `shout` kotak bergigi, `focused` mata sangat sipit, `shocked` kontur tipis terbuka, dan key light kulit hangat agar tidak tampak pucat keunguan oleh jubah `#3B2A3A`.

---

## 3. Animasi (6 Klip + Grounding `0.05s`) & Koreografi Tempur

1. **6 Klip Inti:** `idle_combat`, `basic_attack`, `skill_cast` (goresan tinta + putaran astrolab), `ult_cast` (*Astra Convergence*), `hit_recoil`, `victory_pose`. Semua klip lulus grounding `0.05s`.
2. **Skill Biasa (1 Kamera Gameplay Kontinu):** Tanpa ganti sudut kamera berulang; sapuan stylus mencetak cincin koordinat di lantai target + hit-stop `0.08s` + stagger fisik musuh.
3. **Ultimate (*Astra Convergence* - 2 Fase):**
   - Fase 1: Cut-In 4-lapis frame-breakout (`6` frame hidup, jubah satu-bahu berkibar, cincin astrolab miring diagonal membingkai mata *half-lidded*) -> Zoom-Lock retikel astrolab `196px` pada mata -> jeda `0.05s` -> zoom `2.95x` + goresan tinta tipis -> kilatan `2-3` frame teal-perunggu (`Kurangi Kilatan` didukung).
   - Fase 2: Ultimate Domain jaringan koordinat tinta-perunggu -> close-up memutar cincin gimbal dengan stylus (mata + astrolab sama-sama terlihat) -> detonasinya menghasilkan angka **Total Damage / debuff akumulatif** + audio lonceng-tinta `.wav` lokal.

---

## 4. Paket 5 Aset 2D Studio & Cek Kualitas

Output di `public/assets/studio/dante/`: `splash_cutout.png` (pose miring elegan, astrolab di sisi kiri tubuh agar dada & wajah bersih), `splash_bg.png`, `ult_cutin_frames/` (6 RGBA), `hud_portrait.png` (`64x64` tajam, mata di sepertiga atas, lirikan miring jenaka), dan `party_bust.png` (pop-out Kartu Party). Lulus cek 6-poin [06-character-standard-v24.md](../06-character-standard-v24.md) dan skor rubrik `>= 85/100`.
