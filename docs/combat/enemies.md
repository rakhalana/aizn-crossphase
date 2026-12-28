# Daftar Musuh, Elite, & Boss (`docs/combat/enemies.md`)

Seluruh 6 arketipe musuh reguler, 3 elite, 3 boss kampanye, dan 2 relay terverifikasi di `src/data/enemies.ts` `[ADA]`. Mekanik **Cangkang Celah** pada unit anomali dan **Stagger Gauge** berstatus `[TARGET]`. Spesifikasi pipeline aset `.glb` / Blocky dan aturan potret `0%` oklusi senjata berada di [docs/tech/asset-pipeline.md](../tech/asset-pipeline.md).

---

## 1. Enam Arketipe Musuh Reguler `[ADA: src/data/enemies.ts]`

| Nama Resmi (`ID`) | Faksi / Domain / Role | Stat Dasar (`HP / ATK / DEF / SPD`) | Peran Tempur & Pola Utama | Jalur Aset 3D & Potret |
| :--- | :---: | :---: | :--- | :--- |
| **Hijacked Rail-Hound** (`enemy_rail_hound`) | Axiom / `Kinetic` / `Striker` | `780 / 255 / 155 / 115` | Drone quadruped cepat, rapuh; memasang `Vector Lock` (`Overcharged Bolt`, `Rail Pounce`). | `.glb` hard-surface (`<= 8` DC, 3 klip) `[ADA: public/assets/models/enemy_rail_hound.glb]`; potret kepala `0%` oklusi `[ADA: src/proto/]`. |
| **Vector Enforcer** (`enemy_vector_enforcer`) | Axiom / `Flux` / `Disruptor` | `920 / 220 / 185 / 120` | Pasukan Division Zero bajakan; memundurkan AV (`10%-20%`) dan memasang `Slow` + `Vector Lock`. | Blocky-Stylized humanoid (`<= 10` DC, 5 klip) `[TARGET]`. |
| **Pylon Aegis-Construct** (`enemy_pylon_construct`) | Axiom / `Flux` / `Warden` | `1320 / 185 / 265 / 96` | Golem perisai heksagonal; `Lattice Wall` (`30%` Max HP Shield + `Taunt` + `12%` Shield sekutu sebelah). | `.glb` hard-surface (`<= 8` DC) `[TARGET]`. |
| **Choir Stigmatist** (`enemy_choir_stigmatist`) | Rite / `Arcane` / `Tactician` | `860 / 230 / 170 / 111` | Penyusup berjubah & bertopeng perunggu; memajukan AV sekutu (`+20%`) + `+20% ATK` + memasang `Rite Sigil`. | Blocky-Stylized humanoid (`<= 10` DC, tudung + topeng perunggu + serpihan kaca `#CFC6F0` di bahu kiri + pedupaan) `[TARGET]`. |
| **Salt-Ward Acolyte** (`enemy_salt_acolyte`) | Rite / `Arcane` / `Warden` | `1080 / 190 / 230 / 101` | Penjaga reliquary; memberi Shield `18%` + Cleanse `1` debuff (`Reliquary Ward`) dan heal/shield tim. | Blocky-Stylized humanoid (`<= 10` DC) `[TARGET]`. |
| **Cinder Effigy-Husk** (`enemy_effigy_husk`) | Rite / `Flux` / `Breaker` | `980 / 240 / 200 / 109` | Konstruk porselen-garam hidup; memasang `Hex Burn` True DoT + `Reflect 25%` + detonasi Hex Burn. **`[TARGET]` Varian anomali Stage 2+ membawa Cangkang Celah.** | `.glb` / Blocky konstruk ber-retakan kristal `#CFC6F0` `[TARGET]`. |

### Varian Khusus Stage 1-3 `[TARGET]`
- **Target Training Drone (Stage 1):** Memakai profil *Hijacked Rail-Hound* berskala pengenalan (`statScale` rendah) dengan jejak kerak garam merah di intinya; memperkenalkan `Vector Lock`, niat terbaca, dan `Guard`.
- **Anomalous Husk ber-Cangkang Celah (Stage 2 & Stage 3 Wave 2):** Memakai profil *Cinder Effigy-Husk* dengan status pasif **`Cangkang Celah`** (`0.25x` damage dari serangan biasa; pecah permanen oleh 1 Crossphase). Di Stage 2, Husk ini tidak dimaksudkan untuk dibunuh (objektif adalah bertahan/evakuasi); di Stage 3, pemain memecahkan Cangkang Celahnya lewat `Fracture` atau `Collapse`.

---

## 2. Tiga Elite Tengah Kampanye `[ADA: src/data/enemies.ts]`

| Nama Resmi (`ID`) | Faksi / Domain / Role | Stat (`HP / ATK / DEF / SPD`) | Ancaman Khusus |
| :--- | :---: | :---: | :--- |
| **Grand Effigy Weaver** (`elite_effigy_weaver`) | Rite / `Arcane` / `Breaker` | `2950 / 275 / 220 / 112` | `Charging: Mass Calcification` (tiap 3 giliran mulai giliran 2 -> AoE `135% ATK` + `2x Hex Burn`); dipatahkan lewat Hard CC / Stagger. |
| **Choir Executioner** (`elite_choir_executioner`) | Axiom / `Kinetic` / `Striker` | `2200 / 295 / 205 / 113` | Berpasangan dengan *Choir High Cantor* untuk memicu `Crossphase: Fracture` ke regu pemain. |
| **Choir High Cantor** (`elite_choir_cantor`) | Rite / `Arcane` / `Striker` | `2200 / 285 / 195 / 116` | Menyebar `Rite Sigil` AoE ke seluruh regu pemain untuk membuka kombo *Choir Executioner*. |

---

## 3. Tiga Boss Kampanye & Dua Relay `[ADA: src/data/enemies.ts]`

| Nama Resmi (`ID`) | Stage Arc 1 | Faksi / Domain | Stat (`HP / ATK / DEF / SPD`) | Mekanik Kunci & Cara Patahkan |
| :--- | :---: | :---: | :---: | :--- |
| **Malakor Veyne, High Adjudicator** (`boss_malakor_tribunal`) | Stage 5 | Rite / `Kinetic` | `2600 / 265 / 225 / 114` | `Charging: Grand Edict of Silence` tiap 3 giliran (AoE `145%` + strip + `Seal`). Patahkan dengan Hard CC (`Sera` Stun) atau Stagger. Memakai 1 rig yang sama dengan hero Malakor. |
| **Siege Colossus MK-Zero** (`boss_siege_colossus`) | Stage 8 | Axiom / `Flux` | `3800 / 290 / 280 / 100` | Passive `Shield-Gated Chassis`: kebal Hard CC saat memegang Shield `850 HP` sambil `Charging: Orbital Rail Sweep`. Hancurkan Shield (`Mira`/`Vespera`) untuk mematahkan (`-25% DEF` Staggered). |
| **Archon of the Severed Meridian** (`boss_archon_meridian`) | Stage 10 | Rite / `Arcane` -> `Flux` (Babak Boss 2) | `5200 / 315 / 250 / 112` | Ditopang **Left Relay: Axiom Node** (`1350 HP`, `Kinetic`) dan **Right Relay: Rite Reliquary** (`1350 HP`, `Arcane`). Tiap Relay hidup mengurangi damage ke Archon `-25%`; menghancurkan Relay memicu `500` True Damage balik ke Archon + `+2 SP`. Di `<= 50%` HP masuk **Babak Boss 2** (`Domain Flux`, cleanse diri, langsung `Charging: Total Convergence` `220% ATK` AoE -> patahkan dengan Crossphase atau Hard CC). |

---

## 4. Korupsi Visual Choir
Seluruh musuh yang dibajak Choir ditandai secara hemat dengan **pita kaca pucat beku (`#CFC6F0` / `#382D54`)** dan kerak kristal garam merah pada celah pelindung/lensa tanpa pendaran neon merah berlebih.
