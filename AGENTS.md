# Panduan Kerja Agent (`AGENTS.md`)

Berkas ini adalah titik masuk tunggal bagi setiap agent yang bekerja pada repositori **Aizn Zero: Crossphase**. Ikuti urutan baca dan batas kerja di bawah ini sebelum mengubah kode atau dokumentasi.

---

## 1. Urutan Baca Wajib

1. [PRODUCT.md](./PRODUCT.md): ringkasan game, pilar desain, cakupan Arc 1, dan target rilis.
2. [docs/GLOSSARY.md](./docs/GLOSSARY.md): daftar istilah resmi (ID dan EN) beserta panggung pertama kemunculannya.
3. [docs/CODE-GAP.md](./docs/CODE-GAP.md): daftar selisih terurut antara desain aktif dengan kode di `src/`.
4. Dokumen sesuai bidang tugas:
   - **UI, HUD, VFX, audio, kamera:** [DESIGN.md](./DESIGN.md)
   - **Mekanik tempur, angka, musuh, progresi:** [docs/combat/rules.md](./docs/combat/rules.md), [docs/combat/numbers.md](./docs/combat/numbers.md), [docs/combat/enemies.md](./docs/combat/enemies.md), [docs/combat/progression.md](./docs/combat/progression.md)
   - **Dunia dan sejarah:** [docs/world/cosmology.md](./docs/world/cosmology.md), [docs/world/history.md](./docs/world/history.md), [docs/world/factions.md](./docs/world/factions.md), [docs/world/civic-life.md](./docs/world/civic-life.md), [docs/world/locations.md](./docs/world/locations.md)
   - **Karakter dan hubungan:** [docs/characters/axiom.md](./docs/characters/axiom.md), [docs/characters/rite.md](./docs/characters/rite.md), [docs/characters/relationships.md](./docs/characters/relationships.md)
   - **Cerita Arc 1 (Stage 1-10):** [docs/story/00-overview.md](./docs/story/00-overview.md), `docs/story/stage-01.md` sampai `docs/story/stage-10.md`, dan [docs/story/arc-02-seeds.md](./docs/story/arc-02-seeds.md)
   - **Arsitektur kode dan pipeline aset 3D/2D:** [docs/tech/architecture.md](./docs/tech/architecture.md), [docs/tech/asset-pipeline.md](./docs/tech/asset-pipeline.md)

---

## 2. Aturan Sumber Kebenaran Tunggal

- **Satu fakta ditulis di satu tempat.** Dokumen lain cukup menautkannya.
- **Status fakta wajib jujur:** setiap mekanik memakai penanda `[ADA]` (terverifikasi di `src/`, sebut berkasnya) atau `[TARGET]` (belum diimplementasi). Jangan menulis `[TARGET]` seolah sudah jalan.
- **Istilah resmi wajib dipatuhi:** pakai istilah di [docs/GLOSSARY.md](./docs/GLOSSARY.md). Jargon lore (seperti *Substrate*, *Cortical Slide-Rule*, *Cinnabar Halite*) hanya untuk dialog dan Archive, bukan label tombol.
- **Selisih kode hanya dicatat di [docs/CODE-GAP.md](./docs/CODE-GAP.md).** Saat entri kode selesai dikerjakan dan teruji, perbarui status `[TARGET]` -> `[ADA]` pada dokumen terkait lalu hapus entri yang sudah beres dari `docs/CODE-GAP.md`.
- **Tulis ulang di tempat:** jangan buat folder arsip, berkas `-old`/`-v2`, atau catatan riwayat di dalam dokumen aktif. Riwayat dikelola git.

---

## 3. Batas Arsitektur & Verifikasi

- `src/engine/` wajib tetap 100% deterministik dan bebas dari Three.js, DOM, atau API browser (lihat [docs/tech/architecture.md](./docs/tech/architecture.md)).
- Semua warna UI dan material karakter mengikuti token palet resmi tanpa warna default Tailwind.
- Setelah mengubah kode atau konfigurasi, jalankan verifikasi workspace:
  - `npm run typecheck`
  - `npm test`
  - `node scripts/palette-lint.mjs --scan-src`
  - `npm run build`
- Untuk aset karakter 3D dan studio 2D, ikuti kontrak penuh di [docs/tech/asset-pipeline.md](./docs/tech/asset-pipeline.md).
