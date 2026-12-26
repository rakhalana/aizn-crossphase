# Narrative & Level Design - 8-Stage Campaign Blueprint

## 1. Campaign Scope Evaluation

The initial production target preserves the **8-Stage Campaign** structure while replacing every randomized playable-clone pool in `src/data/stages.ts` with authored narrative encounters, dedicated enemy archetypes, and 3 multi-mechanic Bosses.

- **Target Campaign Runtime:** `75-100 minutes` for a full first playthrough (`8-12 minutes` per stage including prep, dialogue, and tactical combat), plus replay value via Pre-Battle AP experimentation.
- **Progression Arc:** Players start with **6 playable characters (`3 Axiom + 3 Rite`)** (`Kaelen`, `Sera`, `Mira`, `Lyra`, `Dante`, `Isolde`) so `3A+1R`, `2A+2R`, and `1A+3R` decks, all 5 roles, and all 3 Domains are available from Stage 1. Clearing Stages 2, 3, 5, and 6 organically recruits the remaining **4 specialist characters** (`Renji`, `Malakor`, `Vespera`, `Noel`), reserving Stages 7 and 8 as full-roster mastery tests before unlocking Endgame **`Anomaly Trial / Boss Rush`**.

---

## 2. Stage-by-Stage Master Specification

### Stage 1: Axiom Yard - *Unlawful Resonance*
1. **Location & Backdrop:** `Axiom Calibration Yard` (Northern-Seam border ballistics deck; rainy cyan neon dusk).
2. **Narrative Synopsis:** Kaelen and Sera confront Lyra and Dante at the sabotaged Pylon 3 perimeter just as hijacked drones attack both pairs.
3. **Story Context:** Establishes the broken truce, introduces the 4 starter leads, and demonstrates why Axiom and Rite powers detonate together.
4. **Player Objective:** Defeat the hijacked border patrol (`1 Wave`, streamlined onboarding pace).
5. **Enemy Composition:** `2x Axiom Rail-Hound` (`Kinetic`) + `1x Choir Stigmatist` (`Arcane`). *(Stat Scale: `0.80x`)*.
6. **Enemy Behavior:** Rail-Hounds focus high-HP frontliners (`Lyra`); the Stigmatist brands an ally while exposing enemy flanks.
7. **Encounter Mechanics:** **Tutorial Callout - Cross-Phase Detonation:** On Turn 1, HUD highlights `Rite Sigil` -> Axiom Skill (`Phase Fracture`) and `Vector Lock` -> Rite Skill (`Resonant Collapse`).
8. **Difficulty Target:** Introductory (`4-5` player turns; forgiving incoming burst).
9. **AP Budget:** `4 AP` (Pre-Battle allocation introduced cleanly).
10. **Cutscenes:** `CS-01` Pre-battle standoff (`6` lines), Mid-battle Crossphase callout (`1` line), Post-battle arrival of **Isolde Cinder** (`4` lines).
11. **Completion Condition:** Eliminate all 3 hostiles with at least 1 squad member standing.
12. **Rewards:** `40 Shards` (`First Clear` tactical cache; `Isolde Cinder` is already available in the 6-character starter roster) / `15 Shards` (`Replay`).

---

### Stage 2: Mag-Rail Conduit 09 - *Tempo Interference*
1. **Location & Backdrop:** `Mag-Rail Conduit 09` (High-altitude freight viaduct sparking with arc-faults).
2. **Narrative Synopsis:** Joined by Isolde, the squad races up the freight viaduct where Dr. Renji Takeda is pinned down by Choir speed-interceptors draining Pylon 3's power cables.
3. **Story Context:** Connects Sera's survival backstory to Dr. Renji and reveals the saboteurs are siphoning energy rather than merely cutting wires.
4. **Player Objective:** Clear the viaduct interceptors (`1 Wave`, `4` enemies) and trigger Mid-Battle Tactical Surge.
5. **Enemy Composition:** `2x Axiom Rail-Hound` (`Kinetic`), `1x Vector Enforcer` (`Phase`), `1x Choir Stigmatist` (`Arcane`). *(Stat Scale: `0.88x`)*.
6. **Enemy Behavior:** `Vector Enforcer` uses `Velocity Clamp` (`Slow` + `15% Pushback`) against the fastest player unit, testing AV timeline awareness.
7. **Encounter Mechanics:** **Conduit Charge:** Reaching `75%` Surge Meter (guaranteed mid-fight) triggers the player's first **Mid-Battle Tactical Surge** card choice.
8. **Difficulty Target:** Low-Moderate (`6-7` turns; teaches Action Value Ghost Shift and AoE cleave via Isolde).
9. **AP Budget:** `4 AP`.
10. **Cutscenes:** Pre-battle radio distress call from Renji (`4` lines); Post-battle diagnostic discovery by Renji & Dante (`5` lines).
11. **Completion Condition:** Defeat all 4 viaduct hostiles.
12. **Rewards:** Unlocks **Dr. Renji Takeda** (`First Clear`) + `35 Shards` (`20 Shards` on Replay).

---

### Stage 3: Salt-Rune Vault - *Silenced Threshold* (First Boss Encounter)
1. **Location & Backdrop:** `Beneath the Salt-Rune Vault` (Subterranean basalt reliquary hall lit by amber braziers).
2. **Narrative Synopsis:** Tracing the stolen power cable beneath St. Jude's Basilica, the squad runs into High Adjudicator **Malakor Veyne**, who attempts to arrest them for unlawful Crossphase resonance.
3. **Story Context:** Exposes corruption inside the Rite Synod and introduces the game's core **Channeling Interrupt** boss puzzle.
4. **Player Objective:** Survive the outer Tribunal guard (`Wave 1`) and defeat **Boss: Adjudicator Malakor & Tribunal Reliquaries** (`Wave 2`).
5. **Enemy Composition:**
   - *Wave 1:* `2x Salt-Ward Acolyte` (`Arcane` shielders) + `1x Choir Stigmatist` (`Phase`).
   - *Wave 2 (Boss):* `1x Boss: Adjudicator Malakor` (`Kinetic`, `2,600 HP`) + `2x Salt-Ward Acolyte`.
6. **Enemy Behavior:** Acolytes shield Malakor; every 3rd turn Malakor enters **`Channeling: Grand Edict of Silence`** (telegraphed on the AV bar: if allowed to resolve on his next turn, inflicts AoE `Seal` + heavy Kinetic damage).
7. **Encounter Mechanics:** **Tutorial - Channeling Interrupt:** Players learn to break Malakor's `Channeling` state before his next turn arrives using **Sera's `Stun` Ultimate Interrupt** or focused shield-break burst.
8. **Difficulty Target:** Moderate Gatekeeper (`9-11` turns across 2 waves; teaches saving Ultimate Energy for interrupts and using Renji/Dante to cleanse `Seal`).
9. **AP Budget:** `4 AP`.
10. **Cutscenes:** `CS-03` Pre-battle confrontation (`5` lines), Boss Wave 2 telegraph bark (`2` lines), Post-battle discovery of Moros's forged chest (`5` lines).
11. **Completion Condition:** Defeat Adjudicator Malakor in Wave 2.
12. **Rewards:** Unlocks **Malakor Veyne** (`First Clear`) + `40 Shards` (`25 Shards` on Replay).

---

### Stage 4: Iron Spire Bastion - *Barrier Siege*
1. **Location & Backdrop:** `Iron Spire Pylon Bastion` (Hexagonal steel stabilizer fortress).
2. **Narrative Synopsis:** Armed with Malakor's warrant, the squad storms Pylon 3's control tower, where Choir heavy constructs have locked down the core behind layered spatial barriers, until freelancer **Mira Solis** punches through the flank wall.
3. **Story Context:** Introduces Division II's compromised hardware and sets up Mira's unresolved grudge toward Captain Noel Axis.
4. **Player Objective:** Breach 2 waves of fortified Choir barrier constructs.
5. **Enemy Composition:**
   - *Wave 1:* `2x Pylon Aegis-Construct` (`Phase` heavy shielders) + `1x Axiom Rail-Hound`.
   - *Wave 2:* `2x Pylon Aegis-Construct` + `2x Vector Enforcer` (`Stat Scale: 0.96x`).
6. **Enemy Behavior:** `Pylon Aegis-Constructs` cast `Lattice Wall` (`30% Max HP Shield` + `Taunt`) and take reduced non-shred damage while shielded.
7. **Encounter Mechanics:** **Fortified Lattice:** Rewards bringing `Shield Shred` upgrades (Kaelen `Sabot Core` / Isolde `Searing Spread`), Malakor buff-strip, or selecting the `Focused Breaker` Mid-Battle Surge.
8. **Difficulty Target:** Moderate (`10-12` turns; punishes blind Striker spam without barrier counterplay).
9. **AP Budget:** `4 AP`.
10. **Cutscenes:** Pre-battle breach by Mira (`5` lines); Post-battle Pylon telemetry showing all six Pylons rerouting toward Sector Aizn-0 (`4` lines).
11. **Completion Condition:** Clear both fortified waves.
12. **Rewards:** `55 Shards` (`First Clear` tactical cache; `Mira Solis` is already available in the 6-character starter roster) / `30 Shards` (`Replay`).

---

### Stage 5: Cursed Gallery of St. Ash - *Threads Under Armor*
1. **Location & Backdrop:** `The Cursed Gallery` (Calcified gothic museum-cathedral dusted in drifting red ash).
2. **Narrative Synopsis:** Mira leads the squad through the quarantined Seam shortcut, where exiled apothecary **Vespera Nyx** is fighting off Cantor-General Moros's autonomous plague-effigies.
3. **Story Context:** Reveals Cantor-General Moros as the Rite half of the Orthogonal Choir leadership and resolves the unspoken history between Malakor and Vespera.
4. **Player Objective:** Destroy the Choir's effigy relay network across 2 waves.
5. **Enemy Composition:**
   - *Wave 1:* `2x Cinder Effigy-Husk` (`Phase` DoT/Reflect) + `1x Salt-Ward Acolyte`.
   - *Wave 2 (Elite):* `1x Elite: Grand Effigy Weaver` (`Arcane`, `2,950 HP`) + `2x Cinder Effigy-Husk` (`Stat Scale: 1.00x`).
6. **Enemy Behavior:** `Cinder Effigy-Husks` apply `Hex Burn` True DoT and hold `Reflect` plates against raw kinetic strikes, requiring Cleanse discipline (`Dante`/`Renji`) and buff-strip or DoT counterplay.
7. **Encounter Mechanics:** **Ash Resonance:** AP budget upgrades from `4 AP` to **`6 AP`**, letting players equip their first `2 AP` **Ultimate Overdrive** nodes alongside stat/skill calibrations.
8. **Difficulty Target:** Moderate-High (`11-13` turns; tests sustain, Cleanse timing, and `Effect RES` tuning).
9. **AP Budget:** `6 AP`.
10. **Cutscenes:** Pre-battle tense reunion of Mira, Vespera, and Malakor (`6` lines); Post-battle revelation of Cassian Vale & Moros's convergence pact (`5` lines).
11. **Completion Condition:** Destroy the Grand Effigy Weaver and all husks.
12. **Rewards:** Unlocks **Vespera Nyx** (`First Clear`) + `50 Shards` (`35 Shards` on Replay).

---

### Stage 6: Vector Convergence Plaza - *Line in the Stone* (Second Boss Encounter)
1. **Location & Backdrop:** `Vector Convergence Plaza` (Civic transit concourse before the glowing Aizn-0 blast gate).
2. **Narrative Synopsis:** Choir shock legions assault the civilian evacuation trains at Vector Plaza. Garrison Captain **Noel Axis** defies a corrupt Division Zero retreat order to hold the gate as Mira and the squad reinforce him.
3. **Story Context:** Emotional payoff of Mira and Noel's partnership; completes the full 10-character playable roster.
4. **Player Objective:** Hold the concourse against the Choir vanguard (`Wave 1`) and destroy **Boss: Choir Siege Colossus MK-Zero** (`Wave 2`).
5. **Enemy Composition:**
   - *Wave 1:* `2x Vector Enforcer` + `1x Pylon Aegis-Construct` + `1x Choir Stigmatist`.
   - *Wave 2 (Boss):* `1x Boss: Siege Colossus MK-Zero` (`Phase`, `3,800 HP`, heavy armor + `Channeling: Orbital Rail Sweep`) + `2x Axiom Rail-Hound`.
6. **Enemy Behavior:** The Colossus opens with a thick `Spatial Armor Shield` and charges `Orbital Rail Sweep` (massive AoE Kinetic-Phase burst). Its `Channeling` can only be interrupted once its outer Shield is shattered (`Mira` / `Vespera` Breaker check + `Sera` / `Malakor` CC interrupt!).
7. **Encounter Mechanics:** **Shield-Gated Boss Channel:** Combines `Breaker` role mastery with `Disruptor` interrupt timing in a two-step tactical puzzle.
8. **Difficulty Target:** High (`12-15` turns; full-synergy tactical check).
9. **AP Budget:** `6 AP`.
10. **Cutscenes:** `CS-06` Pre-battle Mira & Noel stand (`5` lines), Boss shield-charge warning (`2` lines), Post-battle truth about Noel's court-martial & opening of the Aizn-0 blast gate (`6` lines).
11. **Completion Condition:** Destroy Siege Colossus MK-Zero.
12. **Rewards:** Unlocks **Noel Axis** (`First Clear` - Roster 10/10 Complete!) + `55 Shards` (`40 Shards` on Replay).

---

### Stage 7: Twin Theorem Collider Bridge - *Ghosts of Year Zero*
1. **Location & Backdrop:** `Twin Theorem Collider Bridge` (Suspended runway beneath counter-rotating cyan & crimson accelerator rings).
2. **Narrative Synopsis:** Crossing into Sector Aizn-0, the full ten-member taskforce confronts Prelate Cassian Vale's personal Dual-Discipline Guard on the ruined collider bridge where Kaelen's father died.
3. **Story Context:** Reveals Kaelen's father sacrificed himself to sever the Year 0 beam, giving Renji and Dante the missing dampening constant for the finale.
4. **Player Objective:** Defeat the Orthogonal Choir's elite mixed-discipline command squad (`2 Waves` of 4 enemies capable of triggering Cross-Phase Reactions against the player!).
5. **Enemy Composition:**
   - *Wave 1:* `1x Vector Enforcer`, `1x Pylon Aegis-Construct`, `1x Choir Stigmatist`, `1x Cinder Effigy-Husk` (`Stat Scale: 1.05x`).
   - *Wave 2 (Dual Elites):* `1x Elite: Orthogonal Executioner` (`Kinetic` Axiom Striker) + `1x Elite: Orthogonal High Cantor` (`Arcane` Rite Nuker) + `1x Salt-Ward Acolyte` + `1x Vector Enforcer` (`Stat Scale: 1.10x`).
6. **Enemy Behavior:** Enemy squad actively runs **Cross-Phase Reactions**: the High Cantor paints player units with `Rite Sigil` so the Executioner can detonate `Phase Fracture` unless players cleanse the mark (`Dante`/`Renji`), `Taunt` (`Noel`), or `Seal` (`Malakor`) the finisher!
7. **Encounter Mechanics:** **Mirror-System Mastery Test:** Turns the player's own signature Crossphase mechanic into a readable, counterable enemy threat.
8. **Difficulty Target:** High (`13-16` turns; rewards full 10-unit counter-picking in Pre-Battle Prep).
9. **AP Budget:** `6 AP`.
10. **Cutscenes:** Pre-battle confrontation with Cassian Vale's projection (`6` lines); Post-battle recovery of the Vance Dampening Log (`5` lines).
11. **Completion Condition:** Defeat both Choir Dual Elites and escorts.
12. **Rewards:** `65 Shards` (`First Clear`) / `45 Shards` (`Replay`).

---

### Stage 8: Crossphase Zero Sanctum - *Apex Convergence* (Final Boss)
1. **Location & Backdrop:** `Crossphase Zero Sanctum` (Split obsidian core suspended inside the frozen Year 0 rift).
2. **Narrative Synopsis:** At the heart of the crater, Cassian Vale and Cantor-General Moros activate the **Archon of the Severed Meridian** to force city-wide convergence. The squad fights through the final guard to sever the core.
3. **Story Context:** Ultimate ideological and mechanical climax uniting Axiom precision and Rite endurance.
4. **Player Objective:** Clear the Sanctum Praetorians (`Wave 1`) and defeat **Final Boss: Archon of the Severed Meridian** (`Wave 2`, 2-Phase Boss).
5. **Enemy Composition:**
   - *Wave 1:* `1x Pylon Aegis-Construct`, `1x Cinder Effigy-Husk`, `1x Vector Enforcer`, `1x Choir Stigmatist` (`Stat Scale: 1.08x`).
   - *Wave 2 (Final Boss):* `1x Boss: Archon of the Severed Meridian` (`Arcane -> Phase Shift`, `5,200 HP`) flanked by `1x Left Relay: Axiom Node` (`Kinetic`, `1,350 HP`) and `1x Right Relay: Rite Reliquary` (`Arcane`, `1,350 HP`).
6. **Enemy Behavior & Boss Phases:**
   - **Phase 1 (`100% - 50% HP`):** Protected by the two flanking Relays (while alive, each Relay grants the Archon `-25%` damage taken and feeds it marks). Destroying a Relay deals `500` backlash True Damage to the Archon and grants `+2 Team SP`.
   - **Phase 2 (`< 50% HP` - *Zero-Meridian Shift*):** The Archon shifts Domain from `Arcane` to `Phase`, cleanses self debuffs once, and begins **`Channeling: Total Convergence`** (`220% ATK` AoE + buff strip). Triggering **any Cross-Phase Reaction (`Phase Fracture` or `Resonant Collapse`) OR landing Hard CC** while it channels shatters its core stability, cancelling the blast and inflicting `Staggered (-30% DEF)` for 2 turns!
7. **Difficulty Target:** Climax Apex (`15-18` turns; tests target prioritization, SP economy, Cross-Phase Reactions, and Ultimate Interrupt timing).
8. **AP Budget:** `6 AP`.
9. **Cutscenes:** `CS-08` Pre-battle finale confrontation (`6` lines), Phase 2 `50% HP` shift bark (`2` lines), Post-battle Ending Sequence & Taskforce Charter epilogue (`8` lines).
10. **Completion Condition:** Defeat the Archon of the Severed Meridian.
11. **Rewards:** `90 Shards` (`First Clear`) + **Zero-Meridian Clear Emblem** + unlocks Endgame **`Anomaly Trial / Boss Rush`** (`50 Shards` on Replay).

Related documents:
- Detailed enemy & boss stat blocks and skills: [enemies-and-bosses.md](../05-combat-and-enemies/enemies-and-bosses.md)
- Progression and Shard economy math: [progression-and-economy.md](../05-combat-and-enemies/progression-and-economy.md)
