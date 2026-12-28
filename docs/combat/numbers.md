# Angka & Rumus Tempur (`docs/combat/numbers.md`)

Seluruh angka berlabel `[ADA]` diambil langsung dari `src/engine/` dan `src/data/`. Seluruh angka berlabel `[TARGET]` adalah **nilai awal untuk diuji** melalui unit test dan simulasi soak test 50 seed.

---

## 1. Rumus Inti Mesin Tempur `[ADA]`

### 1.1 Timeline & Action Value (`src/engine/timeline.ts`)
- `BASE_DISTANCE = 10000`
- `effectiveSPD = max(20, round(baseSPD * (1 + hasteBonus - slowPenalty)))` (`Haste = +20%`, `Slow = -20%`)
- `BaseAV = 10000 / effectiveSPD`
- `AV Advance / Pushback`: `shift = BaseAV * (pct / 100)` (`Advance` diklem minimum `0`).
- Perubahan SPD di tengah giliran: `newAV = max(0, oldAV * (oldSPD / newSPD))`.

### 1.2 Damage (`src/engine/resolver.ts:454-583`)
- `effectiveATK = round(baseATK * (1 + atkUpBonus))` (`atk_up` default `+20%`)
- `rawDamage = (effectiveATK * atkMult + baseDEF * defMult) * (1 + totalBonusDmg)`
- `effectiveDEF = max(0, targetDEF * (1 - totalDefIgnore - vectorLockStacks * 0.05 - staggerDefDrop))`
- `defMitigation = 1000 / (1000 + effectiveDEF)`
- `nonCrit = max(1, round(rawDamage * defMitigation * domainMult * guardMult * aoeMult * relayMult))`
  - `domainMult`: `1.20` (unggul), `1.00` (netral), `0.80` (lemah) (`src/data/domains.ts:55-59`)
  - `guardMult`: `0.65` saat target `Guard`, lainnya `1.00`
  - `aoeMult`: `0.70` jika `aoe_mitigation` aktif; dikali `0.90` tambahan jika Noel hidup & ber-Shield
  - `relayMult`: `max(0.25, 1 - livingRelays * 0.25)` pada *Archon of the Severed Meridian*
- `crit = max(1, round(nonCrit * effectiveCritDmg))` (`Crit Rate` diklem `0.00 - 1.00`)
- **True Damage** (Hex Burn, Crossphase: Fracture, Reflect, Relay Backlash): mengabaikan `DEF` dan `Shield`.
- **Hex Burn DoT (`src/engine/battleEngine.ts:403`):** `round(sourceATK * 0.45 * stacks)` di awal giliran korban; *Idol Detonation* Vespera meledakkan `round(sourceATK * 0.45 * stacks * remainingTurns)`.

### 1.3 Peluang Status & CC (`src/engine/resolver.ts:231-253`)
- Status non-CC dengan `baseChance >= 1` (buff & tanda faksi) selalu berhasil (`100%`).
- Untuk `Stun`, `Seal`, `Slow`, `Hex Burn`:
  - `chance = clamp(0.10, 0.95, (baseChance + bonusChance) * (1 + casterEffectHit) * (1 - targetEffectiveEffectRes))`
- Setelah sembuh atau di-Cleanse dari Hard CC (`Stun`/`Seal`), unit memperoleh `cc_immunity` selama `1` giliran (`resolver.ts:688-709`).

---

## 2. Nilai Awal Mekanik Tempur `[ADA: src/engine/resolver.ts, src/engine/battleEngine.ts]`

| Mekanik | Parameter | Nilai Awal | Catatan |
| :--- | :--- | :---: | :--- |
| **Vector Lock** | Pengurangan DEF | `-5%` / stack (maks `3`) | `[ADA: src/engine/resolver.ts]` |
| **Vector Lock** | Efek tema | Tampilkan `plannedIntent` musuh | `[ADA: src/engine/ai.ts, BattleScreen.tsx]` |
| **Rite Sigil** | Pengurangan Heal & Shield diterima | `-25%` (`1` stack, `2` giliran) | `[ADA: src/engine/resolver.ts]` |
| **Paksa** | Biaya HP | `10%` HP maks (minimal sisa `1` HP) | `[ADA: src/engine/battleEngine.ts]` |
| **Paksa** | Bonus keluaran (`SP >= 1`) | `+25%` damage / heal / shield | `[ADA: src/engine/battleEngine.ts]` |
| **Beban (Axiom)** | Penalti saat `Beban = 1` | `BaseAV * 1.10` (`10%` lebih lambat) | `[ADA: src/engine/resolver.ts]` |
| **Beban (Rite)** | Penalti saat `Beban = 1` | Heal diterima `-20%` | `[ADA: src/engine/resolver.ts]` |
| **Hantaman Balik (Axiom)** | Paksa lagi saat `Beban = 1` | Mundur tambahan `40%` AV | `[ADA: src/engine/battleEngine.ts]` |
| **Hantaman Balik (Rite)** | Paksa lagi saat `Beban = 1` | Giliran berikutnya hanya `Basic` / `Guard` (`Ultimate` ikut terkunci) | `[ADA: src/engine/resolver.ts, battleEngine.ts]` |
| **Cangkang Celah** | Reduksi damage non-Crossphase | `0.25x` damage (`-75%`) | `[ADA: src/engine/resolver.ts, battleEngine.ts]` |
| **Stagger Gauge** | Kapasitas bar | Regular `60` / Elite `120` / Boss `240` | `[ADA: src/engine/resolver.ts]` |
| **Stagger Damage** | Kikis bar (Domain unggul) | Basic `10` / Skill `20` / Ult `30` | `[ADA: src/engine/resolver.ts]` |
| **Stagger Damage** | Kikis bar (Reaksi Crossphase) | `+30` flat (semua Domain) | `[ADA: src/engine/battleEngine.ts]` |
| **Staggered** | Efek saat bar habis | AV mundur `25%`, `DEF -20%`, batal `Charging` | `[ADA: src/engine/resolver.ts, battleEngine.ts]` |

---

## 3. Stat Dasar 10 Hero Playable `[ADA: src/data/characters.ts]`

| Hero | Faksi | Domain | Role | HP | ATK | DEF | SPD | Crit | EffHit | EffRes |
| :--- | :---: | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Kaelen Vance** | Axiom | `Kinetic` | `Striker` | 1050 | 310 | 190 | 112 | 15% | 0% | 10% |
| **Sera Kuroda** | Axiom | `Flux` | `Disruptor` | 1020 | 235 | 200 | 124 | 10% | 20% | 10% |
| **Dr. Renji Takeda** | Axiom | `Arcane` | `Tactician` | 1160 | 220 | 220 | 116 | 10% | 10% | 20% |
| **Mira Solis** | Axiom | `Kinetic` | `Breaker` | 1140 | 285 | 230 | 108 | 12% | 5% | 15% |
| **Noel Axis** | Axiom | `Flux` | `Warden` | 1380 | 195 | 285 | 102 | 10% | 15% | 20% |
| **Lyra Ashford** | Rite | `Arcane` | `Warden` | 1340 | 205 | 270 | 104 | 10% | 10% | 20% |
| **Dante Marlowe** | Rite | `Flux` | `Tactician` | 1180 | 215 | 215 | 114 | 10% | 15% | 25% |
| **Isolde Cinder** | Rite | `Arcane` | `Striker` | 1010 | 320 | 180 | 109 | 15% | 10% | 10% |
| **Malakor Veyne** | Rite | `Kinetic` | `Disruptor` | 1100 | 245 | 215 | 119 | 10% | 25% | 10% |
| **Vespera Nyx** | Rite | `Flux` | `Breaker` | 1080 | 275 | 195 | 113 | 10% | 20% | 15% |

Semua hero memiliki dasar `Crit DMG = 150%`. Detail kit skill dan passive masing-masing berada di [docs/characters/axiom.md](../characters/axiom.md) dan [docs/characters/rite.md](../characters/rite.md).

---

## 4. Kriteria Uji Keseimbangan (Soak Test) `[ADA: src/engine/__tests__/milestoneM1.test.ts]`

- Simulasi AI vs AI `50` seed wajib tuntas di bawah `80` giliran tanpa deadlock atau NaN.
- Seluruh mekanik inti (`Paksa`, `Beban`, `Hantaman Balik`, `Cangkang Celah`, `Stagger Gauge`, `Rite Sigil -25%`, AI `plannedIntent`, Stage 2 `surviveTurns`) sudah diverifikasi melalui unit test terisolasi di `src/engine/__tests__/codeGapMechanics.test.ts` dan soak test `50` seed di `src/engine/__tests__/milestoneM1.test.ts`.
