# Gameplay Design - Enemy Archetypes & Mechanical Boss Specifications

To eliminate the prototype flaw where Campaign waves spawned randomized clones of playable characters (`AUD-03`), PvE stages use a dedicated roster of **6 Regular Enemy Archetypes**, **3 Mid-Boss Elites**, and **3 Multi-Mechanic Campaign Bosses**.

---

## 1. Regular Enemy Archetypes (6 Units)

3D asset efficiency rule: **3 Mech/Construct units** use crisp low-poly hard-surface meshes (`1,200-1,800` triangles, zero facial rigging cost), while **3 Humanoid Operative units** share the exact same `.vrm/.glb` humanoid animation rig as playable characters with masked/hooded faction helmets.

### 1.1 Axiom Rail-Hound (`enemy_rail_hound`)
- **Classification:** `Axiom` | `Kinetic` | `Striker` (Autonomous Quadruped/Hover Drone)
- **3D Visual Identity:** Angular slate-titanium quadruped hound (`~1,350` tris) with a dorsal cyan coil-rail spine and glowing amber optic sensor.
- **Base Stats (1.0x):** `HP 780 | ATK 255 | DEF 155 | SPD 115 | EffHit 0% | EffRes 5%`
- **Abilities:**
  - *Basic (` Arc Bite`):* `95% ATK` Kinetic DMG to 1 enemy.
  - *Skill (`Overcharged Bolt` - 1 SP):* `135% ATK` Kinetic DMG to 1 enemy and applies `1 Vector Lock` (2t). Prioritizes targets already carrying `Vector Lock`.
- **Tactical Purpose & Counterplay:** Fast glass-cannon pack pressure. Easily mitigated by `Arcane` Wardens (`Lyra`) or eliminated in one combo before stacking locks.

### 1.2 Vector Enforcer (`enemy_vector_enforcer`)
- **Classification:** `Axiom` | `Phase` | `Disruptor` (Hijacked Division Zero Trooper)
- **3D Visual Identity:** Humanoid trooper in dark slate ballistic coat and full-face cyan telemetry visor, wielding an electromagnetic shock-baton.
- **Base Stats (1.0x):** `HP 920 | ATK 220 | DEF 185 | SPD 120 | EffHit 15% | EffRes 10%`
- **Abilities:**
  - *Basic (`Baton Jab`):* `90% ATK` Phase DMG + `10% AV Pushback`.
  - *Skill (`Velocity Clamp` - 1 SP):* `115% ATK` Phase DMG, applies `Slow` (2t, `80%` base) and `1 Vector Lock`. Targets the player's highest-SPD unit.
- **Tactical Purpose & Counterplay:** Disrupts player turn order. Countered by `Kinetic` Strikers/Breakers (`Kaelen`, `Mira`) and `Haste`/Cleanse (`Dante`, `Renji`).

### 1.3 Pylon Aegis-Construct (`enemy_pylon_construct`)
- **Classification:** `Axiom` | `Phase` | `Warden` (Heavy Spatial Stabilizer Mech)
- **3D Visual Identity:** Broad floating hexagonal monolith-golem (`~1,750` tris) with two articulated shield-plate arms glowing cyan-gold.
- **Base Stats (1.0x):** `HP 1,320 | ATK 185 | DEF 265 | SPD 96 | EffHit 10% | EffRes 15%`
- **Abilities:**
  - *Basic (` Mass Slam`):* `85% ATK + 25% DEF` Phase DMG.
  - *Skill (`Lattice Wall` - 1 SP):* Gains `30% Max HP Shield` (2t) and `Taunt` (2t), plus grants `12% Max HP Shield` to adjacent allies.
- **Tactical Purpose & Counterplay:** Frontline wall protecting Choir casters. Punishes non-shred teams; crumbles rapidly to `Mira`, `Vespera`, `Malakor` buff-strip, or `Focused Breaker` Surge.

### 1.4 Choir Stigmatist (`enemy_choir_stigmatist`)
- **Classification:** `Rite` | `Arcane` | `Tactician` (Orthogonal Choir Zealot)
- **3D Visual Identity:** Hooded crimson-and-iron cultist carrying a swinging brass censer that trails glowing red salt sparks.
- **Base Stats (1.0x):** `HP 860 | ATK 230 | DEF 170 | SPD 111 | EffHit 15% | EffRes 15%`
- **Abilities:**
  - *Basic (`Censer Lash`):* `90% ATK` Arcane DMG + applies `Rite Sigil` (2t).
  - *Skill (`Zealot Fervor` - 1 SP):* Grants 1 ally `+20% ATK` (2t) and `20% AV Advance`, while applying `Rite Sigil` to 1 random player unit.
- **Tactical Purpose & Counterplay:** Force-multiplier and Cross-Phase primer for enemy waves. High-priority snipe target for `Phase` units (`Sera`, `Vespera`).

### 1.5 Salt-Ward Acolyte (`enemy_salt_acolyte`)
- **Classification:** `Rite` | `Arcane` | `Warden` (Tribunal Reliquary Guard)
- **3D Visual Identity:** Robed ivory-and-crimson acolyte holding a tall octagonal iron bell-shield.
- **Base Stats (1.0x):** `HP 1,080 | ATK 190 | DEF 230 | SPD 101 | EffHit 10% | EffRes 20%`
- **Abilities:**
  - *Basic (`Salt Bolt`):* `90% ATK` Arcane DMG.
  - *Skill (`Reliquary Ward` - 1 SP):* Grants target ally (prioritizing Bosses/Elites) an `18% Max HP Shield` (2t) and cleanses `1` debuff.
- **Tactical Purpose & Counterplay:** Sustains Bosses in Stages 3 and 7. Players must either eliminate Acolytes first or `Seal` them before stunning the Boss.

### 1.6 Cinder Effigy-Husk (`enemy_effigy_husk`)
- **Classification:** `Rite` | `Phase` | `Breaker` (Animated Salt-Porcelain Construct)
- **3D Visual Identity:** Eerie suspended porcelain-and-iron marionette construct (`~1,550` tris) pierced by glowing crimson tuning needles.
- **Base Stats (1.0x):** `HP 980 | ATK 240 | DEF 200 | SPD 109 | EffHit 20% | EffRes 15%`
- **Abilities:**
  - *Basic (`Needle Flick`):* `90% ATK` Phase DMG + `1 Hex Burn` stack (2t, `75%` base).
  - *Skill (`Thorns of Brine` - 1 SP):* `115% ATK` Phase DMG (`2x` vs Shields), applies `1 Hex Burn` stack, and grants self `Reflect (25%)` for 1 turn.
- **Tactical Purpose & Counterplay:** Anti-tank attrition threat in Stages 5-8. Punishes careless single-hit nukes while `Reflect` is active; neutralized by `Malakor` buff-strip and `Dante`/`Renji` Cleanse.

---

## 2. Mid-Campaign Elites (Stage 5 & Stage 7 Sub-Bosses)

- **Grand Effigy Weaver (`elite_effigy_weaver` - Stage 5 Wave 2):** `Arcane | Breaker`, `HP 2,950 | ATK 275 | DEF 220 | SPD 112`. Commands two Effigy-Husks and casts `Channeling: Mass Calcification` (AoE `2x Hex Burn` stacks unless interrupted by Hard CC).
- **Orthogonal Executioner (`elite_choir_executioner`) & Orthogonal High Cantor (`elite_choir_cantor`) - Stage 7 Wave 2:** Dual-elite pair (`HP 2,200` each) engineered to mirror player teamwork: the High Cantor (`116 SPD`) casts AoE `Rite Sigil`, and the Executioner (`113 SPD`) follows immediately to trigger `Phase Fracture` on marked player units unless disrupted!

---

## 3. Multi-Mechanic Campaign Bosses (3 Encounters)

Bosses obey the exact same transparent `Effect RES` (`20-25%`) and 1-turn post-recovery `CC Immunity` rules shown in Tactical Preview. Players never encounter hidden immunity flags; instead, Bosses demand specific multi-step **Break Conditions** on their signature `Channeling` attacks.

### Boss 1: Adjudicator Malakor - Tribunal Stance (`boss_malakor_tribunal`, Stage 3)
- **Identity:** `Rite` | `Kinetic` | `Disruptor Boss`
- **Stats:** `HP 2,600 | ATK 265 | DEF 225 | SPD 114 | EffHit 25% | EffRes 20%`
- **Move Cycle:**
  - *Turn 1:* `Inquisitor Sweep` (`115% ATK` blast to 3 allies + `Rite Sigil`).
  - *Turn 2:* **`Channeling: Grand Edict of Silence`** (`breakCondition: 'hard_cc'`). Gains `channeling` aura; golden binding chains lift off the floor.
  - *Turn 3 (If Unbroken):* Unleashes `Grand Edict of Silence` (`145% ATK` AoE Kinetic DMG + `Seal` 1t `85%` on all allies + strips 1 buff).
  - *If Interrupted (via Sera `Stun` Ultimate):* Channel shatters! Malakor becomes `Staggered (-20% DEF, 1t)` and loses the cast.
- **Design Lesson Taught:** Holding Ultimate Interrupts for defensive turn-cutting instead of firing them immediately on cooldown.

### Boss 2: Choir Siege Colossus MK-Zero (`boss_siege_colossus`, Stage 6)
- **Identity:** `Axiom` | `Phase` | `Warden-Siege Boss`
- **3D Visual Identity:** Towering 3.2-meter armored quadruped artillery frame (`~2,600` tris) combining Directorate white-titanium plating with stolen crimson salt capacitor canisters on its back.
- **Stats:** `HP 3,800 | ATK 290 | DEF 280 | SPD 100 | EffHit 15% | EffRes 25%`
- **Unique Mechanic (`Shield-Gated Channel`):**
  - Every 3rd turn, the Colossus activates `Aegis Overcharge`, gaining an `850 HP` Spatial Barrier and entering **`Channeling: Orbital Rail Sweep`** (`breakCondition: 'shield_break'`).
  - While the `850 HP` Barrier holds, the Colossus has `CC Immunity`.
  - **Counterplay Puzzle:** Players use `Mira` (`Kinetic` Advantage + `2x Shield Shred` / `Inverse Singularity`) or `Vespera` (`Effigy Rupture`) to shatter the `850 HP` Barrier before the Colossus's next turn, collapsing the cannon charge and exposing its unarmored core (`Staggered -25% DEF`).

### Boss 3: Archon of the Severed Meridian (`boss_archon_meridian`, Stage 8 Finale)
- **Identity:** `Crossphase Anomaly` | `Arcane (Phase 1) -> Phase (Phase 2)` | `Apex Boss`
- **3D Visual Identity:** Majestic suspended geometric seraph-reactor (`~3,200` tris): an inner obsidian humanoid torso framed by six asymmetrically orbiting wings (three icy cyan Axiom rail-fins on the left, three blazing crimson-gold Rite astrolabe arcs on the right).
- **Stats:** `HP 5,200 | ATK 315 | DEF 250 | SPD 112 | EffHit 25% | EffRes 25%`
- **Flanking Units:** `Left Relay: Axiom Node` (`Kinetic`, `1,350 HP`) & `Right Relay: Rite Reliquary` (`Arcane`, `1,350 HP`).
- **Two-Phase Encounter Structure:**
  1. **Phase 1 (`100% - 50% HP` - *Dual Relay Tether*):**
     - Each living Relay reduces damage taken by the Archon by `25%` and applies its faction mark (`Vector Lock` or `Rite Sigil`) to 1 player unit each round.
     - Destroying each Relay deals `500` backlash True Damage to the Archon and restores `+2 Team SP` to the player squad.
  2. **Phase 2 (`Below 50% HP` - *Zero-Meridian Convergence*):**
     - Triggers mid-battle cutscene bark (`2.5s`): the Archon shifts Domain from `Arcane` to `Phase`, cleanses debuffs once, and begins **`Channeling: Total Convergence`** (`breakCondition: 'cross_phase'`).
     - **Counterplay Climax:** To shatter `Total Convergence`, the player squad must detonate **any Cross-Phase Reaction (`Phase Fracture` or `Resonant Collapse`)** directly on the Archon before its next turn! Doing so fractures its core (`-30% DEF`, skips blast), rewarding the exact dual-faction harmony at the heart of the game's story.

Related documents:
- Stage wave placements: [campaign-stage-design.md](../04-narrative-and-campaign/campaign-stage-design.md)
- Combat formulas and `channeling` rules: [combat-audit-and-balance.md](./combat-audit-and-balance.md)
