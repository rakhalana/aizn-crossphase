# Model Acceptance Report & Status GATE A

Laporan ini merekam hasil validasi otomatis (`scripts/validate-model.mjs`) dan peninjauan visual langsung di WebGL (`/dev/model-lab`) untuk seluruh **6 aset Stage 1** (`4` hero starter `.vrm` + `2` musuh Stage 1 `.vrm`/`.glb`).

- **Alat Validasi Otomatis:** [validate-model.mjs](../../scripts/validate-model.mjs) (`npm run validate:models` -> **EXIT CODE `0`**)
- **Skrip Pipeline Aset:** [build-hero-vrm.py](../../scripts/build-hero-vrm.py), [build-rail-hound.py](../../scripts/build-rail-hound.py), [optimize-models.mjs](../../scripts/optimize-models.mjs)
- **Alat Inspeksi Visual 3D:** [dev/model-lab/index.html](../../dev/model-lab/index.html)
- **Daftar Lisensi Terverifikasi:** [LICENSES.md](../../public/assets/models/LICENSES.md)

---

## 1. Status GATE A: **SYARAT TEKNIS TERPENUHI (`4 / 4` HERO + `2 / 2` MUSUH STAGE 1 DITERIMA) - MENUNGGU KONFIRMASI `"GATE A lulus"`**

- Syarat minimum GATE A (`>= 2` hero `.vrm` lulus validator + rubrik `>= 80 / 100`) telah **dilampaui**: seluruh **4 hero starter** dan **2 musuh Stage 1** terdaftar di [manifest.json](../../public/assets/models/manifest.json), lolos `npm run validate:models` (`exit 0`), dan telah diperiksa visualnya satu per satu di `/dev/model-lab` dengan skor `85 - 92 / 100`.
- Sesuai aturan `R1`, nol berkas produksi di `src/` diubah sebelum Anda memberi lampu hijau **`"GATE A lulus"`**.

> [!NOTE]
> **Transparansi Basis CC0 vs Pahatan Blender Khusus:** Karena mesin lokal tidak memiliki instalasi Blender/VRoid Studio GUI, kelima model humanoid dibangun secara otomatis dari basis anime **Pixiv VRoid Studio CC0 1.0 Public Domain** terverifikasi (`licenseName: CC0`, `commercial: Allow` di dalam biner `.vrm`) yang dioptimasi, diskalakan ke tinggi canon, diwarnai ulang ke palet terkunci `palette.json`, dilengkapi senjata & motif `LCP-02`/`LCP-03` pada tulang humanoid, dan di-bake `_SMOOTH_NORMAL` + `COLOR_0`. Jika kelak Anda ingin mengganti salah satu berkas `.vrm` dengan versi pahatan mantel khusus di Blender, cukup timpa `assets-raw/models/<id>.vrm` lalu jalankan `npm run assets:optimize` dan `npm run validate:models`.

---

## 2. Tabel Penerimaan Aset Stage 1 (`6 / 6` DITERIMA)

| Unit ID | Peran & Faksi | Tris (`REQ-MDL-003`) | Mats / Ukuran | Rig / Expr / Spring | Bukti Visual `/dev/model-lab` | Skor Rubrik (`>= 80`) | Keputusan |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: | :---: |
| `kaelen` | Hero Starter (Axiom Striker) | `9.384` *(cap `<= 10.000`)* | `6` / `2.00 MB` | VRM 0.x / `14/14` + `squint_calculate` / `10` chains | [kaelen-model-lab.png](./model-lab-evidence/kaelen-model-lab.png) | **`87 / 100`** | **DITERIMA** |
| `sera` | Hero Starter (Axiom Disruptor) | `8.970` *(cap `<= 10.000`)* | `7` / `2.03 MB` | VRM 0.x / `14/14` + `cocky_grin` / `16` chains | [sera-model-lab.png](./model-lab-evidence/sera-model-lab.png) | **`88 / 100`** | **DITERIMA** |
| `lyra` | Hero Starter (Rite Warden) | `9.488` *(cap `<= 10.000`)* | `7` / `2.13 MB` | VRM 0.x / `14/14` + `gentle_resolve` / `16` chains | [lyra-model-lab.png](./model-lab-evidence/lyra-model-lab.png) | **`92 / 100`** | **DITERIMA** |
| `dante` | Hero Starter (Rite Tactician) | `9.693` *(cap `<= 10.000`)* | `7` / `2.02 MB` | VRM 0.x / `14/14` + `amused_smirk` / `13` chains | [dante-model-lab.png](./model-lab-evidence/dante-model-lab.png) | **`89 / 100`** | **DITERIMA** |
| `enemy_choir_stigmatist` | Musuh Stage 1 (Rite Humanoid) | `5.358` *(cap `<= 6.000`)* | `5` / `0.93 MB` | VRM 0.x / topeng perunggu solid / `17` chains | [enemy_choir_stigmatist-model-lab.png](./model-lab-evidence/enemy_choir_stigmatist-model-lab.png) | **`86 / 100`** | **DITERIMA** |
| `enemy_rail_hound` | Musuh Stage 1 (Mekanik Quadruped) | `1.304` *(target `<= 2.500`)* | `3` / `0.23 MB` | 16 tulang / 3 klip animasi | [enemy_rail_hound-model-lab.png](./model-lab-evidence/enemy_rail_hound-model-lab.png) | **`85 / 100`** | **DITERIMA** |

---

## 3. Rincian Skor Rubrik 100 Poin (Hasil Inspeksi Langsung `/dev/model-lab`)

| Unit ID | 1. Siluet 64px & Tinggi (`/20`) | 2. Kostum & Motif `LCP-02`/`03` (`/20`) | 3. Wajah, Rambut & 14 Expr (`/20`) | 4. Nilai & Palet (`/15`) | 5. Outline & Material (`/15`) | 6. Rig, Senjata & Spring (`/10`) | Total |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `kaelen` | `17` | `16` | `18` | `13` | `14` | `9` | **`87`** |
| `sera` | `18` | `16` | `18` | `13` | `14` | `9` | **`88`** |
| `lyra` | `19` | `18` | `18` | `14` | `14` | `9` | **`92`** |
| `dante` | `18` | `17` | `18` | `13` | `14` | `9` | **`89`** |
| `enemy_choir_stigmatist` | `17` | `17` | `16` | `13` | `14` | `9` | **`86`** |
| `enemy_rail_hound` | `18` | `16` | `15` | `13` | `14` | `9` | **`85`** |

*Catatan Profiling:* Keempat hero berada pada rentang `8.970 - 9.693` tris (lulus batas keras *Balanced Tier* `<= 10.000` tris, sedikit di atas target ideal `8.500` karena menjaga 100% helai rambut dan jari tangan tetap rapi). Profiling performa 8 unit aktif di GPU terintegrasi akan diukur langsung pada Tahap 4 & Tahap 6 (`REQ-PERF-002`).
