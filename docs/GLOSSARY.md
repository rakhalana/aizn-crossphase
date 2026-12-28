# Glosarium Resmi (`docs/GLOSSARY.md`)

Dokumen ini memuat **istilah resmi saja** yang dipakai pada seluruh dokumen desain, UI, dialog, dan terjemahan **Aizn Zero: Crossphase**.

Aturan dasar:
1. **Satu istilah = satu arti.**
2. **Label tombol memakai bahasa yang jelas.** Jargon lore (*Substrate*, *Cortical Slide-Rule*, *Cinnabar Halite*, *Neural Burn*, *Salt Calcification*) hanya dipakai di dialog, teks rasa, dan Archive.
3. **Nama diri tidak diterjemahkan** (nama tokoh, lokasi, musuh, dan nama skill tetap dalam bahasa aslinya pada mode ID maupun EN).
4. **Satu lokasi = satu nama** di Map, Detail Stage, Cutscene, Battle, dan Layar Hasil.

---

## 1. Istilah Mekanik & Tempur

| Label ID | Label EN | Arti Tunggal | Tahap Pertama Muncul |
| :--- | :--- | :--- | :--- |
| **HP** | **HP** | Nyawa unit; mencapai `0` berarti KO. | Stage 1 |
| **SP** | **SP** | Poin skill bersama milik tim (`Basic` / `Guard` `+1`, `Skill` `-1`, maks `5`). | Stage 1 |
| **Ultimate** | **Ultimate** | Jurus puncak saat Energi penuh (`100%`) yang dapat dipakai memotong antrean giliran. | Stage 1 |
| **Guard** | **Guard** | Aksi bertahan (`-35%` damage diterima, `+1` SP, `+15` Energi) yang sekaligus menghapus **Beban**. | Stage 1 |
| **Vector Lock** | **Vector Lock** | Tanda faksi Axiom pada musuh (maks `3` stack, `2` giliran): `-5%` DEF per stack dan menyingkap aksi serta sasaran musuh berikutnya. | Stage 1 |
| **AV (Action Value)** | **AV (Action Value)** | Nilai jarak giliran berbasis `SPD`; unit dengan AV `0` bertindak lebih dulu. | Stage 2 |
| **Domain** (`Kinetic` / `Flux` / `Arcane`) | **Domain** (`Kinetic` / `Flux` / `Arcane`) | Segitiga keunggulan elemen: `Kinetic > Flux > Arcane > Kinetic` (`+20%` / `-20%` damage). | Stage 2 |
| **Paksa** | **Push** | Memaksakan `Skill` dengan biaya `10%` HP maks (bisa gratis saat `0` SP, atau `+25%` output saat `>= 1` SP), meninggalkan **Beban**. | Stage 2 |
| **Beban** | **Strain** | Akibat `Paksa` (nilai `0` atau `1`). Tidak hilang oleh waktu, wave, atau Cleanse; hanya dihapus lewat `Guard`. | Stage 2 |
| **Hantaman Balik** | **Backlash** | Hukuman jika memakai `Paksa` lagi saat `Beban = 1` (Axiom: giliran berikutnya mundur `40%`; Rite: giliran berikutnya hanya bisa `Basic` atau `Guard`). | Stage 2 |
| **Cangkang Celah** | **Seam Shell** | Pelindung pada musuh anomali; serangan biasa hanya memberi `25%` damage, pecah permanen oleh satu reaksi **Crossphase**. | Stage 2 (terlihat), Stage 3 (dipecahkan) |
| **Rite Sigil** | **Rite Sigil** | Tanda faksi Rite pada musuh (`1` stack, `2` giliran): pemulihan HP dan Shield yang diterima `-25%`. | Stage 3 |
| **Crossphase: Fracture** | **Crossphase: Fracture** | Reaksi saat `Skill`/`Ultimate` Axiom mengenai target ber-`Rite Sigil` (menghabiskan `Rite Sigil`, memberi True Damage + mundur AV + memecah Cangkang Celah). | Stage 3 |
| **Crossphase: Collapse** | **Crossphase: Collapse** | Reaksi saat `Skill`/`Ultimate` Rite mengenai target ber-`Vector Lock` (memakai `1` stack, memberi bonus damage + Energi + perpanjang debuff + memecah Cangkang Celah). | Stage 3 |
| **Stagger** / **Staggered** | **Stagger** / **Staggered** | Bar ketahanan musuh; saat habis musuh mundur AV, DEF turun, dan `Charging` batal. | Stage 3 / Stage 4 |
| **Charging** | **Charging** | Status musuh sedang mengisi serangan besar bertelegraf yang bisa dibatalkan sebelum dilepas. | Stage 4 / Stage 5 |
| **Surge Card** | **Surge Card** | Kartu bonus taktis yang dipilih di tengah stage multi-wave. | Stage 4 |
| **Babak Boss** | **Boss Form** | Perubahan wujud atau pola serangan boss saat HP melewati ambang tertentu. | Stage 5 / Stage 10 |
| **Adegan Ultimate** | **Ultimate Scene** | Latar sinematik khusus milik hero saat fase puncak Ultimate berlangsung. | Stage 1 |

---

## 2. Istilah Progresi, Mode & Komposisi

| Label ID | Label EN | Arti Tunggal | Tahap Pertama Muncul |
| :--- | :--- | :--- | :--- |
| **Safehouse** | **Safehouse** | Markas netral di Depot Trem Kanal Cinder untuk mengatur formasi dan Build hero. | Pasca-Stage 3 |
| **Level** | **Level** | Pertumbuhan permanen stat dasar hero dari XP pertempuran. | Pasca-Stage 1 |
| **Tuning** | **Tuning** | Pilihan cabang peningkatan Skill (`A` atau `B`) per hero; dapat diganti gratis di Safehouse. | Level 5 |
| **Focus** | **Focus** | Pilihan spesialisasi stat hero (`Speed Focus`, `Attack Focus`, `Resist Focus`); dapat diganti gratis. | Level 10 |
| **Overdrive** | **Overdrive** | Peningkatan permanen efek `Ultimate` hero menggunakan Shards. | Level 15 |
| **Shards** | **Shards** | Mata uang progresi dari pertempuran untuk batas Level dan `Overdrive`. | Pasca-Stage 1 |
| **Bonus Tim** | **Team Bonus** | Efek komposisi rasio regu (`3+1`, `2+2`, `1+3`) setelah roster melebihi 4 hero. | Pasca-Stage 4 `[TARGET]` |
| **Simulasi Jangkar Silang** | **Cross Anchor Simulation** | Mode draft lokal / sparring pasca-Stage 10 dengan aturan komposisi minimal `1` Axiom dan `1` Rite. | Pasca-Stage 10 |
| **Roster** | **Roster** | Layar profil, skill, Build, dan cerita 10 hero playable. | Stage 1 |
| **Archive** | **Archive** | Layar catatan dunia, musuh, glosarium, dan buku pengetahuan. | Stage 1 |

---

## 3. Istilah Dunia & Cerita

| Label ID | Label EN | Arti Tunggal | Catatan Pemakaian |
| :--- | :--- | :--- | :--- |
| **Geser** | **Drift** | Gangguan waktu dekat Fault saat Pylon padam: operator Axiom tergelincir ke depan, praktisi Rite tergelincir ke belakang. | Diperkenalkan bertahap di Stage 2-3 |
| **Jangkar Silang** | **Cross Anchor** | Fenomena dua disiplin berbeda yang berdekatan saling menahan dari `Geser`. | Ditemukan di Stage 3 |
| **Concordat** | **Meridian Concordat** | Perjanjian gencatan senjata Tahun 1 ZM yang melarang unit tempur campuran Axiom-Rite. | Stage 3 |
| **Piagam Sementara** | **Provisional Charter** | Pengakuan hukum sementara (90 hari) atas regu campuran 10 orang di akhir Arc 1. | Stage 10 |
| **Aizn** | **Aizn** | Kata penambang lama untuk "celah yang berdengung"; muncul di prasasti Wabah Garam dan kode proyek Axiom. | Misteri; arti penuh disimpan pasca-Arc 1 |

---

## 4. Nama Resmi 10 Stage Arc 1 (*Malam Pylon Terputus*)

| Stage | Nama Lokasi Tunggal | Judul Episode | Wilayah |
| :-: | :--- | :--- | :--- |
| **1** | **Axiom Yard** | Satu Nada Hilang | Axiom Bank |
| **2** | **Jalur Dermaga Kanal Cinder** | Yang Terlihat Tiga Detik Lebih Cepat | Tepi Seam |
| **3** | **Plaza Dampening Pylon 3** | Jangkar | Seam |
| **4** | **Mag-Rail Conduit 09** | Daya yang Disedot | Axiom Bank |
| **5** | **Salt-Rune Vault** | Orang Dalam di Synod | Rite Bank |
| **6** | **Iron Spire Bastion** | Blokade Pylon | Axiom Bank |
| **7** | **Cursed Gallery of St. Ash** | Boneka Hidup Choir | Rite Bank |
| **8** | **Vector Convergence Plaza** | Evakuasi Kereta Terakhir | Seam |
| **9** | **Twin Theorem Collider Bridge** | Harmonik Kepler-Ashford | Seam |
| **10** | **Meridian Sanctum** | Akhir dari Awal | Sector Aizn-0 |
