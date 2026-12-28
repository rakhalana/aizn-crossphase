# Resep Produksi Blocky-Stylized v2.4: Lyra Ashford (`lyra`)

- **Rujukan Desain:** [lyra.md](../02-character-sheets/lyra.md) | **Standar Induk:** [06-character-standard-v24.md](../06-character-standard-v24.md)
- **Target Jadwal:** Milestone `M2` (Golden Stage 1) menggunakan `Shared Blocky Rig Kit` (`src/scene/rig/`).
- **Anggaran & Skala:** **`<= 12` draw calls** (target `10-11` DC) | **Tinggi Root Final:** `1.68 m` (`7.2` kepala).

---

## 1. Rig 32 Tulang, Siluet, Rambut, & Kerudung

1. **Proporsi & Postur:** Tinggi `1.68 m`, siluet lonceng tegak anggun; idle tenang dengan tongkat *Crozier* tertumpu ke lantai dan tangan kiri sesekali menyentuh pergelangan kiri (nol A-pose).
2. **Rambut & Kerudung:**
   - Poni tengah terbelah menjadi gumpalan lembut bergradasi `#EBD9A8` -> `#C9964A`, 2 kunci samping pipi, dan 1 kepang panjang punggung pada rantai tulang sekunder.
   - Kerudung setengah bahu berlis oxblood `#7A2430` berada `>= 1.5 cm` di atas garis alis agar tidak memotong mata maupun ekspresi.
3. **Kostum 3 Lapis (`palette.json -> characters.lyra`):**
   - *Base:* Tunik lengan panjang tinta indigo `#1B1830` + sarung tangan kulit gelap (dengan detail *Vein Frost* kristal garam halus di celah pergelangan kiri).
   - *Mid:* Rok lipit panjang wol oxblood `#7A2430` berbordir perunggu `#B8934A` dan debu garam tipis di keliman; rantai tulang rok dianimasikan bersih tanpa tembus paha.
   - *Outer:* Mantel liturgis sampanye-gading `#DFC592` pas pinggang berekor terbelah + bros perunggu Segel St. Jude.
4. **Tangan & Senjata (`RightHand` + jari menggenggam):**
   - *Crozier of the Salt Bell* (`1.85 m`): batang besi gelap & kuningan tua, cincin halo terbuka di puncak dengan prisma kristal garam merah (outline `0`) tergantung di tengah.
   - *Motif Faksi Lawan (`LCP-02`):* Pengukur tekanan kuningan buatan Axiom Directorate terpasang jelas di leher atas batang *Crozier* tepat di bawah halo.

---

## 2. Atlas Wajah UV 8 Ekspresi + `iconMode`

- **Atlas `1024x512` (8 Ekspresi Wajib):** `neutral`, `blink`, `determined` (teguh namun penuh empati), `smirk` (senyum hangat tenang), `shout`, `focused`, `shocked`, `relaxed`.
- **Iris Mata:** Gradien hangat `#7A2430 -> #A83A3E -> #D6B577` dengan 2 *catchlight* bundar lembut.
- **Kalibrasi Kulit Hangat:** Key light frontal hangat menjaga kulit gading-hangat alami (nol rona ungu/abu mati dari kain indigo); rim hangat perunggu `#D6B577` hanya di tepi Fresnel.

---

## 3. Animasi (6 Klip + Grounding `0.05s`) & Koreografi Tempur

1. **6 Klip Inti:** `idle_combat`, `basic_attack`, `skill_cast` (*Sanctuary Wave* hentak tongkat + busur perisai), `ult_cast` (*Cathedral of Salt*), `hit_recoil`, `victory_pose`. Semua klip lulus grounding `0.05s`.
2. **Skill Biasa (1 Kamera Gameplay Kontinu):** Hentakan *Crozier* ke lantai memancarkan riak harmonik + lengkung perisai Fresnel tipis (`<= 0.08` opasitas tengah) tanpa memotong kamera berulang kali, disertai `0.08s` hit-stop halus pada dorongan gelombang.
3. **Ultimate (*Cathedral of Salt* - 2 Fase):**
   - Fase 1: Cut-In 4-lapis frame-breakout (`6` frame hidup, kerudung & rambut berkibar, halo tongkat miring diagonal tanpa menutup wajah) -> Zoom-Lock retikel astrolab `196px` pada mata -> jeda `0.05s` -> zoom `2.95x` -> kilatan hangat-perunggu lembut `2-3` frame (`Kurangi Kilatan` didukung).
   - Fase 2: Ultimate Domain katedral garam berbusur astrolab -> close-up menautkan tangan pada prisma *Crozier* (mata + prisma garam sama-sama terlihat) -> hentakan mandala lantai dengan angka shield/heal/damage akumulatif + audio denting lonceng garam `.wav` lokal.

---

## 4. Paket 5 Aset 2D Studio & Cek Kualitas

Output di `public/assets/studio/lyra/`: `splash_cutout.png` (pose tegak-miring anggun, tongkat *Crozier* disandarkan diagonal di samping agar dada & wajah terbuka), `splash_bg.png`, `ult_cutin_frames/` (6 RGBA), `hud_portrait.png` (`64x64` tajam, mata di sepertiga atas, kerudung rapi membingkai wajah), dan `party_bust.png` (pop-out Kartu Party). Lulus cek 6-poin [06-character-standard-v24.md](../06-character-standard-v24.md) dan skor rubrik `>= 85/100`.
