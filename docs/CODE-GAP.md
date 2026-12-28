# Daftar Kerja Selisih Kode (`docs/CODE-GAP.md`)

Dokumen ini mencatat selisih yang **masih tersisa** antara desain aktif dengan implementasi aktual di `src/`. Seluruh entri yang sudah selesai dan teruji dihapus dari tabel ini.

*(Seluruh pekerjaan mesin tempur inti, Save v3, 10 stage Arc 1, gerbang default Golden Stage 1 di `contentGate.ts`, Tutorial T0 bertahap Stage 1-3 di `src/data/tutorial.ts`, UI Build Permanen + validasi Jangkar Silang, Battle HUD v2.4 dengan Cut-In 4-lapis + Total Damage akumulatif + Pause menu, pemecahan Roster/Archive, kamus `i18n` ID/EN, `React.lazy` code-split, pembersihan `docs/08-overhaul/` + `palette.json`, ekstraksi `Shared Blocky Rig Kit` di `src/scene/rig/`, dan promosi Kaelen v2.4 ke Stage 1 game utama sudah selesai dan teruji.)*

---

## Pekerjaan Tersisa

| ID | Selisih Aktual di Kode | Perubahan yang Dibutuhkan | Berkas Terdampak |
| :-- | :--- | :--- | :--- |
| **GAP-18B** | **Bonus Tim Rasio & Anomaly Trial:** Pengaman wajib campur pada `draftEngine.ts` dan penamaan `Simulasi Jangkar Silang` sudah aktif; Bonus Tim rasio (`3+1`/`2+2`/`1+3`) untuk roster `> 4` dan mode **Anomaly Trial** pasca-Stage 10 belum dibuat. | Tambah perhitungan Bonus Tim rasio di `src/engine/battleEngine.ts` dan mode **Anomaly Trial** pasca-Stage 10. | `src/engine/battleEngine.ts`, `src/data/anomalyTrials.ts` (baru) |
| **GAP-20B** | **Produksi 9 Hero Berikutnya, Musuh Humanoid, Pensiun `.vrm`, & Audio Penuh:** `Shared Blocky Rig Kit` (`src/scene/rig/`) dan **Kaelen Vance** (`src/scene/heroes/kaelenBlockyHero.ts`, `<= 10` DC + aset studio 2D) sudah aktif di game utama Stage 1. Hero **Sera, Lyra, Dante**, musuh humanoid (*Choir Stigmatist*, dkk.), dan 6 hero Babak II-III masih menunggu produksi rig Blocky-Stylized serta paket 5 aset studio 2D sebelum `@pixiv/three-vrm` dipensiunkan sepenuhnya. | Bangun Sera, Lyra, Dante, dan Choir Stigmatist (Babak I Stage 1-3) lalu 6 hero berikutnya sesuai [docs/tech/asset-pipeline.md](./tech/asset-pipeline.md), daftarkan di `src/scene/heroes/index.ts`, pensiunkan `@pixiv/three-vrm`, tambah kamera close-up cutscene (`2.0-3.2 m`), dan lengkapi BGM/SFX lokal di `public/assets/audio/`. | `src/scene/heroes/**`, `src/scene/AvatarRenderer.ts`, `src/audio/SoundEngine.ts`, `public/assets/**`, `package.json` |
| **GAP-21** | **Layar Judul "Cincin Waktu yang Pecah" (Tahap D1-D4):** Layar judul `C0` baru berbasis scene Three.js prosedural mandiri (`src/scene/title/`, 0 karakter, 6 segmen Pylon dengan segmen 3 pecah, gerak mendahului/mengulang, intro <= 4 detik, transisi masuk, aksesibilitas `reduceFlash`/`prefers-reduced-motion`). | Selesaikan 4 tahap berurutan (D1 statis + review screenshot -> D2 gerak & progresi -> D3 intro/audio/transisi -> D4 tes & tulis ulang `C0`). | `src/scene/title/**`, `src/ui/screens/TitleScreen.tsx`, `src/audio/SoundEngine.ts`, `DESIGN.md`, `docs/world/locations.md` |
