# Tahap 1: Visual Compendium & Design Direction (`Aizn Zero: Crossphase`)

Dokumen ini mengunci arah visual, bahasa dua dialek, uji pasangan tipografi, pemetaan penuh kebijakan informasi 3 tingkat, serta spesifikasi seluruh layar sebelum masuk ke Tahap 1B (lembar karakter detail) dan Tahap 2 (Requirement & Traceability Matrix).

---

## 1. Prinsip Visual Inti: "Dua Cara Memandang Waktu"

Berakar langsung pada [cosmology-and-crossphase.md](file:///D:/playground2/aizntbase/docs/02-world-archive/cosmology-and-crossphase.md):

1. **Axiom Memproyeksikan Masa Depan (`Vector Lock`):**
   - *Bahasa Bentuk:* Persegi panjang berlapis, panel modular presisi, garis rambut `1px`, tanda ukur vernier, lintasan putus-putus di depan gerakan, freeze-frame bersih `1-2` frame saat benturan.
   - *Permukaan:* Porselen matte (`#E9E7DF`), grafit (`#262A2E`), kobalt (`#3A5A94`), teal instrumen (`#2A7A70`), bayangan biru-kelabu (`#5B6E8C`).
2. **Rite Menambatkan Masa Lalu (`Rite Sigil`):**
   - *Bahasa Bentuk:* Lingkaran, busur astrolab, lipatan kain menjuntai, segel lilin, jejak tinta dan abu yang tertinggal di lantai atau tubuh musuh, gema lonceng sesudah benturan.
   - *Permukaan:* Tinta indigo (`#1B1830`), wol oxblood (`#6B1F2E`), perunggu tua (`#B08A4A`), perkamen gading (`#EFE8DA`), bayangan ungu-anggur (`#4A2340`).
3. **Crossphase (Titik Temu Waktu):**
   - Garis lurus berpotongan dengan lingkaran; proyeksi masa depan menabrak jejak masa lalu.
   - Ditandai secara hemat dengan **seam pucat (`#CFC6F0` ke putih hangat `#F4F0E8`)** hanya pada momen puncak (transisi layar, reaksi *Phase Fracture* / *Resonant Collapse*, dan Ultimate).

---

## 2. Validasi Palet & Catatan Kalibrasi CIEDE2000 (`V8`)

Seluruh 203 token warna dikunci di [palette.json](./10-visual-compendium/palette.json) dan diverifikasi otomatis oleh [palette-lint.mjs](file:///D:/playground2/aizntbase/scripts/palette-lint.mjs):

- **Benturan Hex Default Tailwind:** `0 / 203` (**PASS**).
- **Kontras UI WCAG 2.1:** `15 / 15` pasangan permukaan teks dan tombol lulus `>= 4.5:1` (`5.00:1` s.d. `16.18:1`) (**PASS**).
- **Jarak Warna Dasar 10 Karakter (CIEDE2000 `>= 15.0`):** `45 / 45` pasangan lulus dengan jarak minimum **`ΔE00 = 16.63`** (*Kaelen* vs *Vespera*) (**PASS**).

### Catatan Kalibrasi Identitas Warna (`V8` - Butuh Persetujuan User)
Pada draf awal, 4 karakter (*Sera*, *Renji*, *Noel*, *Lyra*) sama-sama berdasar putih-gading (`ΔE00 < 3`) dan 3 karakter (*Kaelen*, *Malakor*, *Vespera*) terlalu rapat di gelap-hitam (`ΔE00 < 12`). Agar setiap karakter terpisah tegas di lineup 10 unit tanpa kehilangan identitasnya:
1. **Kaelen (`#2D4668`):** Mantel tetap gelap-taktis namun digeser ke **kobalt-grafit Directorate** agar terpisah jelas (`ΔE00 = 20.14`) dari kulit hitam-arang Malakor (`#17151A`).
2. **Dr. Renji (`#A66E7C` base, jas `#ECEAE3` secondary):** Menonjolkan **rompi klinis mawar-burgundy** sebagai warna pengenal utama di HUD/lineup agar tidak bertumpuk dengan jaket putih Sera (`#EDEBE4`), sementara jas lab porselennya tetap utuh.
3. **Noel (`#8C9AA6` base, mantel `#DCDDD8` secondary):** Menggunakan **titanium sikat** sebagai warna pengenal utama agar terpisah dari putih Sera dan emas-gading Lyra.
4. **Lyra (`#DFC592` base, oxblood `#7A2430` secondary):** Menggeser warna dasar pengenal ke **sampanye-gading hangat** (mantel gading tetap terang di 3D) sehingga `ΔE00(Sera, Lyra) = 16.89`.
5. **Mira (`#C27B24`):** Menggeser hazard mustard sedikit lebih dalam ke **tembaga-mustard industri** agar terpisah tegas dari sampanye-gading Lyra (`ΔE00 > 22`).
6. **Dante (`#44635C` base, jubah anggur `#3B2A3A` secondary):** Menonjolkan **hijau-teal alkimia** (mata & tinta) sebagai warna pengenal utama agar tidak tumpang tindih dengan plum Vespera (`#493058`).

---

## 3. Uji 3 Pasangan Tipografi Lokal (`public/fonts/*.woff2`)

Font Google CDN (`Chakra Petch` + `Plus Jakarta Sans`) dihapus total karena gagal saat offline di Capacitor dan membawa kesan sci-fi kotak generik. Berikut evaluasi 3 pasangan kandidat font lokal (Latin subset `.woff2`, total `< 110 KB`):

| Pasangan | Display (Judul & Nama) | UI & Tubuh | Angka Teknis (Tier 3) | Evaluasi Terhadap Tema "Dua Dialek" | Keputusan |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **Pasangan A** | **Marcellus** *(serif prasasti Romawi-liturgis)* | **Barlow Semi Condensed** *(rambu teknik industrial ramping)* | **IBM Plex Mono** | Menciptakan ketegangan visual instan antara prasasti Rite (*Marcellus*) dan papan instrumen presisi Axiom (*Barlow Semi Condensed*). Sangat hemat lebar horizontal pada mobile `844x390` tanpa mengorbankan tinggi huruf `>= 14px`. | **TERPILIH (Utama)** |
| **Pasangan B** | **Cinzel** *(all-caps epik)* | **Inter** *(humanist netral)* | **JetBrains Mono** | *Cinzel* tidak memiliki huruf kecil sejati sehingga melanggar aturan anti-all-caps (`anti-slop-and-gates.md`); *Inter* terlalu generik seperti aplikasi SaaS. | Ditolak |
| **Pasangan C** | **Cormorant Garamond** *(serif tipis kontras tinggi)* | **Space Grotesk** *(geometris ekspresif)* | **IBM Plex Mono** | Goresan tipis *Cormorant* rawan buram/putus pada layar HP `844x390` di atas latar 3D; *Space Grotesk* berbenturan nuansa dengan *Rite*. | Ditolak |

---

## 4. Pemetaan Penuh Kebijakan Informasi 3 Tingkat (Revisi Pilar C -> *Readable Outcomes*)

Pilar C lama di `game-overview-and-pillars.md` yang mewajibkan tampilnya angka exact damage/multiplier/probability **diganti** menjadi **"Readable Outcomes"**: pemain selalu tahu hasil aksinya tanpa menghitung rumus internal.

| No | Teks / Elemen Baseline (dari `00-baseline.md`) | File Sumber | Pengganti Visual Baru | Tingkat |
| :---: | :--- | :--- | :--- | :---: |
| 1 | `Est 159 (Crit 239 @ 10%)` | `TacticalPreviewBar.tsx:58-62` | **Segmen HP Hantu** (*pulsing ghost bar*) langsung pada bar HP target + tanda petir kecil bila crit tinggi. | Tier 2 |
| 2 | `Advantage +20%` / `Resist -20%` | `TacticalPreviewBar.tsx:92-97` | Panah naik/turun pada ikon SVG Domain + kata singkat `Strong` / `Weak`. | Tier 1 |
| 3 | `Pushback -8%` / `Advance +35%` | `TacticalPreviewBar.tsx:149-150` | Pergeseran animasi potret target secara langsung di **Ribbon Giliran** (hapus teks persen). | Tier 1 |
| 4 | `TIMELINE AV`, `0 -> 81, -6`, `16 -> 23, -3` | `ActionBar.tsx:22,55-68` | Ribbon giliran horizontal berisi potret bulat tanpa angka AV; urutan & geser langsung terbaca visual. | Tier 1 |
| 5 | `HP 1050 / 1050`, `45%` di kartu sekutu | `UltimateBar.tsx:95,126` | **Cincin HP** + **Cincin Energi** mengelilingi potret; saat penuh cincin berbunyi "klik" dan tercap segel. | Tier 1 |
| 6 | `HP 624 ATK 204 DEF 124 SPD 115`, `EffRES 10%` | `PreBattlePrepScreen.tsx:336-352,532` | **3 Meter Pip** (*Guard / Power / Tempo*, 1-5 segmen) di Prep; angka mentah hanya di Codex & Tier 3. | Tier 1 / Tier 3 |
| 7 | `Temporary Upgrade Budget: 4 AP`, `4/4 AP`, `1 AP`, `2 AP`, `Branch A/B` | `StageSelectScreen.tsx:149`, `PreBattlePrepScreen.tsx:408-616` | **"Choose 2 of 4 Field Modules"** berupa kartu bergambar bernarasi taktis tanpa jargon AP. | Tier 1 |
| 8 | `Encounter: W1: 3 \| W2: 3`, `Scale 80%` | `StageSelectScreen.tsx:96-99`, `PreBattlePrepScreen.tsx:252` | `"2 Waves"` + deretan siluet musuh + ikon tingkat ancaman. | Tier 1 |
| 9 | `AIZN-0 BUILD`, `3D: Standard`, `BGM: ON` | `TitleScreen.tsx:125-163` | Dipindah ke **Settings**; layar Title hanya menampilkan ikon Shards dan tombol ikon Settings. | Settings |
| 10 | `Kinetic > Phase > Arcane (+20% Advantage)` | `TitleScreen.tsx:277` | Dihapus dari Title; diajarkan lewat ikon segitiga domain di Prep & Codex. | Tier 2 |
| 11 | `TAP TO FIRE` & `Tap to Fire` | `BattleScreen.tsx:631,1002` | Diganti cincin target di lantai + 1 petunjuk ringkas saat membidik; hapus teks spam di atas musuh. | Tier 1 |
| 12 | `Stage 1 // Pre-Battle Briefing`, `// Carbine Raised`, `Tap / Space >>` | `BattleScreen.tsx:1029`, `DialogueOverlay.tsx:184,200` | Hapus seluruh gaya komentar `//` dan label mood debug; biarkan ekspresi wajah 3D yang berbicara. | Dihapus |
| 13 | `Current AV`, `Crit Rate`, `Effect Hit`, `Effect RES` | `InspectDrawer.tsx:85-115` | Disembunyikan dari Battle kecuali **`Show combat numbers`** diaktifkan di Settings (default MATI). | Tier 3 |
| 14 | `"Dr."` (bug pemotongan `Dr. Renji Takeda`) | `PreBattlePrepScreen.tsx:457` | Pakai properti eksplisit `shortName: "Renji"` (bukan `name.split(' ')[0]`). | Fix UI |

---

## 5. Konsep Referensi Visual Tahap 1 (*REFERENCE ONLY - `V7`*)

> [!NOTE]
> Seluruh gambar di bawah dihasilkan sebagai **REFERENSI konsep arah seni**, **bukan** tekstur akhir atau aset produksi (`V7`).

1. **Papan Mood Dua Dialek (Axiom vs Rite + Crossphase Seam):** [moodboard-dual-dialect-ref.jpg](./10-visual-compendium/concepts/moodboard-dual-dialect-ref.jpg)
2. **Key Paint `C0` - Title (`Pylon 3, Night of the Severed Pylons`):** [keypaint-C0-title-pylon3-ref.jpg](./10-visual-compendium/concepts/keypaint-C0-title-pylon3-ref.jpg)
3. **Key Paint `C0b` - Hub Persiapan (`Seam Safehouse`):** [keypaint-C0b-seam-safehouse-ref.jpg](./10-visual-compendium/concepts/keypaint-C0b-seam-safehouse-ref.jpg)
4. **Key Paint `C1` - Stage 1 (`Axiom Calibration Yard`):** [keypaint-C1-axiom-yard-ref.jpg](./10-visual-compendium/concepts/keypaint-C1-axiom-yard-ref.jpg)

---

## 6. Dokumen Pendukung Tahap 1

- Token palet tervalidasi: [palette.json](./10-visual-compendium/palette.json)
- Bahasa VFX ("Sains Memproyeksi, Liturgi Meninggalkan Jejak"): [vfx-language.md](./10-visual-compendium/vfx-language.md)
- Bahasa HUD & Spesifikasi per Layar (`1080p` & `844x390`): [hud-language.md](./10-visual-compendium/hud-language.md)
- Mockup Referensi Statis Dua Dialek (*REFERENCE ONLY*): [hud-mockup-ref.html](./10-visual-compendium/hud-mockup-ref.html)
- Spesifikasi Lokasi Tahap 1 (`C0`, `C0b`, `C1`): [C0-title-pylon3.md](./10-visual-compendium/locations/C0-title-pylon3.md), [C0b-seam-safehouse.md](./10-visual-compendium/locations/C0b-seam-safehouse.md), [C1-axiom-yard.md](./10-visual-compendium/locations/C1-axiom-yard.md)
- Daftar Usulan Tambahan Lore (`V1`): [lore-change-proposals.md](./10-visual-compendium/lore-change-proposals.md)
