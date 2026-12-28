# Profil Karakter: Axiom Directorate (`docs/characters/axiom.md`)

Seluruh 5 karakter playable Axiom menggunakan standar rig 32 tulang, 8 ekspresi UV, dan paket 5 aset studio 3D yang dikunci di [docs/tech/asset-pipeline.md](../tech/asset-pipeline.md). Angka stat dasar terverifikasi ada di [docs/combat/numbers.md](../combat/numbers.md).

---

## 1. Kaelen Vance (`kaelen`)

- **Peran & Akses:** `Kinetic` | `Striker` | Usia 23 | Komandan Regu Divisi I | **Bisa dimainkan mulai Stage 1**.
- **Proporsi & Palet (`palette.json`):** `179 cm` (`7.4` kepala). Base `#2D4668` (mantel kobalt-grafit), Secondary `#E6E4DC` (rompi porselen), Accent `#C98B3A` (kuningan), Hair `#C9CED2 -> #8FC3D6` (5-7 gumpalan tapered menyapu kanan, bukan tepi helm), Eye `#5E8FA6`.
- **Kostum 3 Lapis & Motif Faksi Lawan:**
  1. *Base:* Turtleneck kompresi grafit `#262A2E` + rompi taktis porselen `#E6E4DC` berkerah tegak.
  2. *Mid:* Harness selempang kulit memuat 3 selongsong peluru kuningan + celana tempur gelap.
  3. *Outer:* Mantel parit Divisi I asimetris `#2D4668` terbuka di pinggang dengan *capelet* kanan berpola vernier + ekor mantel kembar.
  4. *Motif Faksi Lawan:* Kertas doa perkamen `#EFE8DA` terlipat dari catatan telemetri tersensor menyembul di saku dada kiri dalam mantel.
  5. *Aksesori & Senjata:* Klip telinga *Cortical Slide-Rule* di telinga kiri, sarung tangan recoil tanpa jari dengan noda jelaga di manset kanan, **Type-07 Folding Coil-Carbine** (`1.15 m`, laras rel kembar `#262A2E` + inti `#8FC3D6` + tuas kokang mekanis).
- **Kepribadian & Suara:** Ringkas, terukur, sarkastis kering, menyembunyikan rasa bersalah penyintas Tahun 0 di balik hitungan peluang. Sengaja mengambil shift kalibrasi malam pada peringatan Rupture agar tidak perlu menghadirinya bersama siapa pun.
- **Alasan Bergabung:** Melindungi warga di Axiom Yard, lalu melacak siapa orang dalam Directorate yang membajak kode drone dan memutus Pylon 3.
- **Urusan Belum Selesai (Arc Berikutnya):** Mencari tahu siapa penyokong Division Zero di Board yang menyensor penuh berkas kematian ayahnya dan mengetahui arti kata *Aizn* pada dokumen lama tersebut.
- **Kit & Passive `[ADA: src/data/characters.ts:8-71]`:**
  - *Passive - Ballistic Solution:* `+8%` damage per stack `Vector Lock` pada target (maks `+24%`).
  - *Basic - Coil Shot:* `100% ATK` Kinetic ke 1 musuh (`+1 SP`).
  - *Skill - Rail Trajectory:* `155% ATK` Kinetic, `+1 Vector Lock` (2t), `+15% Crit Rate` terhadap target ber-debuff (`-1 SP`).
  - *Ultimate - Zero-Point Railgun:* `240% ATK` Kinetic, `+2 Vector Lock` (2t), memulihkan `25` Energi bila KO.
- **Status Aset 3D/2D:** Referensi emas terverifikasi di `src/proto/` (`10 DC`, `60 FPS avg` mobile, 8 ekspresi, 6 klip grounding `0.05 s`, 5 aset studio 2D, 8 audio `.wav`); menunggu promosi ke `src/scene/heroes/`.

---

## 2. Sera Kuroda (`sera`)

- **Peran & Akses:** `Flux` | `Disruptor` | Usia 19 | Pengintai & Interdiksi Cepat Divisi I | **Bisa dimainkan mulai Stage 2**.
- **Proporsi & Palet (`palette.json`):** `163 cm` (`7.0` kepala, paling kompak). Base `#EDEBE4` (jaket porselen), Secondary `#4D5A66` (kompresi grafit), Accent `#27B0A2` (teal teredam), Hair `#12161E -> #27B0A2` (bob asimetris + 2 *ahoge*), Eye heterokromia `#38A8A5 / #D9A441`.
- **Kostum 3 Lapis & Motif Faksi Lawan:**
  1. *Base:* Bodysuit kompresi grafit `#4D5A66` + plester kasa putih di lutut kanan.
  2. *Mid:* Celana pendek taktis berlipit asimetris + sabuk *neural limiter* medis di punggung bawah.
  3. *Outer:* Jaket *cropped* porselen `#EDEBE4` berkerah corong tinggi, ritsleting terbuka seperempat, sepatu *gyro-tread* bergoresan aspal.
  4. *Motif Faksi Lawan:* Satu lonceng paroki besi mungil berikat benang merah `#7A2430` **hanya pada tali sepatu kiri** (pemberian warga distrik bawah).
  5. *Aksesori & Senjata:* *Half-visor* optik semi-transparan `#27B0A2` (`outline = 0`), **Twin Inertia Tonfa-Blades** (`0.58 m` per bilah membentuk huruf `V` di kedua lengan bawah).
- **Kepribadian & Suara:** Cepat, suka mengejek, kompetitif, tidak betah diam karena trauma 6 bulan lumpuh akibat dipaksa melewati batas pada usia 13 tahun oleh pengawas Division Zero.
- **Alasan Bergabung:** Menyusul Kaelen tanpa izin medis penuh di Stage 2 karena menolak membiarkan komandannya menghadapi pemadaman Pylon sendirian.
- **Urusan Belum Selesai (Arc Berikutnya):** Gejala **Geser** yang sempat menembusnya di Kanal Cinder membuat *limiter*-nya harus terus dipantau; ia ingin menemukan dan menyeret pengawas lama Division Zero yang dulu mengorbankannya.
- **Kit & Passive `[ADA: src/data/characters.ts:73-140]`:**
  - *Passive - Slipstream Entry:* `+12%` AV Advance di awal setiap battle atau wave.
  - *Basic - Friction Jab:* `95% ATK` Flux + `8%` AV Pushback (`+1 SP`).
  - *Skill - Inertia Spike:* `120% ATK` Flux, `+1 Vector Lock`, `Slow` (85% dasar, 2t), `20%` AV Pushback (`-1 SP`).
  - *Ultimate - Absolute Deceleration:* `140% ATK` Flux, `Stun` target utama (90% dasar, 1t), `25%` AV Pushback ke musuh sebelah.

---

## 3. Dr. Renji Takeda (`renji`, `shortName: "Renji"`)

- **Peran & Akses:** `Arcane` | `Tactician` | Usia 36 | Direktur Kalibrasi Saraf Divisi III | Ditemui di Stage 4, **bisa dimainkan mulai Stage 5**.
- **Proporsi & Palet (`palette.json`):** `182 cm` (`7.5` kepala). Base `#A66E7C` (rompi klinis mawar-burgundy), Secondary `#ECEAE3` (jas lab porselen selutut), Accent `#D98B93`, Hair biru-indigo gelap dengan satu garis perak di pelipis kanan.
- **Kostum 3 Lapis & Motif Faksi Lawan:**
  - Kemeja & dasi gelap (`Base`), rompi klinis mawar-burgundy `#A66E7C` (`Mid`), jas lab porselen `#ECEAE3` lengan tergulung menampilkan borgol diagnostik pergelangan (`Outer`), kacamata tanpa bingkai (`outline = 0`).
  - *Motif Faksi Lawan:* Segel lilin merah tua (*cinnabar*) pada pengunci koper medisnya.
  - *Senjata:* **Diagnostic Caduceus Drone** (prisma medis melayang di samping bahu kanan).
- **Kepribadian & Suara:** Tenang, klinis, protektif terhadap operator muda, tetapi diam-diam menyiksa diri karena dulu (usia 14) pernah menjadi magang di bawah Cassian Vale sebelum peringatan termalnya dihapus.
- **Alasan Bergabung:** Terjebak di Mag-Rail Conduit 09 saat melacak penyedotan daya Pylon; bergabung di Stage 5 untuk menghentikan mantan atasannya, Cassian Vale, dan mencegah korban *Neural Burn* baru.
- **Urusan Belum Selesai (Arc Berikutnya):** Membedah sisa data medis Cassian Vale yang tertangkap di Stage 10 untuk mencari cara menyembuhkan **Geser** permanen pada warga Seam.
- **Kit & Passive `[ADA: src/data/characters.ts:142-208]`:**
  - *Passive - Triage Telemetry:* Setiap kali Renji menghapus debuff dari sekutu, sekutu itu pulih `8%` Max HP Renji.
  - *Basic - Synapse Pulse:* `90% ATK` Arcane + `1 Vector Lock` (2t) (`+1 SP`).
  - *Skill - Neural Overdrive:* Cleanse `1` debuff dari `1` sekutu, `+35%` AV Advance, `+20% ATK` (2t) (`-1 SP`).
  - *Ultimate - System Reboot:* Heal seluruh tim `22%` Max HP, Cleanse `1` debuff tiap sekutu, `+1` Team SP.

---

## 4. Mira Solis (`mira`)

- **Peran & Akses:** `Kinetic` | `Breaker` | Usia 25 | Mantan Insinyur Pembongkaran Divisi II (Cinder Freelancer) | Ditemui di Stage 6, **bisa dimainkan mulai Stage 7**.
- **Proporsi & Palet (`palette.json`):** `173 cm` (`7.2` kepala). Base `#C27B24` (jaket hazard tembaga-mustard), Secondary `#2C2B2A`, Accent `#E0762E`, Hair tembaga acak (*wolf-cut*) diikat selotip industri hitam, bekas luka tipis di batang hidung.
- **Kostum 3 Lapis & Motif Faksi Lawan:**
  - Tank kompresi hitam (`Base`), celana kargo berpelat lutut + sepatu baja (`Mid`), jaket hazard Divisi II `#C27B24` dengan lencana tergores melorot satu bahu (`Outer`).
  - *Motif Faksi Lawan:* Balutan kain klinik berjahit benang merah dari Vespera di lengan kanannya.
  - *Senjata:* **Mk-IV Piston Pile-Gauntlets** (sepasang sarung tinju hidrolik berat).
- **Kepribadian & Suara:** Blugasan, hangat kepada buruh dermaga, sinis pada birokrasi Directorate maupun Synod. Mengaku hanya bekerja demi bayaran tetapi selalu maju duluan saat warga Seam terancam.
- **Alasan Bergabung:** Membobol blokade Choir di Iron Spire Bastion demi membuka jalur keluar bagi buruh gardu dan melacak kabar lama tentang mantan rekannya, Noel.
- **Urusan Belum Selesai (Arc Berikutnya):** Memperbaiki hubungan yang baru mulai cair dengan Noel sekaligus melindungi jaringan pekerja Seam jika Piagam 90 hari dibubarkan.
- **Kit & Passive `[ADA: src/data/characters.ts:210-279]`:**
  - *Passive - Siege Momentum:* Memecahkan Shield musuh memberi Mira `+15` Energi dan `+15%` AV Advance.
  - *Basic - Kinetic Knuckle:* `100% ATK` Kinetic (`2x` vs Shield) (`+1 SP`).
  - *Skill - Vector Shatter:* `145% ATK` Kinetic (`2x` vs Shield, tembus `35% DEF`), `+1 Vector Lock`, diri sendiri mendapat `Reflect 25%` (1t) (`-1 SP`).
  - *Ultimate - Inverse Singularity:* Menghancurkan semua Shield pada target utama & sebelah, `170% ATK` Kinetic blast (tembus `40% DEF`).

---

## 5. Noel Axis (`noel`)

- **Peran & Akses:** `Flux` | `Warden` | Usia 27 | Kapten Garnisun Pylon Divisi II | Ditemui di Stage 8, **bisa dimainkan mulai Stage 9**.
- **Proporsi & Palet (`palette.json`):** `186 cm` (`7.5` kepala, bahu heksagonal terlebar). Base `#8C9AA6` (titanium sikat), Secondary `#DCDDD8` (mantel dinas porselen), Accent `#A8D8E2`, Hair putih-platina rapi berujung biru es.
- **Kostum 3 Lapis & Motif Faksi Lawan:**
  - Zirah dada berinti biru redup (`Base`), selempang pelindung & greaves berat (`Mid`), mantel panjang Divisi II berkerah tinggi + pelindung bahu heksagonal (`Outer`).
  - *Motif Faksi Lawan:* Simpul kain pelindung distrik pengungsi di sabuk + bekas jahitan lencana pangkat yang ia lepas sendiri saat membangkang perintah Board di Stage 8.
  - *Senjata:* **Aegis-IX Folding Spatial Prism** (perisai prisma heksagonal lengan kiri + 2 prisma satelit bahu).
- **Kepribadian & Suara:** Stoik, kaku pada aturan demi mencegah Rupture kedua, hemat bicara. Diam-diam menanggung sidang disiplin dua tahun lalu agar Divisi I tidak mengejar Mira.
- **Alasan Bergabung:** Mematikan saluran komando Board di Stage 8 demi menahan gerbang Vector Plaza sampai Kereta Evakuasi 7 berangkat penuh warga, lalu bergabung penuh di Stage 9.
- **Urusan Belum Selesai (Arc Berikutnya):** Menghadapi konsekuensi pembangkangan resmi terhadap Board setelah masa Piagam Sementara berakhir, serta menyelidiki laporan **Pylon ketujuh** di bawah pelabuhan.
- **Kit & Passive `[ADA: src/data/characters.ts:281-350]`:**
  - *Passive - Anchor of the Line:* Selama ber-Shield, Noel mendapat `+15% Effect RES` dan sekutu lain menerima `-10%` damage blast/AoE.
  - *Basic - Fold Strike:* `90% ATK + 30% DEF` Flux + `1 Vector Lock` (2t) (`+1 SP`).
  - *Skill - Spatial Bulwark:* `Taunt` (2t), Shield `24%` Max HP pada diri sendiri + Shield `12%` Max HP pada sekutu ber-HP terendah (`-1 SP`).
  - *Ultimate - Event Horizon Dome:* Shield `20%` Max HP seluruh tim (2t) + `-30%` damage AoE diterima (1t).
