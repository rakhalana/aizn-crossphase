# Arsitektur Teknis (`docs/tech/architecture.md`)

Dokumen ini menjelaskan batas lapisan kode, kebijakan dependensi, anggaran kinerja, dan struktur folder aktif pada repositori `aizn-crossphase`. Daftar pekerjaan perubahan kode yang belum dikerjakan dicatat di [docs/CODE-GAP.md](../CODE-GAP.md).

---

## 1. Pemisahan 5 Lapisan `[ADA]`

```text
src/data/       -> Definisi statis (karakter, musuh, stage, domain, upgrade, dialog, palet)
      |
      v
src/engine/     -> Mesin tempur deterministik 100% murni TypeScript (nol Three.js / DOM / browser API)
      |
      v
src/app/        -> BattleCoordinator: jembatan event mesin ke animasi, kamera, VFX, dan audio
      |
      +--> src/scene/   (Three.js rendering, rig karakter, backdrop InstancedMesh, kamera, VFX)
      +--> src/audio/   (SoundEngine: pemutar WAV/OGG lokal + ducking BGM + cadangan synth)
      +--> src/ui/      (React screens, Battle HUD, Cut-In, modal, Settings)
```

### Aturan Batas Keras
1. **`src/engine/` harus 100% deterministik `[ADA: src/engine/rng.ts, src/engine/battleEngine.ts]`:**
   - Tidak boleh mengimpor `three`, `react`, `window`, `document`, atau `Math.random()`.
   - Setiap mekanik baru (`Paksa`, `Beban`, `Hantaman Balik`, `Cangkang Celah`, `Stagger Gauge`, pemilihan niat AI lebih awal, progresi permanen) wajib masuk ke `src/engine/` lengkap dengan unit test `vitest` dan soak test deterministik.
2. **Satu titik gerbang konten `[ADA: src/config/contentGate.ts]`:**
   - Hero, stage, dan mode yang belum lolos gerbang kualitas disembunyikan dari UI pemain lewat `contentGate.ts` tanpa menghapus data save pemain.
3. **Penyimpanan aman `[ADA: src/storage/saveStore.ts]`:**
   - Seluruh perubahan skema save wajib menyediakan migrasi murni (`hydrateSaveData`) beserta unit test, serta menjaga kompatibilitas progres pemain.

---

## 2. Kebijakan Dependensi & Paket Aset

- **Karakter Humanoid (Hero & Musuh Humanoid):** Dibangun dengan **Shared Blocky Rig Kit** di atas Three.js `SkinnedMesh` standar + atlas wajah UV Canvas (`[ADA: src/proto/kaelenBlockyRig.ts]` -> `[TARGET: src/scene/rig/]`). Jalur ini tidak membutuhkan plugin runtime eksternal.
- **Konstruk Mekanik & Bos Non-Humanoid:** Memakai `GLTFLoader` bawaan Three.js untuk memuat berkas `.glb` teroptimasi (`<= 4.500` tris reguler, `<= 11.000` tris bos).
- **Perkakas Build/Audit (Nol Biaya Runtime):**
  - `@gltf-transform/cli`, `@gltf-transform/core`, `@gltf-transform/functions`, `sharp` untuk optimasi `.glb`.
  - `scripts/palette-lint.mjs` untuk memverifikasi 0 warna default Tailwind dan 15/15 kontras WCAG.
  - Skrip capture studio headless untuk membakar paket 5 aset PNG 2D dan memeriksa metrik FPS/draw call secara otomatis.

---

## 3. Struktur Folder Target

```text
aizntbase/
├── public/
│   ├── fonts/                   # Marcellus, Barlow Semi Condensed, IBM Plex Mono (.woff2)
│   └── assets/
│       ├── characters/<id>/     # 5 aset 2D studio per hero (splash, cutin 3x2, portrait, party_bust)
│       ├── models/              # .glb konstruk mekanik & manifest + LICENSES.md
│       └── audio/               # BGM (.ogg) + SFX per hero & UI foley (.wav/.ogg)
├── scripts/
│   ├── palette-lint.mjs         # Linter palet & kontras WCAG
│   └── optimize-models.mjs      # Kompresi .glb konstruk mekanik
└── src/
    ├── config/                  # contentGate.ts
    ├── data/                    # characters, enemies, stages, domains, upgrades, dialogues, i18n
    ├── engine/                  # battleEngine, resolver, timeline, ai, draftEngine, rng, types
    ├── app/                     # BattleCoordinator, mobileOrientation
    ├── scene/
    │   ├── rig/                 # [TARGET] Shared Blocky Rig Kit (32 tulang, face atlas, grounding)
    │   ├── heroes/              # [TARGET] 10 hero & musuh humanoid Blocky-Stylized
    │   ├── env/                 # EnvironmentAssetLoader, EnvironmentLighting, EnvironmentShaders
    │   ├── AnimeToonMaterial.ts # Toon shader 3-band + kulit hangat + outline welded
    │   ├── CameraRig.ts         # OTS, Support, Overview, Cutscene Close-Up, Skill 1-Cam, Ultimate
    │   └── VfxManager.ts        # Pooled 5-arketipe VFX + muzzle flash + 2-frame impact
    ├── audio/                   # SoundEngine.ts
    ├── storage/                 # saveStore.ts
    └── ui/                      # screens/ + components/ + icons/
```

---

## 4. Anggaran Performa & Kualitas

| Metrik | Target Desktop (`1920x1080`) | Target Mobile (`844x390`) | Referensi Terukur (`src/proto/`) |
| :--- | :---: | :---: | :---: |
| **Frame Rate** | `60 FPS` | `>= 55 FPS` (`60 FPS` target) | `60 FPS avg` (`59 FPS` min) |
| **Max Pixel Ratio (DPR)** | `1.5` | `1.0` | Dibatasi `Math.min(dpr, cap)` |
| **Draw Calls per Hero** | `<= 12` (`10` target) | `<= 10` (outline opsional) | `10 DC` |
| **Total Draw Calls Battle** | `<= 70` idle / `<= 95` peak | `<= 55` idle / `<= 70` peak | `50 - 53 DC` (1v1 + Axiom Yard) |
| **Partikel VFX Aktif** | `<= 48` biasa / `<= 96` Ult | `<= 24` biasa / `<= 48` Ult | Object pool, 0 alokasi runtime |
| **Real-Time Shadow Maps** | `0` (Nonaktif) | `0` (Nonaktif) | Contact shadow disc di kaki |
| **Code-Splitting** | `[TARGET]` Pisah chunk `three`, `audio`, `roster`, dan `stages` lewat `React.lazy` | Sama | Saat ini chunk utama `~720 kB` |

---

## 5. Perintah Verifikasi Wajib

```powershell
npm run typecheck
npm test
node scripts/palette-lint.mjs --scan-src
npm run build
```
