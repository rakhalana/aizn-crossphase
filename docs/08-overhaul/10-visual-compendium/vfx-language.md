# Bahasa VFX: "Sains Memproyeksi, Liturgi Meninggalkan Jejak"

Dokumen ini mengunci desain seluruh efek visual pertempuran (`VFX`) untuk *Aizn Zero: Crossphase*. Semua warna diambil langsung dari [palette.json](./palette.json).

---

## 1. Prinsip Inti & Aturan Keterbacaan

1. **Axiom Memproyeksikan Masa Depan:** Efek dimulai *sebelum* benturan dalam bentuk garis lurus, sudut presisi, titik ukur putus-putus, dan berhenti bersih dengan *hit-freeze* singkat (`1-2` frame pada `60fps`).
2. **Rite Meninggalkan Jejak Masa Lalu:** Efek berlanjut *sesudah* benturan dalam bentuk cincin ukiran, cap tinta, serpihan abu hangat, dan gema melingkar yang meredup perlahan di permukaan lantai.
3. **Crossphase (Pertemuan Dua Waktu):** Garis lurus Axiom memotong cincin Rite dan membuka retakan tipis berwarna **seam pucat (`#CFC6F0` ke `#F4F0E8`)** seperti kertas sobek atau belahan kaca.
4. **Hukum Siluet & Wajah:** Tidak ada VFX yang boleh menutupi wajah karakter selama lebih dari `0.15s`. Semua penanda status ditempatkan di lantai kaki, pinggang, atau samping bahu.
5. **Larangan Mutlak:**
   - Dilarang menggunakan bola atau bentuk `wireframe: true` (menggantikan total perisai wireframe pada `AnimeActorUnit.ts:204-210`).
   - Dilarang menggunakan `TorusGeometry` polos dengan *additive bloom* neon.
   - Dilarang menggunakan partikel bulat putih generik atau pancaran *cyan-magenta-amber* seragam.

---

## 2. Bahasa 3 Domain Serangan

| Domain | Warna Dasar / Sorotan | Bahasa Bentuk & Ritme | Antisipasi -> Benturan -> Residu |
| :--- | :--- | :--- | :--- |
| **Kinetic** | `#D9772B` / `#F2C58A` | Lintasan garis ramping searah vektor, percikan terarah tajam, debu gesek di lantai (*scuff decal*). | **Antisipasi (`0.12s`):** Garis bidik tipis mengunci arah. **Benturan (`0.08s`, `1-2f` hitstop):** Kilat tajam putih-hangat `#F4F0E8` + percikan pipih searah hantaman. **Residu (`0.35s`):** Goresan pendek di lantai dan asap tipis searah angin. |
| **Phase** | `#2FA39A` / `#A9E0D8` | *Afterimage* siluet tipis, lipatan kaca/ruang melengkung tipis, garis geser bertepi tajam. | **Antisipasi (`0.14s`):** Dua siluet bayangan bergeser `15cm` dari tubuh penyerang. **Benturan (`0.10s`):** Irisan bidang geser tipis memotong target tanpa bola ledakan. **Residu (`0.40s`):** Garis riak kecil yang menyusut ke satu titik lalu hilang. |
| **Arcane** | `#B8323B` / `#E8A27A` | Cincin sigil yang melukis dirinya searah jarum jam, butiran abu hangat, cap tinta tipis di lantai. | **Antisipasi (`0.18s`):** Busur perunggu `#B08A4A` melengkung di ujung senjata/fokus. **Benturan (`0.12s`):** Cincin tinta `#B8323B` mekar tipis di belakang target, bukan menutupi wajah. **Residu (`0.80s`):** Cap pola lantai meredup perlahan bersama `8-12` keping abu lambat. |

---

## 3. Spesifikasi Status, Reaksi, & Sistem Khusus

### 3.1 Vector Lock (Status Axiom)
- **Visual 3D:** Retikel 3 sudut presisi (`#2A7A70` bertepi `#E9E7DF`) mengorbit pelan pada ketinggian pinggang-bahu target (**radius luar siluet, nol tumpang tindih dengan wajah**).
- **Saat Membidik:** Garis proyeksi putus-putus tipis (`#36998D`) terhubung dari ujung senjata penyerang ke titik pusat retikel.
- **Durasi Transisi:** Masuk `0.18s` (mengunci dengan 3 ketukan mikro), keluar `0.15s` (terbuka keluar lalu lenyap).

### 3.2 Rite Sigil (Status Rite)
- **Visual 3D:** Satu cincin ukiran tipis (`#B08A4A` / `#C8402D`) menempel datar di lantai kaki target + satu cap segel tinta kecil melayang di sisi kanan dada (offset `0.42m` dari sumbu wajah).
- **Residu Gerak:** `4-6` keping abu kecil terangkat lambat dari cincin lantai setiap detik.

### 3.3 Hex Burn
- **Visual 3D:** Sulur bara tipis dan serpihan abu kelabu-merah tua (`#B8323B` + `#E8A27A`) naik dari garis bahu belakang target.
- **Keterbacaan:** Tanpa bola api besar; warna kulit dan kostum target tetap `100%` terbaca.

### 3.4 Phase Fracture (Reaksi Crossphase 1: `Vector Lock` -> `Rite/Arcane`)
- **Menggantikan:** Efek bola dan wireframe emas lama.
- **Antisipasi (`0.10s`):** Retikel `Vector Lock` menyempit dan berubah warna tepi ke `#CFC6F0`.
- **Benturan (`0.28s`, `2f` hitstop):** Dua bidang kaca miring setipis silet memotong siluet target secara diagonal, lalu pecah menjadi `12-18` serpihan pipih (`#CFC6F0` / `#F4F0E8`) yang memantulkan cahaya langit arena.
- **Residu (`0.90s`):** Garis belahan pucat tipis di lantai yang menutup perlahan dari ujung ke tengah.

### 3.5 Resonant Collapse (Reaksi Crossphase 2: `Rite Sigil` -> `Axiom/Kinetic`)
- **Antisipasi (`0.12s`):** Garis vektor lurus `#36998D` menembus cincin `Rite Sigil` `#B08A4A` di lantai.
- **Benturan (`0.32s`, `3f` hitstop):** Titik potong memekarkan retakan silang-lingkaran berwarna `#CFC6F0` dengan kedalaman gelap `#382D54` di tengah selama `6` frame, diikuti gelombang debu datar menyapu lantai radius `2.5m`.
- **Residu (`1.10s`):** Jejak debu melingkar bercampur bekas garisan lurus yang memudar bersamaan.

### 3.6 Shield (Menggantikan Bola Wireframe)
- **Visual 3D:** Busur perisai seluler tipis (`Fresnel rim` pada bidang lengkung `120` derajat menghadap sisi musuh), warna `#A9E0D8` (Axiom) atau `#D6B577` (Rite) dengan opasitas tengah `<= 0.08` dan tepi `0.48`.
- **Reaksi Hantaman (`0.22s`):** Hanya titik hantaman yang menyala dalam pola heksagonal/kaca mikro lalu meredup; saat pecah, lengkung retak menjadi serpihan kecil tanpa menutupi karakter.

### 3.7 Channeling (Persiapan Aksi Besar / Bos)
- **Varian Axiom:** Cincin tersegmentasi presisi di lantai kaki (`#2A7A70` -> `#D9772B` saat hampir selesai) + dua bilah penanda sudut yang menutup perlahan.
- **Varian Rite:** Cincin liturgis (`#B08A4A` -> `#C8402D`) yang tergambar melingkar penuh di lantai + abu terhisap halus ke arah senjata/fokus bos.
- **Kaitan HUD:** Selalu berpasangan dengan ikon **Break** yang terlihat jelas di sebelah label telegraf di atas bar HP bos.

### 3.8 Seal (Kunci Aksi)
- **Visual 3D:** Cap segel lilin bermotif bintang delapan sudut (`#C8402D` dengan bingkai `#EFE8DA`) muncul singkat (`0.35s`) di atas lengan senjata target, lalu mengecil menjadi tanda pasif tipis di pergelangan.
- **Kaitan HUD:** Cap segel lilin yang sama menempel langsung di atas ikon aksi musuh pada kartu/telegraf HUD.

### 3.9 Heal
- **Visual 3D:** Gelombang pucat-hijau bersih (`#BFE3C9`) melingkar naik dari bawah sepatu dalam `3` kelopak kelengkungan tipis dan menguap sebelum tinggi dagu, durasi `0.65s`.

### 3.10 Active Cross-Phase Bridge
- **Visual 3D:** Pita tipis berwarna `#CFC6F0` (lebar `0.18m`, bertepi hangat `#F4F0E8`) merambat menempel di permukaan lantai dari unit pembuka ke unit target selama jembatan aktif.
- **Jejak Lantai:** Retakan halus bergaya jahitan kaca (*seam decal*) mengikuti garis pita, memudar dalam `0.6s` begitu jembatan dipicu atau berakhir.
- **Audio Pendukung:** Retakan kaca lembut + nada bel tertahan yang membuka bersih saat reaksi terpicu.

---

## 4. Batas Kinerja VFX (`REQ-PRF` Pra-Tahap 2)

- Seluruh efek pertempuran menggunakan *object pool* (nol alokasi `THREE.BufferGeometry` / `Material` di tengah animasi giliran).
- Maksimal `48` partikel aktif serentak per aksi standar dan `96` partikel pada Ultimate atau reaksi Crossphase agar `60fps` stabil di GPU terintegrasi maupun ponsel kelas menengah.
