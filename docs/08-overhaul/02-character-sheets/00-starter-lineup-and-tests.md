# Tahap 1B: Lineup 4 Karakter Awal, 4 Tes Visual, & Indeks Roster 10 Unit

Dokumen ini memverifikasi keterpisahan siluet, hierarki nilai skala abu-abu, motif faksi lawan (`LCP-02`), dan keterbacaan 5 detik untuk 4 tokoh awal (*Vertical Slice Stage 1*), sekaligus mengunci tabel konsistensi bagi 6 tokoh *unlockable* pada Tahap 5.

- **Referensi Lineup Tinggi & Siluet (*REFERENCE ONLY - `V7`*):** [starter-lineup-ref.jpg](./concepts/starter-lineup-ref.jpg)
- **Lembar Detail 4 Tokoh Awal:** [kaelen.md](./kaelen.md), [sera.md](./sera.md), [lyra.md](./lyra.md), [dante.md](./dante.md)

---

## 1. Perbandingan Tinggi & Proporsi 4 Tokoh Awal

```text
  179 cm  [Kaelen]   (7.4 kepala)  | Axiom Kinetic Striker   | Bahu tegap, mantel panjang, laras diagonal
  177 cm  [Dante]    (7.4 kepala)  | Rite Phase Tactician    | Ramping elegan, jubah satu-bahu, astrolab samping
  168 cm  [Lyra]     (7.2 kepala)  | Rite Arcane Warden      | Siluet lonceng tegak, kerudung + tongkat 185 cm
  163 cm  [Sera]     (7.0 kepala)  | Axiom Phase Disruptor   | Kompak rendah, jaket pendek, bilah tonfa bentuk V
```

---

## 2. Audit 4 Tes Visual Wajib (4 Tokoh Awal)

### Tes 1: Siluet 64px (Hitam Solid Tanpa Warna)

| Tokoh | Garis Luar Atas (Kepala & Bahu) | Garis Luar Bawah (Pinggang & Kaki) | Pengait Senjata di Luar Badan | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Kaelen Vance** | Jambul tajam miring kanan + *capelet* asimetris bahu kanan | Ekor mantel panjang terbelah + tungkai ramping lurus | Laras panjang *Folding Coil-Carbine* (`1.15 m`) memotong diagonal | **PASS** |
| **Sera Kuroda** | Potongan bob pendek + 2 *ahoge* + kerah corong tinggi mengembang | Jaket pendek berhenti di pinggang + celana pendek + kaki jenjang atletis | Dua bilah *Tonfa* menjulur mundur membentuk huruf `V` di kedua lengan | **PASS** |
| **Lyra Ashford** | Kerudung setengah bahu melengkung halus + kepang punggung | Mantel berpinggang pas melebar ke rok lipit panjang (bentuk lonceng) | Tongkat *Crozier* (`1.85 m`) dengan cincin halo terbuka melampaui kepala | **PASS** |
| **Dante Vesper** | Rambut acak + kuncir rendah di tengkuk + jubah **hanya bahu kiri** | Jubah pendek miring diagonal di pinggul + celana ramping bersih | Dua cincin *Astrolabe* melayang di kiri badan + stylus di kanan | **PASS** |

*Hasil:* Tidak ada dua tokoh dengan bentuk kepala-bahu, panjang pakaian luar, atau vektor proyeksi senjata yang saling tumpang tindih pada ukuran ikon `64px`.

### Tes 2: Hierarki Nilai Skala Abu-Abu (*Grayscale Value Hierarchy*)

Semua tokoh memusatkan kontras gelap-terang tertinggi di sekitar **wajah, kerah, dan tangan senjata** agar pemain langsung mengunci identitas tokoh pada kamera *Over-the-Shoulder* maupun layar kecil `844x390`:

| Tokoh | Distribusi Gelap / Menengah / Terang | Titik Kontras Fokus Utama | Jarak Warna Terdekat (`palette.json`) | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Kaelen** | Mantel gelap-menengah `#2D4668` / celana gelap / rompi & rambut terang `#E6E4DC`, `#C9CED2` | Segitiga rompi porselen terang di dada membingkai wajah dan kerah | `ΔE00 = 16.63` vs Vespera (`>= 15.0`) | **PASS** |
| **Sera** | Rambut & kompresi gelap `#12161E`, `#4D5A66` / jaket atas terang `#EDEBE4` | Jaket pendek porselen terang memisahkan torso dari rambut bob hitam pekat | `ΔE00 = 16.89` vs Lyra (`>= 15.0`) | **PASS** |
| **Lyra** | Rok & tunik dalam gelap `#7A2430`, `#1B1830` / mantel sampanye terang `#DFC592` | Wajah dibingkai kerudung berlis oxblood + halo perunggu di puncak tongkat | `ΔE00 = 16.89` vs Sera (`>= 15.0`) | **PASS** |
| **Dante** | Jubah & rompi gelap `#3B2A3A` / lining menengah `#44635C` / kemeja terang `#EFE8DA` | Kerah dan lengan gading tergulung menuntun mata ke wajah dan cincin astrolab | `ΔE00 > 22.0` vs semua 9 tokoh lain | **PASS** |

### Tes 3: Motif Faksi Lawan (`LCP-02` Disetujui)

| Tokoh | Faksi Asal | Motif Fisik Faksi Seberang (Terlihat di Model 3D) | Makna Naratif |
| :--- | :--- | :--- | :--- |
| **Kaelen Vance** | Axiom | Kertas doa terlipat dari catatan telemetri tersensor di saku dada dalam | Rasa bersalah penyintas dan keterbukaan diam-diam terhadap sisi manusiawi Rite |
| **Sera Kuroda** | Axiom | Lonceng paroki besi mungil terikat di tali sepatu kiri | Ikatan dengan warga distrik bawah yang diselamatkannya |
| **Lyra Ashford** | Rite | Pengukur tekanan kuningan Directorate terpasang di batang *Crozier* (+ progresi *Vein Frost* 3 tahap) | Pragmatisme penyembuh yang memakai alat sains demi keselamatan pengungsi |
| **Dante Vesper** | Rite | Catatan kalkulus di sisi aksara perkamen + pena *slide-rule stylus* | Keyakinan bahwa sains Axiom dan liturgi Rite adalah satu tata bahasa yang sama |

### Tes 4: Keterbacaan 5 Detik (*5-Second Readability*)

- **Kaelen:** Seragam potongan presisi, klip telinga, dan senapan rel panjang langsung terbaca sebagai *penembak jitu taktis Axiom yang dingin*.
- **Sera:** Jaket lari pendek, visor tipis, sepatu *tread* tebal, dan bilah lengan langsung terbaca sebagai *pelari cepat Axiom yang agresif*.
- **Lyra:** Kerudung liturgis, jubah gading-oxblood, dan tongkat halo langsung terbaca sebagai *penjaga/pelindung Rite yang penuh welas asih*.
- **Dante:** Jubah satu-bahu, botol tinta dada, pena, dan astrolab langsung terbaca sebagai *cendekiawan/taktisi Rite yang cerdik dan santai*.

---

## 3. Indeks Konsistensi 6 Karakter Unlockable (Kunci Tahap 5)

Seluruh nama lengkap, nama pendek UI (`shortName`), tinggi canon, warna dasar `palette.json`, dan motif faksi lawan (`LCP-02`) dikunci di sini agar Tahap 5 bebas kontradiksi:

| ID | Nama Lengkap Canon (`shortName`) | Faksi / Domain / Role | Tinggi | Base / Secondary / Accent (`palette.json`) | Siluet Pengait 64px | Motif Faksi Lawan (`LCP-02` Disetujui) |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| `isolde` | **Isolde Cinder** (`Isolde`) | Rite / `Arcane` / `Striker` | `171 cm` | `#8B2232` / `#2B1218` / `#C99B52` | Kipas 3 bilah pedang-jimat di belakang bahu + lengan mantel lebar | Liontin lempeng peringatan Pylon meleleh (+ peluru rel Kaelen di ikat pinggang pasca-Stage 2) |
| `renji` | **Dr. Renji Takeda** (`Renji`) | Axiom / `Arcane` / `Tactician` | `182 cm` | `#A66E7C` / `#ECEAE3` / `#D98B93` | Jas lab selutut lurus + rompi mawar-burgundy + prisma drone medis bahu | Segel lilin merah tua (*cinnabar*) pada pengunci koper medisnya |
| `malakor` | **Malakor Veyne** (`Malakor`) | Rite / `Kinetic` / `Disruptor` | `188 cm` | `#17151A` / `#6E1D28` / `#A9823F` | Paling tinggi & tegap + tombak rantai vertikal `2.15 m` + stola panjang | Buku catatan operasional Axiom berjilid kuningan di sabuk |
| `mira` | **Mira Solis** (`Mira`) | Axiom / `Kinetic` / `Breaker` | `173 cm` | `#C27B24` / `#2C2B2A` / `#E0762E` | Dua sarung tinju piston raksasa + jaket hazard melorot satu bahu | Balutan kain klinik berjahit benang merah dari Vespera di lengan |
| `vespera` | **Vespera Nyx** (`Vespera`) | Rite / `Phase` / `Breaker` | `166 cm` | `#493058` / `#CFC3AE` / `#D87A8C` | Rambut panjang disemat 2 jarum besar + 5 jarum melayang + mantel tambal | Ampul gelas surplus Directorate berlabel kode garis diisi ramuan klinik |
| `noel` | **Noel Axis** (`Noel`) | Axiom / `Phase` / `Warden` | `186 cm` | `#8C9AA6` / `#DCDDD8` / `#A8D8E2` | Bahu heksagonal terlebar + perisai prisma besar kiri + 2 prisma satelit | Simpul kain pelindung distrik pengungsi di sabuk + bekas lencana pangkat yang dicopot |

---

## 4. Kaitan ke Standar Produksi v2.4 & Tahap Berikutnya

- **Standar Karakter Induk (`06-character-standard-v24.md`):** Mengunci rig 32-tulang **Blocky-Contoured Stylized `SkinnedMesh`**, anggaran `<= 12` draw calls (`10` DC terverifikasi pada Kaelen), atlas wajah UV 8 ekspresi + `iconMode`, 6 klip dengan grounding `0.05s`, dan paket 5 aset 2D studio.
- **Requirement & Traceability (`03-requirements.md`, `traceability-matrix.md`):** Memetakan 59 requirement terukur (`REQ-MDL`, `REQ-CHR`, `REQ-CAM`, `REQ-UI`, `REQ-PERF`) langsung terhadap bukti uji Kaelen v2.4 dan target Milestone `M1`-`M5`.
- **Resep Produksi (`recipes/{kaelen,sera,lyra,dante,stage1-enemies}.md`):** Menurunkan setiap lapisan pakaian, tulang sekunder, palet, dan 5 aset studio menjadi spesifikasi siap bangun di `Shared Blocky Rig Kit` (`src/scene/rig/`).
