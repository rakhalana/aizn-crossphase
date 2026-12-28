# Profil Karakter: Crimson Rite (`docs/characters/rite.md`)

Seluruh 5 karakter playable Crimson Rite menggunakan standar rig 32 tulang, 8 ekspresi UV, dan paket 5 aset studio 3D yang dikunci di [docs/tech/asset-pipeline.md](../tech/asset-pipeline.md). Angka stat dasar terverifikasi ada di [docs/combat/numbers.md](../combat/numbers.md).

---

## 1. Lyra Ashford (`lyra`)

- **Peran & Akses:** `Arcane` | `Warden` | Usia 22 | Penjaga Suaka St. Jude | **Bisa dimainkan mulai Stage 3**.
- **Proporsi & Palet (`palette.json`):** `168 cm` (`7.2` kepala, siluet lonceng tegak). Base `#DFC592` (mantel sampanye-gading), Secondary `#7A2430` (rok wol oxblood), Accent `#B8934A` (perunggu tua), Hair `#EBD9A8 -> #C9964A` (poni terbelah + kepang panjang punggung), Eye `#A83A3E`.
- **Kostum 3 Lapis, *Vein Frost*, & Motif Faksi Lawan:**
  1. *Base:* Tunik lengan panjang tinta indigo `#1B1830` + sarung tangan kulit gelap. Endapan kristal garam putih halus (*Vein Frost*) terlihat tipis di celah pergelangan kiri dan berkembang pelan sepanjang kampanye.
  2. *Mid:* Rok lipit panjang wol oxblood `#7A2430` bersulam perunggu + debu garam tipis di keliman.
  3. *Outer:* Mantel liturgis sampanye-gading `#DFC592` berekor terbelah + kerudung pendek setengah bahu berlis oxblood (`>= 1.5 cm` di atas alis agar tidak menutupi mata).
  4. *Motif Faksi Lawan:* **Pengukur tekanan kuningan buatan Axiom Directorate** terpasang fungsional pada leher atas tongkatnya (dipakai memantau lonjakan anomali di klinik pengungsi).
  5. *Senjata:* **Crozier of the Salt Bell** (`1.85 m`, cincin halo terbuka dengan prisma kristal garam merah `outline = 0`).
- **Kepribadian & Suara:** Tenang, peduli pada keselamatan warga biasa sebelum doktrin, keras kepala menyembunyikan rasa sakit pergelangan kirinya agar tidak ditarik dari tugas lapangan.
- **Alasan Bergabung:** Turun ke Plaza Dampening Pylon 3 karena reliquary penstabil dicuri dari ruang bawah St. Jude, lalu menjadi **Jangkar Silang** pertama bersama Sera.
- **Urusan Belum Selesai (Arc Berikutnya):** Menemukan catatan penuh ibunya tentang perancangan Pylon bersama ayah Kaelen (termasuk kemungkinan keberadaan **Pylon ketujuh**) serta menahan laju *Vein Frost* di tangan kirinya.
- **Kit & Passive `[ADA: src/data/characters.ts:356-421]`:**
  - *Passive - Consecrated Salt:* Sekutu yang dilindungi Shield Lyra pulih `4%` Max HP Lyra di awal giliran mereka.
  - *Basic - Aegis Bolt:* `95% ATK` Arcane + `Rite Sigil` (2t) (`+1 SP`).
  - *Skill - Sanctum Ward:* Shield `14%` Max HP seluruh tim (2t); musuh yang menyerang sekutu ber-Shield langsung menerima `Rite Sigil` (2t) (`-1 SP`).
  - *Ultimate - Cathedral of Salt:* Heal seluruh tim `16%` Max HP + Shield `18%` Max HP (2t) + `+15% Effect RES` (2t).

---

## 2. Dante Marlowe (`dante`)

- **Peran & Akses:** `Flux` | `Tactician` | Usia 26 | Pengarsip Senior Astrolabe Scriptorium | **Bisa dimainkan mulai Stage 3**.
- **Proporsi & Palet (`palette.json`):** `177 cm` (`7.4` kepala, ramping santai). Base `#44635C` (lapisan dalam jubah teal-slate alkimia), Secondary `#3B2A3A` (jubah satu-bahu anggur gelap), Accent `#B28A45` (perunggu), Hair `#1D1519 -> #7C2A3A` (poni miring panjang + kuncir rendah tengkuk), Eye `#6FB8A6` (*half-lidded*).
- **Kostum 3 Lapis & Motif Faksi Lawan:**
  1. *Base:* Kemeja gading `#EFE8DA` lengan digulung bawah siku + sarung tangan setengah-jari hitam di tangan kanan (noda tinta di ujung jari).
  2. *Mid:* Rompi gelap `#1B1830` / `#3B2A3A` berkancing ganda + selempang dada memuat 4 vial tinta kaca (`outline = 0`) + buku catatan berantai di pinggang kanan.
  3. *Outer:* **Jubah pendek satu-bahu** anggur gelap `#3B2A3A` **hanya di bahu kiri** dengan lapisan dalam teal-slate `#44635C`.
  4. *Motif Faksi Lawan:* Gulungan perkamen dengan **notasi kalkulus di samping aksara Rite** menyembul di saku rompi + **pena *slide-rule stylus* kuningan** bergaris ukur di tangan kanan.
  5. *Senjata:* **Quicksilver Astrolabe** (`0.42 m`, dua cincin gimbal perunggu berputar di atas telapak kiri) + *Slide-Rule Stylus*.
- **Kepribadian & Suara:** Santai, jenaka, teliti, meredakan ketegangan lewat humor kering sambil diam-diam menyimpan salinan naskah pra-Rupture terlarang. Orang pertama yang menyadari mekanisme **Jangkar Silang** di Stage 3.
- **Alasan Bergabung:** Mengikuti Lyra ke Pylon 3 dengan membawa catatan terlarang yang ternyata cocok dengan anomali di lapangan, lalu menyadari hanya kerja sama lintas disiplin yang bisa menahan Fault.
- **Urusan Belum Selesai (Arc Berikutnya):** Melacak asal-usul prasasti bertuliskan kata **Aizn** yang muncul baik di arsip Wabah Garam maupun kode proyek utara, serta mencegah Synod membakar salinan manuskripnya setelah Piagam 90 hari.
- **Kit & Passive `[ADA: src/data/characters.ts:423-488]`:**
  - *Passive - Fluid Inscription:* Setiap kali sekutu memicu reaksi Crossphase, Dante memulihkan `+8` Energi (sekali per giliran).
  - *Basic - Quicksilver Ink:* `95% ATK` Flux + heal sekutu ber-HP terendah `8%` Max HP (`+1 SP`).
  - *Skill - Codex Purification:* Heal `1` sekutu `28%` Max HP, Cleanse seluruh debuff (memberi `cc_immunity` bila menghapus Hard CC), + `Haste` (2t) (`-1 SP`).
  - *Ultimate - Astra Convergence:* `105% ATK` Flux ke semua musuh, menerapkan `Rite Sigil` (2t), + `+15` Energi seluruh sekutu.

---

## 3. Isolde Cinder (`isolde`)

- **Peran & Akses:** `Arcane` | `Striker` | Usia 24 | Utusan Pyre Cantors | Tiba di penutup Stage 3, **bisa dimainkan mulai Stage 4**.
- **Proporsi & Palet (`palette.json`):** `171 cm` (`7.3` kepala). Base `#8B2232` (mantel beludru merah tua), Secondary `#2B1218`, Accent `#C99B52`, Hair merah-bara panjang berujung terang.
- **Kostum 3 Lapis & Motif Faksi Lawan:**
  - Tunik tempur gelap (`Base`), sepatu bot lapis besi & sabuk segel bintang tujuh (`Mid`), mantel Pyre Cantor berkerah tinggi & lengan jubah lebar (`Outer`).
  - *Motif Faksi Lawan:* Liontin lempeng peringatan Pylon yang meleleh (+ selongsong peluru rel Kaelen yang disematkan di ikat pinggang pasca-Stage 4 sebagai pengingat utang nyawa).
  - *Senjata:* **Tiga Bilah Pedang-Jimat (*Cinder-Blade Reliquaries*)** melayang membentuk kipas di belakang bahu.
- **Kepribadian & Suara:** Bangga, tegas, teatrikal, awalnya membenci seluruh operator Axiom karena keluarganya tewas dalam Rupture Tahun 0; diam-diam takut kehilangan kendali atas daya bakarnya di ruang sempit.
- **Alasan Bergabung:** Tiba di akhir Stage 3 dengan perintah menarik Lyra pulang, namun melihat langsung bahwa daya Pylon disedot oleh pengkhianat Choir; ikut ke Mag-Rail 09 di Stage 4 untuk membakar pengkhianat itu dengan tangannya sendiri.
- **Urusan Belum Selesai (Arc Berikutnya):** Membersihkan nama Rumah Cinder dari intrik faksi garis keras Synod yang ingin membatalkan Piagam Sementara.
- **Kit & Passive `[ADA: src/data/characters.ts:490-556]`:**
  - *Passive - Kindled Ash:* Mengenai `>= 2` musuh bertanda (`Rite Sigil` atau `Vector Lock`) dalam satu aksi memberi `+15% Crit DMG` (2t).
  - *Basic - Ember Verse:* `100% ATK` Arcane + `Rite Sigil` (2t) (`+1 SP`).
  - *Skill - Crimson Cascade:* `130% ATK` Arcane target utama + `85% ATK` musuh sebelah, `Rite Sigil` ke target utama (`-1 SP`).
  - *Ultimate - Pyre of the Seventh Seal:* `185% ATK` Arcane ke semua musuh (`+25%` damage terhadap target bertanda).

---

## 4. Malakor Veyne (`malakor`)

- **Peran & Akses:** `Kinetic` | `Disruptor` | Usia 31 | High Adjudicator Iron Tribunal | Boss Stage 5 (berbalik di akhir), **bisa dimainkan mulai Stage 6**.
- **Proporsi & Palet (`palette.json`):** `188 cm` (`7.5` kepala, paling tinggi & tegap). Base `#17151A` (jubah kulit-besi hitam arang), Secondary `#6E1D28` (stola inkuisitor), Accent `#A9823F` (gesper kuningan), Hair undercut arang-perak.
- **Kostum 3 Lapis & Motif Faksi Lawan:**
  - Zirah bahu & sarung tangan besi berartikulasi (`Base`), stola merah tua berukir aksara segel (`Mid`), jubah panjang Inkuisitor bergesper kuningan (`Outer`).
  - *Motif Faksi Lawan:* Buku catatan operasional Axiom berjilid kuningan di sabuk (disita dari penyelundupan dan kini ia pelajari sendiri).
  - *Senjata:* **Judgement Chain-Halberd** (`2.15 m`, tombak gelap berekor 3 mata rantai segel perunggu).
- **Kepribadian & Suara:** Keras, legalistis, jujur tanpa kompromi. Menegakkan Pasal 4 Concordat selama sepuluh tahun sampai ia menemukan segel asli atasannya sendiri dipakai menyelundupkan perangkat Choir di Salt-Rune Vault.
- **Alasan Bergabung:** Menangguhkan Pasal 4 atas dasar pengkhianatan tingkat tinggi di akhir Stage 5 dan mengangkat tombaknya untuk menghakimi para dalang Choir.
- **Urusan Belum Selesai (Arc Berikutnya):** Mengungkap siapa pejabat tinggi Synod yang menandatangani izin masuk ruang bawah tanah Vault dan membersihkan Iron Tribunal dari dalam.
- **Kit & Passive `[ADA: src/data/characters.ts:558-629]`:**
  - *Passive - Tribunal Warrant:* `+20%` damage terhadap musuh dengan `>= 80` Energi atau sedang `Charging`.
  - *Basic - Chain Piercer:* `95% ATK` Kinetic + menghapus `1` buff (70% dasar) (`+1 SP`).
  - *Skill - Edict of Silence:* `125% ATK` Kinetic, `Rite Sigil` (2t), `Seal` (1t, 85% dasar) (`-1 SP`).
  - *Ultimate - Inquisition Binding:* Menghapus `2` buff (100%), `165% ATK` Kinetic, `Seal` (2t, 95% dasar), `20%` AV Pushback.

---

## 5. Vespera Nyx (`vespera`)

- **Peran & Akses:** `Flux` | `Breaker` | Usia 24 | Penenun Boneka Terkucil / Tabib Malam Seam | Ditemui di Stage 7, **bisa dimainkan mulai Stage 8**.
- **Proporsi & Palet (`palette.json`):** `166 cm` (`7.1` kepala). Base `#493058` (mantel tambal plum-arang), Secondary `#CFC3AE`, Accent `#D87A8C` (ujung rambut mawar pudar), Hair ungu-hitam panjang disemat 2 jarum perak besar.
- **Kostum 3 Lapis & Motif Faksi Lawan:**
  - Tunik berpinggang gelap + perban luka bakar garam di lengan kanan (`Base`), sabuk apoteker (`Mid`), mantel tambal plum-arang (`Outer`).
  - *Motif Faksi Lawan:* Ampul gelas surplus Axiom Directorate berlabel kode garis yang ia isi ramuan penawar garam untuk klinik malamnya.
  - *Senjata:* **Lima Jarum Terkutuk & Kumparan Benang** melayang mengitari jari kanannya.
- **Kepribadian & Suara:** Lirih, klinis, sinis halus, membiarkan gosip "penyihir terkucil" beredar demi melindungi pasien klinik malamnya dari kejaran musuh lama.
- **Alasan Bergabung:** Mantan gurunya, Cantor-General Moros, mencuri teknik tenun jarumnya untuk membuat boneka hidup Choir; ia bergabung di Stage 8 untuk memutus jaringan Moros sendiri.
- **Urusan Belum Selesai (Arc Berikutnya):** Moros menghilang ke dalam Fault di akhir Stage 10 tanpa jasad; Vespera tahu urusannya dengan sang mantan mentor belum selesai.
- **Kit & Passive `[ADA: src/data/characters.ts:631-699]`:**
  - *Passive - Unseen Thread:* Mengabaikan `15% DEF` terhadap musuh ber-Shield; `+5` Energi setiap kali musuh menerima damage `Hex Burn`.
  - *Basic - Needle Hex:* `95% ATK` Flux + `Rite Sigil` (2t) (`+1 SP`).
  - *Skill - Effigy Rupture:* `120% ATK` Flux (`2x` vs Shield, abaikan Reflect) + `2` stack `Hex Burn` (2t, 85% dasar) (`-1 SP`).
  - *Ultimate - Idol Detonation:* `150% ATK` Flux (abaikan Reflect) + meledakkan `100%` sisa True Damage seluruh `Hex Burn` aktif tanpa menghapus stack.
