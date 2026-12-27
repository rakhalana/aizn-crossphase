# Glossary & Terminology Contract (`docs/GLOSSARY.md`)

Dokumen ini mengunci seluruh istilah resmi di **Aizn Zero: Crossphase** mulai Fase 0.

## 1. Aturan Penamaan

1. **1 istilah = 1 arti.** Tidak ada kata yang dipakai untuk dua mekanik berbeda.
2. **Label UI memakai kata yang mudah dipahami.** Istilah lore boleh menjadi bumbu deskripsi, bukan label utama tombol atau badge.
3. **1 tempat = 1 nama** di Map, Detail Stage, Cutscene, Battle, dan Hasil.
4. **Ganti label tampilan, bukan ID internal.** ID di kode dan data save (seperti domain `'phase'` atau reaksi `'phase_fracture'`) tetap dipertahankan agar migrasi save aman.
5. **Kata `Zero`** hanya dipakai untuk hal yang terkait insiden *Year Zero* (judul game, *Zero-Meridian Map*, *Zero-Meridian Emblem*).
6. **Nama diri tidak diterjemahkan** (nama hero, musuh, tempat, dan nama skill tetap dalam bahasa aslinya saat mode Bahasa Indonesia aktif).

---

## 2. Daftar Istilah Terkunci & Anggaran Tahap Pengenalan

Target anggaran Bab 1: **16 istilah** yang diperkenalkan bertahap di 6 titik (bukan sekaligus sebelum battle pertama).

| Istilah (EN) | Istilah (ID) | Arti Tunggal | ID Internal | Ikon / Ciri Visual | Tahap Pertama Muncul |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **HP** | **HP** | Nyawa unit; mencapai 0 = KO. | `hp` / `maxHp` | Bar hijau/merah + angka | Tutorial (T0) |
| **SP** | **SP** | Poin skill bersama milik tim (Basic +1, Skill -1, maks 5). | `sp` / `maxSp` | Manik perunggu SP di tengah bawah | Tutorial (T0) |
| **Ultimate** | **Ultimate** | Jurus puncak yang bisa dipakai kapan saja saat energi 100%. | `ultimate` / `energy` | Cincin energi di potret hero | Tutorial (T0) |
| **Domain** (`Kinetic` / `Flux` / `Arcane`) | **Domain** (`Kinetic` / `Flux` / `Arcane`) | Segitiga elemen keunggulan: `Kinetic > Flux > Arcane > Kinetic`. | `'kinetic'`, `'phase'`, `'arcane'` | 3 chevron (`KIN`), 2 cincin (`FLX`), halo (`ARC`) | Tutorial (T0) |
| **Stagger** / **Staggered** | **Stagger** / **Staggered** | Bar ketahanan musuh; saat habis musuh terdorong mundur, `DEF` turun, dan `Charging` batal. | `stagger` / `'staggered'` | Bar kuning-emas di bawah HP musuh | Tutorial (T0) *(engine di Fase 1)* |
| **Vector Lock** | **Vector Lock** | Tanda faksi Axiom pada musuh; memicu `Collapse` saat terkena skill/ultimate Rite. | `'vector_lock'` | Ikon target sudut teal | Stage 1 |
| **Rite Sigil** | **Rite Sigil** | Tanda faksi Rite pada musuh; memicu `Fracture` saat terkena skill/ultimate Axiom. | `'rite_sigil'` | Ikon segel perunggu-merah | Stage 1 |
| **Crossphase** (`Fracture` / `Collapse`) | **Crossphase** (`Fracture` / `Collapse`) | Reaksi ledakan saat skill/ultimate satu faksi mengenai target bertanda faksi lawan. | `'phase_fracture'`, `'resonant_collapse'` | Kilat `#CFC6F0` + banner `CROSSPHASE: FRACTURE` / `COLLAPSE` | Stage 1 |
| **Level** | **Level** | Tingkat pertumbuhan permanen hero dari XP battle. | `heroProgress.level` | Badge `Lv.` di kartu hero | Safehouse Pertama *(Fase 1)* |
| **Tuning** | **Tuning** | Pilihan cabang skill A atau B per hero (buka di Lv 5, ganti gratis). | `skillBranch` (`'A'` / `'B'`) | Ikon cabang A/B di panel Build | Safehouse Pertama *(Fase 1)* |
| **Charging** | **Charging** | Musuh sedang mengisi serangan besar yang bisa dibatalkan sebelum dilepas. | `'channeling'` | Ikon peringatan + hitung mundur | Stage 2 |
| **Surge Card** | **Surge Card** | Kartu bonus taktis yang dipilih di tengah stage multi-wave. | `SurgeCardId` | Modal 3 kartu bergambar | Stage 2 |
| **Boss Phase** | **Fase Boss** | Perubahan pola serangan boss saat HP melewati ambang tertentu. | `bossPhase` | Transisi banner boss | Stage 3 |
| **Focus** | **Focus** | Pilihan spesialisasi stat hero: `Speed Focus`, `Attack Focus`, atau `Resist Focus` (buka di Lv 10, ganti gratis). | `statTuning` (`'spd'`, `'atk'`, `'eff_res'`) | 3 ikon stat di panel Build | Stage 3 *(Fase 1)* |
| **Overdrive** | **Overdrive** | Peningkatan permanen efek Ultimate hero (buka di Lv 15 + Shards). | `ultOverdrive` | Ikon mahkota Ultimate di panel Build | Setelah Lv 15 *(Fase 1)* |
| **Shards** | **Shards** | Satu-satunya mata uang progresi dari battle (untuk batas Level, Overdrive, dan unlock dini hero di Fase 6). | `shards` | Ikon kristal perunggu | Setelah Lv 15 / Stage 1 Reward |
| **Team Bonus** *(disembunyikan di Bab 1)* | **Bonus Tim** | Efek komposisi tim (`Crossphase`, `Axiom Overclock`, `Crimson Litany`); tampil saat roster `>= 5` hero final. | `TeamResonanceKind` | Lencana bonus tim di Safehouse | Fase 7 (Roster 10 Hero) |
| **Emblem** *(pasca-Stage 8)* | **Emblem** | Tanda penghargaan penyelesaian kampanye penuh dan tantangan endgame. | `zeroMeridianEmblem` | Medali perunggu di Title | Fase 7 (Stage 8) |

---

## 3. Tabel Ganti Nama Resmi (Label UI & Data)

| Label Lama | Masalah | Label Baru | Status Fase 0 |
| :--- | :--- | :--- | :---: |
| Domain `Phase` (`PHS`) | Bentrok dengan *Phase Fracture*, *Crossphase*, fase boss, dan *Phase Firewall* | **`Flux`** (`FLX`) | Diterapkan |
| `Phase Fracture` / `Resonant Collapse` | Panjang dan memuat kata `Phase` ganda | **`Crossphase: Fracture`** / **`Crossphase: Collapse`** | Diterapkan |
| `Channel` / `Channeling` | Terlalu teknis | **`Charging`** | Diterapkan di UI |
| `Velocity Calibration` / `Output Overdrive` / `Phase Firewall` | Mengulang kata `Overdrive` dan `Phase` | **`Speed Focus`** / **`Attack Focus`** / **`Resist Focus`** | Diterapkan |
| `Seam Safehouse` / `Safehouse Prep` / `Regroup at Safehouse` | 4 nama berbeda untuk 1 layar | **`Safehouse`** (dan judul kalah: **`Defeat`**) | Diterapkan |
| `Squad Resonance` | Tidak relevan saat 4 hero tetap | Disembunyikan di Bab 1; kembali sebagai **`Team Bonus`** di Fase 7 | Diterapkan |
| `Codex` | Mencampur roster hero dan arsip lore | Dipecah menjadi **`Roster`** + **`Archive`** di Fase 2 | Terjadwal Fase 2 |
| `Field Modules` / `AP` | AP temporer diganti progresi permanen | **`Build`** (`Tuning`, `Focus`, `Overdrive`) di Fase 1-2 | Terjadwal Fase 1-2 |
| `Axiom Rail-Hound` | Membingungkan karena 2 hero pemain juga Axiom | **`Hijacked Rail-Hound`** | Diterapkan |
| `Orthogonal Executioner` / `Orthogonal High Cantor` | Prefix antagonis tidak seragam | **`Choir Executioner`** / **`Choir High Cantor`** | Diterapkan |
| `Adjudicator Malakor` (boss) vs `Malakor Veyne` (hero) | Terlihat seperti dua tokoh berbeda | **`Malakor Veyne, High Adjudicator`** | Diterapkan |
| `Crossphase Zero Sanctum` | Mengulang `Crossphase` dan `Zero` | **`Meridian Sanctum`** | Diterapkan |

---

## 4. Nama Lokasi Tunggal (Map, Detail Stage, Battle, Hasil)

Setiap node Map wajib memakai nama stage kanonik dari `src/data/stages.ts`:

| Stage | Nama Tunggal | Wilayah | Status Konten |
| :-: | :--- | :--- | :---: |
| 1 | **Axiom Yard** | Axiom Bank | Aktif (Greybox -> Final di Fase 4) |
| 2 | **Mag-Rail Conduit 09** | Axiom Bank | Tersembunyi (Buka di Fase 5) |
| 3 | **Salt-Rune Vault** | Rite Bank | Tersembunyi (Buka di Fase 5) |
| 4 | **Iron Spire Bastion** | Axiom Bank | Tersembunyi (Buka di Fase 6) |
| 5 | **Cursed Gallery of St. Ash** | Rite Bank | Tersembunyi (Buka di Fase 6) |
| 6 | **Vector Convergence Plaza** | Seam | Tersembunyi (Buka di Fase 6) |
| 7 | **Twin Theorem Collider Bridge** | Seam | Tersembunyi (Buka di Fase 7) |
| 8 | **Meridian Sanctum** | Seam | Tersembunyi (Buka di Fase 7) |
