# Product Overview: Aizn Zero: Crossphase

**Aizn Zero: Crossphase** adalah game RPG taktis turn-based anime 3D untuk browser desktop (`1920x1080`) dan mobile landscape (`844x390`, dibungkus Capacitor). Pemain memimpin regu kecil dari dua faksi yang saling curiga, **Axiom Directorate** dan **Crimson Rite**, dalam satu malam krisis di kota **New Meridian** ketika **Pylon 3** padam dan gangguan waktu **Geser** mulai melebar dari kawah **Sector Aizn-0**.

Seluruh istilah resmi dikunci di [docs/GLOSSARY.md](./docs/GLOSSARY.md).

---

## 1. Janji Inti Pemain

1. **Taktik Giliran yang Jelas dan Berbobot:** Pemain membaca antrean **Action Value (AV)**, mengelola **SP** bersama, menumpuk tanda **Vector Lock** dan **Rite Sigil**, memicu reaksi **Crossphase** (`Fracture` dan `Collapse`), mengambil risiko **Paksa** dan **Beban**, serta memotong giliran musuh lewat **Ultimate**.
2. **Alasan Dunia yang Menyatu dengan Mekanik:** Tim wajib campur bukan sekadar bonus angka. Di dalam zona **Geser**, dua disiplin berbeda saling menahan sebagai **Jangkar Silang** agar operator tidak tergelincir ke depan atau ke belakang waktu (lihat [docs/world/cosmology.md](./docs/world/cosmology.md)).
3. **Presentasi 3D Anime Ringan dan Konsisten:** Karakter humanoid dibangun dengan rig in-house bergaya *Blocky-Contoured Stylized* (`<= 12` draw calls per hero, `>= 55 FPS` mobile) dan seluruh aset 2D HUD serta Cut-In dirender langsung dari rig 3D yang sama (lihat [docs/tech/asset-pipeline.md](./docs/tech/asset-pipeline.md)).

---

## 2. Pilar Desain

| Pilar | Aturan Inti | Rujukan |
| :--- | :--- | :--- |
| **1. Dunia Berhukum Jelas** | Axiom membaca masa depan; Rite menahan masa lalu. Setiap aturan tempur punya jejak visual dan sosial di kota. | [docs/world/cosmology.md](./docs/world/cosmology.md) |
| **2. Individu Berkarakter** | 10 tokoh playable punya suara, postur, kostum 3 lapis, motif faksi lawan, alasan bergabung, dan urusan yang belum selesai. | [docs/characters/axiom.md](./docs/characters/axiom.md), [docs/characters/rite.md](./docs/characters/rite.md) |
| **3. Hasil Terbaca Sejak Sebelum Aksi** | Angka combat (AV, HP, estimasi, Total Damage akumulatif) aktif secara default, dengan opsi mode ringkas di Settings. | [DESIGN.md](./DESIGN.md) |
| **4. Adegan Cerita 3D Dekat & Ringkas** | Cutscene memakai kamera close-up / over-the-shoulder di atas panggung 3D dengan papan nama faksi dan naskah ringkas. | [DESIGN.md](./DESIGN.md), [docs/story/00-overview.md](./docs/story/00-overview.md) |
| **5. Kinerja 60 FPS di Perangkat Menengah** | Anggaran keras `<= 12` DC per hero, `<= 70` DC idle battle, `>= 55 FPS` mobile `844x390`, `0` shadow map real-time. | [docs/tech/asset-pipeline.md](./docs/tech/asset-pipeline.md) |
| **6. Progresi Permanen Tanpa Gacha** | Pertumbuhan datang dari bermain: Level, Tuning, Focus, dan Overdrive; seluruh 10 hero terbuka lewat cerita. | [docs/combat/progression.md](./docs/combat/progression.md) |
| **7. Belajar Bertahap Lewat Kejadian** | Maksimal 3 mekanik baru per stage; istilah dikenalkan saat kejadian di lapangan, bukan lewat dinding teks. | [docs/story/00-overview.md](./docs/story/00-overview.md) |

---

## 3. Cakupan Rilis Arc 1: *Malam Pylon Terputus*

| Bidang | Cakupan Arc 1 (10 Stage) | Status Implementasi |
| :--- | :--- | :--- |
| **Kampanye Cerita** | 10 stage dalam 24 jam (Tahun 22 ZM): Babak I (Stage 1-3 orientasi bertahap), Babak II (Stage 4-7), Babak III (Stage 8-10 puncak Arc 1). | `[ADA: src/data/stages.ts, src/data/dialogues.ts]` (Stage 1-3 aktif di `contentGate.ts`) |
| **Roster Playable** | 10 hero (5 Axiom, 5 Rite) terbuka penuh lewat cerita: Kaelen (1), Sera (2), Lyra & Dante (3), Isolde (4), Renji (5), Malakor (6), Mira (7), Vespera (8), Noel (9), lengkap sebelum Stage 10. | `[ADA: src/data/characters.ts, src/storage/saveStore.ts]` |
| **Sistem Tempur** | AV timeline, SP bersama, Ultimate Interrupt, Domain (`Kinetic`/`Flux`/`Arcane`), Tanda (`Vector Lock`/`Rite Sigil`), Crossphase (`Fracture`/`Collapse`), Charging, Paksa/Beban/Hantaman Balik, Cangkang Celah, Stagger Gauge. | `[ADA: src/engine/]` (terverifikasi 53 unit test + soak test 50 seed; lihat [docs/combat/rules.md](./docs/combat/rules.md)) |
| **Mode Pasca-Stage 10** | **Simulasi Jangkar Silang** (Draft lokal / sparring dengan aturan tim wajib campur) dan **Anomaly Trial**. | `[ADA]` Simulasi Jangkar Silang di `src/engine/draftEngine.ts`; `[TARGET]` Anomaly Trial & Bonus Tim rasio |
| **Presentasi 3D & HUD** | Rig Blocky-Stylized (`<= 12` DC), paket 5 aset studio 2D, Battle HUD dengan Turn Order miring & Kartu Party pop-out, Skill 1 kamera, Adegan Ultimate 2 fase, audio lokal `.wav`/`.ogg`, i18n ID/EN. | `[ADA]` referensi Kaelen di `src/proto/`; `[TARGET]` integrasi ke game utama (lihat [docs/CODE-GAP.md](./docs/CODE-GAP.md)) |
| **Arc 2 & Online PvP** | Benih cerita pasca-Arc 1 ([docs/story/arc-02-seeds.md](./docs/story/arc-02-seeds.md)) dan ruang daring WebSocket ditunda ke pasca-Arc 1. | Ditunda (di luar cakupan Arc 1) |

---

## 4. Gerbang Kelayakan Rilis

Suatu stage atau hero hanya boleh dibuka melalui `src/config/contentGate.ts` apabila memenuhi seluruh syarat:
1. Nol aset placeholder atau model sementara terlihat pemain.
2. Seluruh hero dan musuh di stage lulus kontrak teknis di [docs/tech/asset-pipeline.md](./docs/tech/asset-pipeline.md).
3. Nol elemen HUD menimpa wajah karakter pada `1920x1080` dan `844x390`; tombol sentuh minimum `44x44px`.
4. Performa stabil `>= 55 FPS` pada `844x390` dan `60 FPS` pada desktop iGPU, dengan `0` error konsol.
5. Audio BGM, SFX tempur, dan foley UI bersumber dari berkas audio lokal (`public/assets/audio/`), dengan synth sebagai cadangan darurat.
