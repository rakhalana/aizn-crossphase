# Progresi, Ekonomi, & Mode Tambahan (`docs/combat/progression.md`)

Prinsip inti progresi **Aizn Zero: Crossphase**: **tanpa gacha, tanpa stamina**. Pertumbuhan karakter datang murni dari bermain, dan urutan bergabungnya seluruh 10 hero mengikuti cerita Arc 1 agar buku pengetahuan ([docs/story/00-overview.md](../story/00-overview.md)) selalu konsisten.

---

## 1. Pembukaan Roster Lewat Cerita (Nol Unlock via Shards) `[TARGET]`

Seluruh 10 karakter kampanye terbuka secara berurutan melalui peristiwa cerita dari Stage 1 sampai Stage 9, sehingga pemain sudah memiliki roster penuh 10 orang sebelum menghadapi puncak Stage 10:

| Stage | Karakter Baru yang Bisa Dimainkan | Ukuran Roster | Aturan Regu |
| :-: | :--- | :---: | :--- |
| **Stage 1** | **Kaelen Vance** | `1` | Kaelen saja |
| **Stage 2** | **Sera Kuroda** | `2` | Kaelen, Sera |
| **Stage 3** | **Lyra Ashford**, **Dante Marlowe** | `4` | Kaelen, Sera, Lyra, Dante |
| **Stage 4** | **Isolde Cinder** | `5` | Pilih `4`, minimal `1` Axiom & `1` Rite |
| **Stage 5** | **Dr. Renji Takeda** *(ditemui di Stage 4)* | `6` | Pilih `4`, minimal `1` Axiom & `1` Rite |
| **Stage 6** | **Malakor Veyne** *(berbalik di akhir Stage 5)* | `7` | Pilih `4`, minimal `1` Axiom & `1` Rite |
| **Stage 7** | **Mira Solis** *(ditemui di Stage 6)* | `8` | Pilih `4`, minimal `1` Axiom & `1` Rite |
| **Stage 8** | **Vespera Nyx** *(ditemui di Stage 7)* | `9` | Pilih `4`, minimal `1` Axiom & `1` Rite |
| **Stage 9** | **Noel Axis** *(ditemui di Stage 8)* | `10` | Pilih `4`, minimal `1` Axiom & `1` Rite |
| **Stage 10** | Roster lengkap (`10/10`) | `10` | Pilih `4`, minimal `1` Axiom & `1` Rite |

*(Catatan selisih kode: di `src/data/characters.ts` dan `src/storage/saveStore.ts` saat ini masih terdapat 4 starter dan `unlockCharacterWithShards`; rencana penghapusan dan migrasinya tercatat di [docs/CODE-GAP.md](../CODE-GAP.md).)*

---

## 2. Lapisan Progresi Permanen per Hero `[TARGET]`

Alokasi sementara berbasis AP per stage (`src/data/upgrades.ts:286-382` `[ADA]`) berevolusi menjadi sistem **Build permanen** di Safehouse:

| Lapisan | Cara Membuka | Isi & Aturan | Kaitan Data Kode |
| :--- | :--- | :--- | :--- |
| **Level Hero** (`1 - 30` sepanjang Arc 1) | XP dari setiap pertempuran (semua hero di regu mendapat XP sama; hero cadangan ikut naik sesuai ambang cerita) | Stat dasar (`HP`, `ATK`, `DEF`) meningkat mengikuti kurva halus | `[TARGET]` baru di Save v3 |
| **Batas Level** | Setiap `5` level memakai **Shards** + syarat clear stage tertentu | Mencegah grinding melewati cerita | `[TARGET]` |
| **Tuning** (Cabang Skill A/B) | Terbuka di **Level 5** | Pilih `1` dari `2` cabang penguatan Skill per hero; ganti gratis di Safehouse | `[ADA]` pohon cabang di `CHARACTER_UPGRADE_TREES` (`src/data/upgrades.ts:20-241`) |
| **Focus** (Spesialisasi Stat) | Terbuka di **Level 10** | Pilih `Speed Focus` (`+14 SPD`), `Attack Focus` (`+20% ATK`), atau `Resist Focus` (`+30% Effect RES`); ganti gratis | `[ADA]` di `STAT_TUNING_OPTIONS` (`src/data/upgrades.ts:11-18`) |
| **Overdrive** (Upgrade Ultimate) | Terbuka di **Level 15** + biaya **Shards** | Membuka peningkatan permanen Ultimate hero | `[ADA]` definisi efek di `ultOverdrive` (`src/data/upgrades.ts:37-239`) |

### Peran Tunggal Shards
**Shards** (`src/storage/saveStore.ts:35` `[ADA]`) diperoleh dari penyelesaian pertama dan pengulangan stage, serta dipakai **khusus untuk membuka batas Level dan Overdrive** (tidak lagi untuk membeli karakter cerita).

---

## 3. Objektif 3 Bintang, Surge Card, & Kualitas Hidup

- **Objektif Stage (3 Bintang) `[TARGET]`:**
  1. Bintang 1: Memenuhi kondisi menang stage.
  2. Bintang 2: Memicu sejumlah reaksi Crossphase atau memecah Cangkang Celah / Charging sesuai tema stage.
  3. Bintang 3: Menang tanpa hero KO atau dalam batas giliran tertentu.
- **Surge Card `[ADA: src/data/upgrades.ts:243-280]`:** Mulai **Stage 4** (stage multi-wave dan meter), pemain memilih 1 dari 3 kartu taktis (`Crossphase Resonance`, `Emergency Conduit`, `Overclock Matrix`, `Aegis Protocol`, `Focused Breaker`, `Execution Theorem`).
- **Auto-Battle & Kecepatan `[ADA: 1x/2x di saveStore.ts]` `[TARGET: Auto + 3x Auto]`:** Auto-battle terbuka per stage setelah clear pertama dengan memanfaatkan `src/engine/ai.ts`; kecepatan `3x` aktif khusus saat Auto-battle.
- **Replay & Retry `[TARGET]`:** Tombol `Retry` langsung mengulang battle tanpa Safehouse/cutscene; cutscene stage yang sudah pernah diselesaikan tidak diputar ulang otomatis (dapat ditonton lewat tombol di detail stage).

---

## 4. Mode Tambahan Pasca-Kampanye

| Mode | Kapan Terbuka | Aturan | Status |
| :--- | :--- | :--- | :---: |
| **Free Battle (Latihan)** | Setelah clear Stage 3 | Memilih formasi musuh dari stage yang sudah selesai untuk uji Build dan latihan; hanya menampilkan unit dengan model final. | `[TARGET]` |
| **Simulasi Jangkar Silang** (Draft Lokal / Sparring) | Setelah clear Stage 10 | Pertandingan 4v4 pada 1 perangkat (`1 Ban + Snake Pick` per sisi, stat standar, **wajib minimal `1` Axiom & `1` Rite** per tim, layar serah perangkat *pass-and-play*). Dibingkai dalam dunia sebagai latihan gabungan resmi di bawah Piagam Sementara. | `[ADA]` alur snake draft di `src/engine/draftEngine.ts`; `[TARGET]` pembingkaian, pengaman faksi, dan pass-and-play |
| **Anomaly Trial** | Setelah clear Stage 10 | Tantangan lantai bertingkat dengan modifier per lantai, Recon musuh, bebas ganti regu/Build antar lantai, serta HP/Energi penuh di tiap lantai. | `[TARGET]` |
| **Zero-Meridian Emblem** | Setelah clear Stage 10 | Lencana penghargaan penyelesaian Arc 1 yang tampil di layar Title dan Archive. | `[ADA]` field `zeroMeridianEmblem` di `src/storage/saveStore.ts:40` (target pindah dari Stage 8 ke Stage 10) |
