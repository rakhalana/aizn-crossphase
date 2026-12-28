# Resep Produksi Musuh Stage 1 (`Axiom Calibration Yard`)

Mengacu pada konfigurasi Wave 1 di [stages.ts:10-16](../../../src/data/stages.ts#L10-L16) (`['enemy_rail_hound', 'enemy_rail_hound', 'enemy_choir_stigmatist']`), Golden Stage 1 (`M2`) membutuhkan **2 model musuh** yang memenuhi standar v2.4 beserta ikon Turn Order bebas oklusi senjata:

---

## 1. `enemy_rail_hound.glb` (Axiom Rail-Hound - Konstruk Quadruped Mekanik `.glb`)

- **Format & Anggaran (`REQ-MDL-003`):** `.glb` (glTF 2.0 hard-surface, **tetap memakai jalur `.glb`** karena non-humanoid) | Target `<= 2.500` tris (batas keras `<= 3.200` tris) | Maks `4` material | Ukuran `<= 2.0 MB`.
- **Dimensi & Skala:** Panjang `1.35 m`, tinggi bahu `0.78 m`, postur anjing pemburu mekanik merunduk siap menerjang.
- **Konstruksi Hard-Surface:**
  1. Pelat baja-grafit bersudut (`#262A2E` & `#4D5A66`) + pelat porselen retak (`#E9E7DF`) di punggung + 4 kaki berengsel hidrolik nyata.
  2. Rel koil punggung paralel dengan kabel daya berklem mekanis.
  3. *Wujud Korupsi Choir (`LCP-03`):* Rahang depan dan satu lensa kamera optik (`#C8402D`) dibelah pita kaca pucat beku (`#CFC6F0` / `#382D54`) tanpa neon merah berlebihan.
- **Rig & Animasi Minimal (3 Klip di `.glb`):**
  - Rig quadruped `14-18` tulang (`Root`, `Spine`, `Head`, 4 kaki 3-segmen).
  - Klip: `Idle`, `Attack_Lunge`, `Hit_React` (bereaksi tersentak/terdorong mundur secara fisik saat menerima Skill `0.08s` hit-stop, bukan sekadar flash putih).
- **Ikon Turn Order Wajib (`hound_portrait.png` - Terverifikasi v2.4):**
  - Dirender dari sudut kepala/lensa optik saja (**0% oklusi laras rel atau badan samping**) agar tajam dan langsung dikenali pada ukuran `64x64` di Turn Order miring.
- **Perintah Optimasi `.glb`:**
  ```powershell
  npm run assets:optimize -- assets-raw/models/enemy_rail_hound.glb enemy_rail_hound --role=construct
  npm run validate:models
  ```

---

## 2. `enemy_choir_stigmatist` (Choir Stigmatist - Humanoid Rite Terkorupsi, Standar Blocky v2.4)

- **Format & Anggaran (`REQ-MDL-003`):** **Blocky-Contoured Stylized `SkinnedMesh` v2.4** (berbasis `Shared Blocky Rig Kit`, menimpa total resep `.vrm` lama) | **`<= 10` draw calls** | Tinggi `1.74 m`.
- **Siluet (`64px`):** Jubah bertudung runcing miring menutup separuh atas wajah + topeng setengah-wajah perunggu berlubang mata sempit + pedupaan berantai ayun di tangan kanan.
- **Konstruksi Blocky-Stylized:**
  1. Memakai kerangka `Shared Blocky Rig Kit` (tanpa gumpalan rambut panjang karena tertutup tudung) sehingga ringan dan berbagi sistem grounding `0.05s`.
  2. *Kostum:* Jubah usang oxblood-arang (`#6B1F2E` / `#1B1830`), keliman robek berdebu garam, selempang kain bersegel Choir.
  3. *Topeng & Wujud Korupsi Choir (`LCP-03`):* Topeng setengah wajah perunggu tua (`#B08A4A`) dengan celah mata gelap + 2 serpihan kaca pucat `#CFC6F0` membeku di bahu kiri (*Standing Fracture*, outline `0`).
  4. *Senjata (`RightHand` Bone):* Pedupaan besi-perunggu berantai ber-tulang ayun.
- **Animasi & Reaksi Hantaman:**
  - Klip minimal: `idle_combat`, `basic_attack`, `skill_cast` (mandala Choir), `hit_recoil` (stagger fisik + flash putih), `defeat_kneel`.
- **Ikon Turn Order Wajib (`stigmatist_portrait.png`):**
  - Crop ketat tudung + topeng perunggu dari kamera studio `iconMode` (**0% oklusi pedupaan atau rantai**), tajam pada `64x64` dan kontras tinggi terhadap latar miring Turn Order.
