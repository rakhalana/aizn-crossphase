# Gameplay Design - Progression Loop, Unlocks & Tactical Economy

Progression in **Aizn Zero: Crossphase** respects player intelligence and time. Every reward unlocks new tactical compositions rather than forcing repetitive stat grinding to clear artificial number walls.

---

## 1. Core Campaign Progression Loop

```mermaid
flowchart LR
  Stage["Select Stage or Anomaly Floor"] --> Recon["Inspect Enemy Recon (Domains, Threats, Break Rules)"]
  Recon --> Prep["Build 3-1 / 2-2 / 1-3 Deck, Reorder Slots, Presets & AP"]
  Prep --> Battle["3D Tactical Battle (Overload/Strain + Mid-Battle Surge)"]
  Battle --> Reward["First-Clear Specialist Recruit + Crossphase Shards"]
  Reward --> Codex["Study New Ally in Codex or Unlock Ahead via Shards"]
  Codex --> Stage
```

---

## 2. Character Unlock Pacing & Shard Economy Math

### 2.1 6-Character Starter Roster & Zero-Grind Campaign Unlock Curve (`DEC-014`)
Players begin **vs AI Campaign** with **6 characters unlocked (`3 Axiom + 3 Rite`)**:
- **Axiom Starters:** `Kaelen Vance` (Kinetic Striker), `Sera Kuroda` (Phase Disruptor), `Mira Solis` (Kinetic Breaker)
- **Rite Starters:** `Lyra Ashford` (Arcane Warden), `Dante Vesper` (Phase Tactician), `Isolde Cinder` (Arcane Striker)

This starter pool covers **all 5 roles**, **all 3 Domains (`2 Kinetic`, `2 Phase`, `2 Arcane`)**, and immediately lets players experiment with `3A+1R`, `2A+2R`, and `1A+3R` decks from Stage 1. Clearing Stages 2, 3, 5, and 6 once recruits the remaining **4 specialist characters** in exact narrative order, with **zero mandatory replays** to complete the 10-character roster before Stage 7-8 and Endgame `Anomaly Trial`:

| Stage | First-Clear Milestone Reward | First-Clear Shards | Replay Shards | Cumulative Shards (1st Pass) | Early Codex Unlock Cost |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Stage 1** | Tactical Shard Cache *(6 Starters already active)* | `40` | `15` | `40` | - |
| **Stage 2** | **Dr. Renji Takeda** (`Axiom Tactician`) | `35` | `20` | `75` | `50 Shards` |
| **Stage 3** | **Malakor Veyne** (`Rite Disruptor`) | `40` | `25` | `115` | `60 Shards` |
| **Stage 4** | Tactical Shard Cache *(Barrier Siege clear)* | `55` | `30` | `170` | - |
| **Stage 5** | **Vespera Nyx** (`Rite Breaker`) | `50` | `35` | `220` | `80 Shards` |
| **Stage 6** | **Noel Axis** (`Axiom Warden` - Roster `10/10`) | `55` | `40` | `275` | `90 Shards` |
| **Stage 7** | *(Full-Roster Mastery Test)* | `65` | `45` | `340` | - |
| **Stage 8** | *Zero-Meridian Emblem* + unlocks **`Anomaly Trial`** | `90` | `50` | `430` | - |

### 2.2 Purpose of Crossphase Shards (Early Specialist Access & Mastery, Never Paywalls)
1. **Skip-Ahead Specialist Unlocking:** After clearing Stage 1 (`40` Shards) and 1 quick replay (or clearing Stage 2 for `75` Shards), a player can immediately spend `60-90 Shards` in the Codex to recruit **Malakor**, **Vespera**, or **Noel** early to counter upcoming boss mechanics!
2. **Duplicate Stage Milestone Compensation:** If a player already unlocked a specialist early with Shards and later clears their recruitment stage for the first time, `recordStageVictory` awards a **`+50% Bonus Shard Refund`** (`+25` to `+45` bonus Shards) so early unlocking never feels wasted.
3. **Mastery Dossier Entries & Weapon Shader Tints (Surplus Sink):** Surplus Shards earned through Stages 6-8 and Anomaly Trial clears unlock each character's **Classified Archive Entry** and **Apex Weapon Rim-Tint** (`35 Shards` per character) inside the Codex.

---

## 3. Pre-Battle Deckbuilding Hub, Recon & Dual-Layer Upgrades (`DEC-016`)

### 3.1 Pre-Battle Recon, Slot Reorder & Squad Presets
- **Full Enemy Recon Panel:** Before deploying, `PreBattlePrepScreen` lists each enemy wave with **Domain badges**, **threat tags** (`Heavy Shield`, `Taunt`, `Hex Burn`, `Reflect`, `Slow/Pushback`, `Channeling`), and exact **Channel Break conditions** (`Hard CC`, `Shield Break`, or `Cross-Phase`). Encounters are tuned around **soft-to-medium counters**: tailored decks clear faster and safer, while creative alternate ratios (`3-1`, `2-2`, `1-3`) remain viable through `Overload` and turn-order mastery.
- **Single-Line Slot Formation (`Slots 1-4`) + Reorder:** Units line up side-by-side (`slotIndex 0..3`), governing `Blast` adjacency and `Adjacent Shield` coverage. Players can tap-to-swap any two squad slots directly in Pre-Battle Prep (for example, placing `Lyra` or `Noel` on an outer edge so incoming enemy `Blast` attacks do not splash onto fragile Strikers).
- **Mandatory Faction Mix Feedback:** Live validation shows the active Ratio Resonance (`3A+1R Axiom-Dominant`, `2A+2R Dual Chain`, or `1A+3R Rite-Dominant`) and blocks deploying a pure `4-0` / `0-4` squad with a clear explanation.
- **3 Saved Squad Presets:** Persisted in `saveStore` so players can save and one-tap switch between three favorite counter decks (for example, `3A+1R Tempo Burst`, `2A+2R Balanced Sustain`, and `1A+3R Anti-Shield Hex`).

### 3.2 Layer 1: Pre-Battle Allocation Points (`AP` / Field Modules)
- **Budget Curve:** `4 AP` on Stages 1-4; `6 AP` on Stages 5-8 and `Anomaly Trial` floors.
- **Cost Structure:**
  - `Skill Calibration` (Branch A Offense/Counter vs. Branch B Tempo/Utility): `1 AP`
  - `Stat Tuning` (`+14 SPD` / `+20% ATK` / `+30% Effect RES`): `1 AP`
  - `Ultimate Overdrive`: `2 AP`
- **Why Temporary Allocation Works:** Because all AP refunds freely between stages and Anomaly floors, players treat Pre-Battle Prep as a tactical puzzle tailored to the upcoming enemy wave.

### 3.3 Layer 2: Mid-Battle Tactical Surge Cards (Expanded with Overload Synergy)
- **Pacing:** Disabled on Stage 1 (onboarding); single-wave meter (`75` threshold) on Stage 2; wave intermission on Stages 3-8 and multi-wave Anomaly Trial floors.
- **Surge Card Pool (`8` Cards Total):** Keeps the 6 baseline Surge Cards (`Crossphase Resonance`, `Emergency Conduit`, `Overclock Matrix`, `Aegis Protocol`, `Focused Breaker`, `Execution Theorem`) and adds **2 Overload/Strain synergy cards**:
  - **`Thermal Venting` (*Overload / Recovery*):** Using `Guard` also restores `12%` Max HP and grants `+15` bonus Energy whenever it clears active `Strain`.
  - **`Threshold Amplifier` (*Overload / Offense*):** Overloaded Skills reduce their self-HP cost by half (`5%` Max HP) and gain `+15%` additional Crit Rate.

---

## 4. Standardized Local 4v4 Draft Integrity (`DEC-013`, `DEC-015`)

In **Local 4v4 Draft**, all 10 playable characters remain unlocked immediately at baseline stats (`statScale = 1.0`, `0 AP` temporary nodes, no Surge cards).
- **Mandatory Faction Mix + Draft Guard:** Both players must draft at least `1 Axiom` and `1 Rite` (`3A+1R`, `2A+2R`, or `1A+3R`). The draft engine prevents any team from picking a 4th unit of one faction and prevents taking the last remaining unit of a faction if the opposing team currently has `0` of that faction (mathematically guaranteed deadlock-free across 5 Axiom + 5 Rite with 2 Bans).
- **Streamlined Competitive Rules:** Ratio-Based Cross-Phase Resonances (`3-1`, `2-2`, `1-3`) are active, while **`Overload / Strain` is disabled** in Local 4v4 Draft to keep local pass-and-play matches fast and tightly focused on Ban/Pick, SP discipline, and Interrupt Window mind-games.

---

## 5. Endgame Mode: Anomaly Trial / Boss Rush (`DEC-017`)

Unlocked immediately upon clearing **Stage 8 (`Crossphase Zero Sanctum`)**, **Anomaly Trial** gives players a dedicated Endgame sandbox designed specifically to reward creative deck switching across `3A+1R`, `2A+2R`, and `1A+3R` compositions.

- **Structure:** Escalating multi-floor encounters (curated Elite/Boss gauntlets and mixed-faction challenge waves) with `6 AP` pre-battle budget, `Overload / Strain` enabled, and unique **Per-Floor Anomaly Modifiers** (e.g., *Fortified Lattice* boosted enemy shields, *Accelerated Meridian* faster enemy tempo, *Volatile Seam* amplified Cross-Phase reactions, or *Calcified Air* harsher DoT pressure).
- **Free Between-Floor Reconfiguration:** Before every floor, players view the full **Enemy Recon + Floor Modifier** and may freely swap characters, change faction ratios (`3-1` / `2-2` / `1-3`), load Squad Presets, reorder slots, and reallocate all `6 AP`.
- **Full Floor Reset:** Unit HP, Energy, Team SP, and `Strain` reset cleanly at the start of every floor so each floor plays as a fair, self-contained counter-deck puzzle rather than an attrition grind.
- **Rewards:** First-clear milestone Shards, mastery badges, and floor clear records persisted in `saveStore`.

Related documents:
- Combat balance numbers: [combat-audit-and-balance.md](./combat-audit-and-balance.md)
- Technical save-store v2 schema: [architecture-and-roadmap.md](../07-technical-and-production/architecture-and-roadmap.md)
