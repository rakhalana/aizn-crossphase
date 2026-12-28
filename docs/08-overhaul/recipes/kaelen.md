# Resep Produksi Blocky-Stylized v2.4: Kaelen Vance (`kaelen` - Referensi Emas)

- **Rujukan Desain:** [kaelen.md](../02-character-sheets/kaelen.md) | **Standar Induk:** [06-character-standard-v24.md](../06-character-standard-v24.md)
- **Status Implementasi:** **Terverifikasi di Sandbox (`?proto=blocky`)** -> siap dipromosikan dari `src/proto/` ke `src/scene/heroes/kaelen.ts` pada Milestone `M2`.
- **Anggaran & Hasil Terukur:** Target `<= 12` draw calls (**terukur `10` DC**) | **Tinggi Root Final:** `1.79 m` (`7.4` kepala) | **Mobile `844x390`:** `60 FPS avg`.

---

## 1. Rig 32 Tulang, Siluet, Rambut, & Telinga

1. **Proporsi & Hierarki Tulang (`32` tulang):** Memakai `Shared Blocky Rig Kit` (`root -> hips -> spine -> chest -> neck -> head`, lengan + ibu jari & 4 jari menggenggam, tungkai + `toeL/R`, tulang sekunder `coatTailL/R` dan `ahoge`).
2. **Rambut Berlapis (5-7 Gumpalan Tapered):**
   - Poni depan dipisah menjadi beberapa gumpalan menyapu kanan (bukan tepi bergerigi seperti helm), 2 kunci rahang, volume mahkota, dan jambul belakang atas.
   - Gradien warna pangkal `#9BA4AE` -> tengah `#C9CED2` -> ujung `#8FC3D6`.
3. **Telinga & Klip:** Telinga dimajukan sedikit dan menempel rapi pada batas samping-depan kepala; klip *Cortical Slide-Rule* kuningan (`#C98B3A`) terpasang pada telinga kiri.
4. **Kostum 3 Lapis (`palette.json -> characters.kaelen`):**
   - *Base:* Turtleneck kompresi grafit `#262A2E` + rompi taktis porselen `#E6E4DC` berkerah tegak.
   - *Mid:* Harness selempang kulit diagonal berisi 3 selongsong peluru kuningan `#C98B3A` + celana tempur gelap.
   - *Outer:* Mantel parit Divisi I kobalt-grafit `#2D4668` terbuka di bawah pinggang dengan *capelet* bahu kanan berpola vernier + ekor mantel kembar ber-tulang animasi.
   - *Motif Faksi Lawan (`LCP-02`):* Sudut kertas doa perkamen `#EFE8DA` menyembul dari saku dada kiri dalam mantel.
5. **Tangan & Senjata (`RightHand` + `LeftHand` grip):**
   - Jari melengkung dan menempel pas pada gagang serta pengaman laras *Type-07 Folding Coil-Carbine* (`1.15 m`, rel kembar `#262A2E` + celah inti `#8FC3D6` + dial kuningan).

---

## 2. Atlas Wajah UV 8 Ekspresi + `iconMode`

- **Resolusi Atlas:** `1024x512` (grid 4x2), 8 ekspresi: `neutral`, `blink`, `determined`, `smirk`, `shout`, `focused`, `shocked`, `relaxed`.
- **Kalibrasi Wajib (Terverifikasi v2.4):**
  - `shout`: mulut lebih kotak, sudut turun, gigi atas & bawah terlihat (tidak terkesan tertawa).
  - `focused`: mata jauh lebih sipit, alis rendah merapat (beda jelas dari `determined`).
  - `shocked`: garis luar mata tipis dan tidak lingkaran penuh (tidak mirip kacamata).
  - `iconMode`: highlight mata diperbesar, outline tipis, cahaya depan lembut untuk crop `64x64`.
- **Kalibrasi Kulit Studio Hangat:** Key light frontal hangat menjaga pipi di kisaran `RGB(221, 204, 189)`; rim teal `#2FA39A` hanya di tepi Fresnel.

---

## 3. Animasi (6 Klip + Grounding `0.05s`) & Koreografi Tempur

1. **6 Klip Inti:** `idle_combat` (bukan A-pose), `basic_attack`, `skill_cast` (*Rail Trajectory*), `ult_cast` (*Zero-Point Railgun*), `hit_recoil`, `victory_pose`.
2. **Aturan Grounding:** Semua klip lulus verifikasi telapak bot setiap `0.05s` (`minY` dalam `[-0.02, +0.02]`).
3. **Skill (*Rail Trajectory*):** Tetap pada **1 kamera gameplay kontinu** + shake terarah + muzzle flash 3D + hentakan senjata & tubuh + hit-stop `0.08s` + enemy stagger fisik.
4. **Ultimate (*Zero-Point Railgun*):**
   - Fase 1: Cut-In 4-lapis frame-breakout (`6` frame hidup, senjata diagonal, mata menyala) -> retikel `196px` kunci di mata -> jeda `0.05s` -> zoom `2.95x` + garis tracer moncong -> kilatan `2-3` frame teal (mendukung `Kurangi Kilatan`).
   - Fase 2: Ultimate Domain Shift -> close-up charging menampilkan mata + inti senjata bersamaan -> gestur mekanis menarik tuas kokang -> 2-frame impact -> tembakan multi-hit dengan **Total Damage akumulatif** (`7,460` di sandbox) + `8` audio `.wav` lokal tersinkronisasi + `0` tombol DOM saat Ultimate.

---

## 4. Paket 5 Aset 2D Studio & Verifikasi

Output di `public/assets/studio/kaelen/` (saat ini di `public/assets/proto/`):
1. `splash_cutout.png` (`RGBA` transparan, crop lutut, senjata turun ke pinggul tidak menutupi dada/wajah, mantel & rambut berkibar searah).
2. `splash_bg.png` (siluet dermaga, partikel energi, asap, blur depan terpisah).
3. `ult_cutin_frames/` (`6` PNG RGBA transparan close-up miring mata + inti senjata diagonal).
4. `hud_portrait.png` (`256x256` -> tajam di `64x64`, mata di sepertiga atas, kepala miring percaya diri).
5. `party_bust.png` (`RGBA` transparan pop-out untuk Kartu Party).

```powershell
npm run typecheck; npm test; node scripts/palette-lint.mjs --scan-src
```
