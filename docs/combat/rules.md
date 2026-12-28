# Aturan Tempur (`docs/combat/rules.md`)

Dokumen ini menetapkan seluruh aturan tempur **Aizn Zero: Crossphase**. Setiap mekanik ditandai `[ADA]` (terverifikasi di `src/`) atau `[TARGET]` (belum diimplementasi; rincian kerja dicatat di [docs/CODE-GAP.md](../CODE-GAP.md)). Nilai angka dan rumus rinci berada di [docs/combat/numbers.md](./numbers.md).

---

## 1. Struktur Giliran, Sumber Daya, & Aksi Dasar

| Mekanik | Status | Aturan |
| :--- | :---: | :--- |
| **Antrean AV (Action Value)** | `[ADA: src/engine/timeline.ts]` | Urutan giliran dihitung dari `10000 / effectiveSPD`. Unit mencapai `AV = 0` bertindak; setelah aksi normal selesai, AV direset ke `BaseAV`. Seri AV diselesaikan lewat SPD lebih tinggi, lalu `initiativeSide`, lalu `slotIndex`. |
| **Skill Point Tim (SP)** | `[ADA: src/engine/battleEngine.ts]` | Awal `3` SP (maks `5`, dapat naik ke `6` lewat Surge Card `emergency_conduit`). `Basic` `+1` SP, `Guard` `+1` SP, `Skill` `-1` SP, `Ultimate` `0` SP. |
| **Energi Ultimate** | `[ADA: src/engine/resolver.ts, src/engine/battleEngine.ts]` | Kapasitas `0 - 100`. `Basic` `+20`, `Skill` `+30`, `Guard` `+15`, terkena hit langsung `+10`, unggul Domain `+10` (sekali per aksi), skor KO `+15`. |
| **Ultimate Interrupt** | `[ADA: src/engine/battleEngine.ts]` | Saat Energi `100` dan unit tidak terkena `Stun`, `Seal`, atau `Hantaman Balik` Rite, Ultimate dapat dimasukkan ke `interruptQueue` kapan saja tanpa mereset AV giliran normal unit tersebut. Ultimate melewati `Taunt` (`src/engine/resolver.ts`). |
| **Guard** | `[ADA: src/engine/battleEngine.ts]` | Bertahan sampai awal giliran unit berikutnya: `-35%` damage diterima (`src/engine/resolver.ts`), `+1` SP, `+15` Energi, dan menjadi satu-satunya aksi yang menghapus **Beban** selama pertempuran berlangsung. |
| **Pratinjau Aksi & Ghost AV** | `[ADA: src/engine/resolver.ts:1178-1497]` | Sebelum pemain mengonfirmasi aksi, mesin menghitung estimasi damage non-crit/crit, peluang CC, pemecahan Shield/Charging, pemicuan Crossphase, dan pergeseran antrean AV. |

---

## 2. Segitiga Domain `[ADA: src/data/domains.ts]`

Tiga Domain membentuk segitiga keunggulan: **`Kinetic > Flux > Arcane > Kinetic`**.
- **Unggul (`advantage`):** `1.20x` damage (`+20%`) dan `+10` Energi tambahan sekali per aksi.
- **Netral (`neutral`):** `1.00x` damage.
- **Lemah (`disadvantage`):** `0.80x` damage (`-20%`).

---

## 3. Tanda Faksi: Vector Lock & Rite Sigil

Tema tanda: Axiom membaca **yang akan terjadi**, Rite menahan **yang sudah ada**. Efek pasif tanda sengaja dibuat kecil agar identitas skill masing-masing karakter tetap menonjol.

| Aspek | Vector Lock (Axiom) | Rite Sigil (Rite) | Status |
| :--- | :--- | :--- | :---: |
| **Maksimum Stack** | `3` stack | `1` stack | `[ADA: src/engine/resolver.ts:629-668]` |
| **Durasi** | `2` giliran target | `2` giliran target | `[ADA: src/data/characters.ts]` |
| **Efek Pasif** | `DEF -5%` per stack (maks `-15%`) | Pemulihan HP dan Shield yang diterima `-25%` | `[ADA: src/engine/resolver.ts]` |
| **Efek Tema** | Aksi dan sasaran musuh berikutnya terlihat di UI | Menekan pemulihan dan benteng lawan | `[ADA: src/engine/ai.ts, src/ui/screens/BattleScreen.tsx]` |
| **Pemicu Crossphase** | `Skill` atau `Ultimate` Rite -> **Crossphase: Collapse**, memakai `1` stack | `Skill` atau `Ultimate` Axiom -> **Crossphase: Fracture**, memakai seluruh Sigil | `[ADA: src/engine/battleEngine.ts]` |

### Aturan Edge-Case Tanda
1. **Pengurangan Durasi `[ADA: src/engine/battleEngine.ts:293-339, 1309-1310]`:** Durasi `Vector Lock` dan `Rite Sigil` berkurang `1` pada **akhir giliran unit yang membawa tanda tersebut** (`tickEndOfTurnStatuses`). Jika tanda diterapkan ulang sebelum habis, durasi disegarkan ke `max(sisa, durasiBaru)`.
2. **Basic Attack Tidak Memicu Reaksi `[ADA: src/engine/resolver.ts:433]`:** Hanya `Skill` dan `Ultimate` yang dapat memicu Crossphase. `Basic` tetap dapat memasang tanda (jika skill Basic-nya memiliki status tanda) tanpa meledakkan tanda lawan yang sudah ada.
3. **Target Membawa Dua Tanda Sekaligus `[ADA: src/engine/resolver.ts:436-441]`:** Pengecekan reaksi hanya melihat tanda **faksi lawan** dari penyerang.
   - Jika target membawa `Vector Lock` dan `Rite Sigil`, lalu diserang `Skill`/`Ultimate` Axiom: hanya `Rite Sigil` yang terpakai memicu `Crossphase: Fracture`; tumpukan `Vector Lock` tetap utuh (dan dapat bertambah bila skill Axiom juga memasang `Vector Lock`).
   - Sebaliknya, jika diserang `Skill`/`Ultimate` Rite: hanya `1` stack `Vector Lock` yang terpakai memicu `Crossphase: Collapse`; `Rite Sigil` tetap utuh.
4. **Serangan AoE dan Blast `[ADA: src/engine/battleEngine.ts:906-907]`:** Resolusi berjalan per target (`primary` lalu `adjacent`). Setiap target bertanda lawan yang terkena serangan area memicu reaksi Crossphase dan mengonsumsi tandanya masing-masing secara independen.
5. **Saat Target KO `[ADA: src/engine/resolver.ts:1122-1126, src/engine/battleEngine.ts:721]`:**
   - Begitu HP target mencapai `0`, seluruh status dan tanda pada target dihapus (`statuses = []`).
   - Pada `Crossphase: Fracture`, bila pukulan awal langsung membuat target KO, ledakan True Damage susulan tidak dipicu pada target mati.
   - Pada `Crossphase: Collapse`, bonus damage `+25%` dihitung sejak pukulan awal; jika pukulan awal menumbangkan target, `1` stack tetap dianggap terpakai dan penyerang tetap memperoleh `+10` Energi.
6. **Cleanse `[ADA: src/engine/resolver.ts:43-51, 711-766]`:** `Vector Lock` dan `Rite Sigil` termasuk kategori debuff, sehingga dapat dihapus oleh `Cleanse` (urutan prioritas Cleanse mendahulukan Hard CC `Stun`/`Seal`, baru debuff lain).
7. **Pratinjau UI Sebelum Konfirmasi `[ADA: src/engine/resolver.ts, src/ui/components/TacticalPreviewBar.tsx, src/ui/screens/BattleScreen.tsx]`:** Saat pemain membidik musuh bertanda lawan memakai `Skill`/`Ultimate`, HUD menampilkan penanda `Tanda akan terpakai` (`willConsumeMark`) sebelum konfirmasi.
8. **AI Intent Awal untuk Efek Tema Vector Lock `[ADA: src/engine/ai.ts, src/engine/battleEngine.ts]`:** Mesin menghitung `plannedIntent` untuk tiap musuh di awal wave dan setiap akhir giliran musuh, lalu mengevaluasi ulang secara deterministik hanya jika sasaran atau kondisi legal berubah (`Taunt`, `Seal`, atau target KO). Saat musuh membawa `>= 1` stack `Vector Lock`, HUD menampilkan aksi dan sasaran berikutnya di atas bar musuh.

---

## 4. Reaksi Crossphase

| Reaksi | Pemicu | Konsumsi Tanda | Efek | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Crossphase: Fracture** | `Skill` / `Ultimate` Axiom ke target ber-`Rite Sigil` | Menghabiskan `Rite Sigil` | True Damage `min(12% Max HP target, 140% effectiveATK penyerang)` + mundur `15%` AV target + `+30` Stagger + memecah **Cangkang Celah** permanen + mematahkan `Charging` kompatibel. | `[ADA: src/engine/battleEngine.ts]` |
| **Crossphase: Collapse** | `Skill` / `Ultimate` Rite ke target ber-`Vector Lock` | Mengurangi `1` stack `Vector Lock` | `+25%` bonus damage pada pukulan pemicu + `+10` Energi penyerang + memperpanjang semua debuff aktif pada target `+1` giliran + `+30` Stagger + memecah **Cangkang Celah** permanen + mematahkan `Charging` kompatibel. | `[ADA: src/engine/battleEngine.ts]` |

---

## 5. Paksa, Beban, dan Hantaman Balik `[ADA: src/engine/resolver.ts, src/engine/battleEngine.ts]`

Mekanik risiko-imbalan ini menerjemahkan batas fisiologis *Neural Burn* (Axiom) dan *Salt Calcification* (Rite) ke dalam keputusan giliran.

### 5.1 Aturan Inti
- **Ruang Lingkup:** **Paksa** hanya berlaku untuk aksi **`Skill`** (bukan `Basic`, `Guard`, atau `Ultimate`).
- **Biaya HP:** Memakai Paksa langsung memotong **`10%` HP maksimum** pengguna sebelum skill dieksekusi. Biaya ini **tidak bisa membuat KO** (jika HP pengguna `<= 10%` HP maksimum, HP tersisa tepat `1`).
- **Aturan SP & Bonus:**
  - Jika **`SP >= 1`**: pemain tetap membayar `1` SP, dan seluruh keluaran skill (damage, heal, atau shield) mendapat **`+25%` hasil**.
  - Jika **`SP = 0`**: skill tetap keluar **gratis (`0` SP)** tanpa bonus `+25%`.
- **Beban (`0` atau `1`):**
  - Setelah memakai Paksa, `Beban` unit menjadi `1`.
  - **Beban tidak hilang karena lewat giliran, pergantian wave, atau Cleanse.**
  - **Hanya aksi `Guard`** yang menghapus `Beban` kembali ke `0` di tengah pertempuran. `Beban` otomatis reset ke `0` saat stage selesai.
- **Efek Saat `Beban = 1`:**
  - **Axiom ("masa depan terpinjam"):** giliran berikutnya datang **`10%` lebih lambat** (`BaseAV * 1.10` pada reset AV akhir giliran selama `Beban = 1`).
  - **Rite ("masa lalu menempel"):** pemulihan HP yang diterima unit tersebut **`-20%`**.
- **Hantaman Balik (Memakai Paksa Lagi Saat `Beban = 1`):**
  - Skill tetap keluar sepenuhnya (tetap membayar `10%` HP maks dan aturan SP di atas), **lalu Hantaman Balik langsung aktif**. `Beban` tetap bernilai `1`.
  - **Axiom:** giliran berikutnya mundur tambahan **`40%` AV** (`applyAvPushback(actor, 40)` setelah reset AV akhir giliran).
  - **Rite:** pada giliran berikutnya unit tersebut **hanya bisa memilih `Basic` atau `Guard`** (`Skill`, `Paksa`, dan `Ultimate` ikut terkunci selama Hantaman Balik aktif).
- **Aturan Passive Karakter:** Passive karakter boleh memodifikasi besaran angka (mis. meringankan biaya HP atau persentase penalti), tetapi **tidak boleh meniadakan kewajiban memakai `Guard` untuk menghapus `Beban`**.

### 5.2 Contoh Alur 4 Giliran: Faksi Axiom (Kaelen, `SPD 112`, `BaseAV = 89.3`)

Asumsi awal: `Kaelen` `HP 1050/1050`, `Beban = 0`, `Energi = 60`, `Team SP = 1`.

1. **Giliran 1 (Paksa pertama saat `SP = 1`):**
   - Pemain menyalakan **Paksa** pada `Rail Trajectory`.
   - Biaya: `-105 HP` (sisa `945`), `-1 SP` (sisa `0`). Skill keluar dengan **`+25%` damage**, memasang `1 Vector Lock`, `Energi` naik `60 -> 90` (`+30`).
   - `Beban` menjadi **`1`**. Di akhir giliran, karena efek Beban Axiom ("masa depan terpinjam"), reset AV Kaelen menjadi `89.3 * 1.10 = 98.2 AV` (datang `10%` lebih lambat).
2. **Di Tengah Antrean (Sebelum Giliran 2, Musuh memukul Kaelen):**
   - Kaelen menerima hit (`Energi 90 -> 100`). Pemain langsung menekan **Ultimate (`Zero-Point Railgun`)** di tengah antrean!
   - **Interaksi Ultimate:** `Ultimate` bukan `Skill`, sehingga **tidak** bisa di-Paksa, **tidak** memicu Hantaman Balik, **tidak** menghapus `Beban` (`Beban` tetap `1`), dan **tidak** mereset sisa AV Kaelen yang sedang berjalan menuju Giliran 2.
3. **Giliran 2 (Paksa kedua saat `Beban = 1` dan `SP = 0` -> Hantaman Balik!):**
   - Pemain terpaksa mengeksekusi target kritis saat `SP = 0`, jadi menyalakan **Paksa** lagi pada `Rail Trajectory`.
   - Biaya: `-105 HP`, `0 SP` (keluar gratis, tanpa bonus `+25%`). Skill tetap mendarat penuh.
   - Karena `Beban` sudah `1`, **Hantaman Balik Axiom** aktif di akhir giliran: AV direset dengan penalti Beban (`98.2`) lalu mundur tambahan `40%` (`+35.7`) -> total **`133.9 AV`**. `Beban` tetap **`1`**.
4. **Giliran 3 (`Guard` untuk menghapus Beban):**
   - Setelah menunggu antrean panjang, Kaelen memilih **`Guard`**.
   - Kaelen mendapat `-35%` damage diterima, `+1 SP`, `+15 Energi`, dan **`Beban` turun dari `1` ke `0`**. Di akhir giliran, reset AV kembali normal **`89.3 AV`**.
5. **Giliran 4 (Pulih Penuh):**
   - Kaelen bertindak dengan `Beban = 0` dan ritme AV normal (`89.3`).

### 5.3 Contoh Alur 4 Giliran: Faksi Rite (Isolde, `HP 1010`, `Beban = 0`, `Energi = 70`, `Team SP = 2`)

1. **Giliran 1 (Paksa pertama saat `SP = 2`):**
   - Pemain menyalakan **Paksa** pada `Crimson Cascade` (`Blast`).
   - Biaya: `-101 HP` (sisa `909`), `-1 SP` (sisa `1`). Skill keluar dengan **`+25%` damage**, memasang `Rite Sigil`, `Energi` naik `70 -> 100`.
   - `Beban` menjadi **`1`**. Mulai saat ini, jika Dante menyembuhkan Isolde sebesar `300 HP`, efek Beban Rite ("masa lalu menempel", `-20%` heal diterima) memangkasnya menjadi **`240 HP`** (dan Cleanse dari Dante **tidak** menghapus `Beban`).
2. **Di Tengah Antrean (Sebelum Giliran 2, Kaelen memasang `Vector Lock`):**
   - Pemain memicu **Ultimate (`Pyre of the Seventh Seal`)** milik Isolde di tengah antrean untuk meledakkan `Crossphase: Collapse`!
   - **Interaksi Ultimate:** Ultimate tetap legal meski `Beban = 1`, tidak memicu Hantaman Balik, dan tidak mengubah status `Beban = 1`.
3. **Giliran 2 (Paksa kedua saat `Beban = 1` dan `SP = 1` -> Hantaman Balik!):**
   - Pemain menyalakan **Paksa** lagi pada `Crimson Cascade`. Biaya `-101 HP`, `-1 SP`, skill tetap keluar dengan **`+25%` damage**.
   - **Hantaman Balik Rite** langsung menempel untuk giliran berikutnya (`backlash_lock`), dan `Beban` tetap **`1`**.
4. **Giliran 3 (Terkunci ke `Basic` / `Guard` -> Memilih `Guard`):**
   - Saat Giliran 3 tiba, tombol `Skill`, `Paksa`, dan `Ultimate` ikut terkunci oleh Hantaman Balik Rite; Isolde hanya bisa memilih `Basic` atau `Guard`.
   - Isolde memilih **`Guard`**: mendapat `+1 SP`, `+15 Energi`, pertahanan `-35%`, dan **`Beban` terhapus kembali ke `0`**. Penguncian Hantaman Balik selesai di akhir giliran.
5. **Giliran 4 (Pulih Penuh):**
   - Isolde kembali bebas memakai `Skill`, menerima `100%` pemulihan HP dari Dante/Lyra, dan `Beban = 0`.

---

## 6. Cangkang Celah (`Seam Shell`) `[ADA: src/engine/resolver.ts, src/engine/battleEngine.ts]`

- **Fungsi:** Pelindung anomali yang membungkus musuh yang terpapar Fault (dimulai dari *Cinder Effigy-Husk*).
- **Reduksi Damage:** Selama `Cangkang Celah` aktif, seluruh serangan biasa (`Basic`, `Skill`, maupun `Ultimate` non-reaksi) hanya menghasilkan **`25%` damage** (tetap menerapkan tanda seperti `Vector Lock` atau `Rite Sigil`).
- **Cara Memecahkan:** **Satu pemicuan reaksi Crossphase** (`Fracture` atau `Collapse`) langsung memecahkan `Cangkang Celah` secara permanen **hingga akhir pertempuran** (tidak pulih kembali).
- **Kemunculan Naratif:**
  - Pertama terlihat di **Stage 2** (*Jalur Dermaga Kanal Cinder*), ketika hanya ada Kaelen dan Sera (keduanya Axiom) sehingga pemain merasakan langsung betapa tidak mempannya serangan satu disiplin dan fokus pada objektif bertahan/evakuasi.
  - Pertama dapat dipecahkan di **Stage 3** (*Plaza Dampening Pylon 3*), saat Lyra dan Dante bergabung membentuk **Jangkar Silang** dan membuka reaksi Crossphase.

---

## 7. Komposisi Tim & Bonus Tim

| Situasi | Aturan Komposisi | Status |
| :--- | :--- | :---: |
| **Stage 1** | Kaelen saja (`1` unit). | `[ADA: src/data/stages.ts]` |
| **Stage 2** | Kaelen dan Sera (`2` unit). | `[ADA: src/data/stages.ts]` |
| **Stage 3** | Kaelen, Sera, Lyra, dan Dante (`4` unit tetap). | `[ADA: src/data/stages.ts]` |
| **Stage 4 ke atas** | `4` orang, **wajib minimal `1` Axiom dan `1` Rite** (alasan dunia: **Jangkar Silang**, lihat [docs/world/cosmology.md](../world/cosmology.md)). | `[ADA: src/data/stages.ts, src/engine/draftEngine.ts]` |
| **Simulasi Jangkar Silang** (Draft lokal / sparring pasca-Stage 10) | Aturan sama: `4` orang, minimal `1` Axiom dan `1` Rite (dengan pengaman draft bebas deadlock). | `[ADA: src/engine/draftEngine.ts, src/ui/screens/LocalDraftScreen.tsx]` |

- **Bonus Tim berbasis rasio (`3+1`, `2+2`, `1+3`):** Ditunda sampai roster aktif pemain melebihi `4` karakter dan berstatus `[TARGET]`. Di kode saat ini (`src/engine/battleEngine.ts:53-63`), `determineTeamResonance` masih menghitung `cross_phase`, `axiom_overclock`, dan `crimson_litany` (yang disembunyikan di UI Babak I oleh `allowTeamBonusUi: false` di `src/config/contentGate.ts:19`).

---

## 8. Stagger Gauge, Charging, & Babak Boss

- **Charging (`channeling`) `[ADA: src/engine/battleEngine.ts:431-464, 532-578]`:** Elite dan Boss memiliki aksi bertelegraf yang dimulai 1 giliran sebelum dilepas (tanpa biaya SP saat dilepas). Mematahkan `Charging` memicu **`Staggered`** (`-DEF`).
- **Stagger Gauge Universal `[ADA: src/engine/resolver.ts, src/engine/battleEngine.ts]`:** Setiap musuh memiliki bar ketahanan **Stagger** di bawah bar HP (`Regular 60`, `Elite 120`, `Boss 240`). Serangan Domain unggul (`Basic 10`, `Skill 20`, `Ultimate 30`) dan reaksi Crossphase (`+30` apa pun Domain-nya) mengikis bar ini. Saat habis, target terkena **`Staggered`** (`AV` mundur `25%`, `DEF -20%`, dan otomatis membatalkan `Charging`), lalu bar pulih penuh di awal giliran target sesudah `Staggered` berakhir.
- **Babak Boss (`bossPhase`) `[ADA: src/engine/resolver.ts:918-963]`:** Boss puncak berganti Babak saat HP melewati ambang (mis. `<= 50%` HP pada *Archon of the Severed Meridian*: pindah ke Domain `Flux`, menghapus debuff, dan langsung masuk `Charging: Total Convergence`).
