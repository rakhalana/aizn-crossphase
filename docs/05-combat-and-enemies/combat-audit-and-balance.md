# Gameplay Design - Combat System Audit, Formulas & Balance Specification

This document audits the deterministic combat mechanics implemented in `src/engine/`, documents verified mathematical benchmarks, and specifies targeted balance and bug revisions for the overhaul.

---

## 1. Core Combat Mechanics & Verified Formulas

All formulas below reflect the actual deterministic implementation in `src/engine/timeline.ts`, `src/engine/resolver.ts`, and `src/engine/battleEngine.ts`.

### 1.1 Action Value (AV) Timeline
- **Base AV:** `baseAV = 10000 / effectiveSPD`, where `effectiveSPD = max(20, round(baseSPD * (1 + 0.20 * haste - 0.20 * slow)))`.
- **Turn Advancement:** The living unit with minimum `currentAV` acts next; its `currentAV` is subtracted from all living units. After acting on a normal turn, its `currentAV` resets to `baseAV` (minus any `skillSelfAvAdvancePct` upgrade).
- **Tie-Breaker Order:** `Higher effectiveSPD` -> `Current initiativeSide` (flips whenever a cross-team tie occurs) -> `Lower slotIndex (0..3)`.
- **Verified Turn-1 Speed Tiers (Playable Roster):**
  1. `Sera` (`124 SPD` -> `80.6 AV`; with `Slipstream Entry` passive `12% Advance` -> `71.0 AV`)
  2. `Malakor` (`119 SPD` -> `84.0 AV`)
  3. `Renji` (`116 SPD` -> `86.2 AV`)
  4. `Dante` (`114 SPD` -> `87.7 AV`)
  5. `Vespera` (`113 SPD` -> `88.5 AV`)
  6. `Kaelen` (`112 SPD` -> `89.3 AV`)
  7. `Isolde` (`109 SPD` -> `91.7 AV`)
  8. `Mira` (`108 SPD` -> `92.6 AV`)
  9. `Lyra` (`104 SPD` -> `96.2 AV`)
  10. `Noel` (`102 SPD` -> `98.0 AV`)

### 1.2 Damage, Mitigation & Shield Math
```text
effectiveATK  = round(baseATK * (1 + sum(atkUpValues)))
rawDamage     = (effectiveATK * atkMult + baseDEF * defMult) * (1 + bonusDmgPct)
effectiveDEF  = max(0, targetDEF * (1 - defIgnore - 0.05 * vectorLockStacks))
defMitigation = 1000 / (1000 + effectiveDEF)
nonCritDamage = max(1, round(rawDamage * defMitigation * domainMult * guardMult * aoeMult))
critDamage    = max(1, round(nonCritDamage * critDmgMult))
```
- **Multipliers:** `domainMult` (`1.20` Advantage / `1.00` Neutral / `0.80` Disadvantage); `guardMult` (`0.65` when Guarding); `aoeMult` (`0.70` against `aoe_mitigation`); default `critDmgMult = 1.50`.
- **Shield Shred:** Standard hits remove `1.0x` shield per point of damage; `shieldShred` removes `2.0x` shield per point of damage, with unspent attack damage overflowing cleanly onto target HP (`resolver.ts:767-785`).
- **Hex Burn True DoT:** Ticks at start of victim's turn for `round(sourceATK * 0.45 * stacks)` True Damage (bypasses `DEF`, `Shield`, and `Reflect`).

### 1.3 Resource, Overload/Strain & Ultimate Interrupt Economy
- **Team SP:** Starts at `3` (`4` for pure-Rite AI waves with `Crimson Litany`), capped at `5` (`6` with `Emergency Conduit` Surge). `Basic = +1 SP`, `Guard = +1 SP`, `Skill = -1 SP`, `Ultimate = 0 SP`.
- **Personal Energy (`0..100`):** `Basic = +20`, `Skill = +30`, `Guard = +15`, `Taking Direct Hit = +10`, `Hitting Domain Advantage = +10` (once per action), `Scoring KO = +15`.
- **Cycles to First Ultimate (Verified Estimate):**
  - *Passive Cycle (2 Skills + 1 Basic, 0 hits taken, Neutral Domain):* `30 + 30 + 20 = 80 Energy` (needs 4th turn or 2 incoming hits).
  - *Active Advantage Cycle (2 Skills into Domain Advantage + 2 incoming hits):* `(30+10) + (30+10) + 20 = 100 Energy` -> **Ready after Turn 2!** This directly rewards smart Domain targeting.
- **Overload & 2-Tier Strain (`DEC-015` - Campaign & Anomaly Trial Only; Disabled in Local 4v4 Draft):**
  - **Activation:** On any active player turn when not `Sealed`, the player may toggle **Overload** on their `Skill`:
    - *Emergency Cast (`Team SP == 0`):* Casts the `Skill` at `0 SP` cost.
    - *Empowered Cast (`Team SP >= 1`):* Pays the normal `1 SP` and boosts Skill output (`+25%` damage, healing, and shield scaling - proposed initial tuning).
  - **Self-Cost & 2-Tier Strain Escalation:** Every `Overload` consumes `10%` of caster Max HP (non-lethal floor `1 HP`) and increases personal `Strain` by `+1` (`0 -> 1 -> 2`):
    - **Strain Tier 1 (Warning Debuff):**
      - *Axiom (`Neural Burn`):* `-15%` effective `SPD`.
      - *Rite (`Salt Calcification`):* `-15%` effective `DEF`.
    - **Strain Tier 2 (Backlash):** Pushing a second `Overload` while already at Tier 1 resolves the overloaded Skill, then immediately inflicts **Backlash** (`Stun` for `1` turn after the action completes, bypassing `CC Immunity`) and resets `Strain` once the stun expires.
  - **Recovery & Cleanse Immunity:**
    - `Strain` (`Neural Burn` / `Salt Calcification`) is physiological and **cannot be removed by standard `Cleanse`** (`Dante`, `Renji`, or `Aegis Protocol`).
    - Executing **`Guard`** immediately cools `Strain` to `0` (in addition to `+1 SP`, `+15 Energy`, and `-35%` incoming damage).
    - Finishing `1` full turn without using `Overload` naturally decays `Strain` by `-1` tier.

### 1.4 Mandatory Mixed-Faction Deck Rules & Ratio-Based Cross-Phase Resonances (`DEC-013`)
- **4-Unit Player Squad Rule:** Every player squad across Campaign, Anomaly Trial, and Local 4v4 Draft must contain **at least `1 Axiom` and `1 Rite`** (`3A+1R`, `2A+2R`, or `1A+3R`). Pure `4-0` / `0-4` player squads are blocked at selection and guarded in Local 4v4 Draft (no player may take the final remaining unit of a faction if the opponent holds `0` of that faction).
- **Ratio-Based Cross-Phase Resonance Specifications (Proposed Initial Values for Soak Validation):**
  1. **`3 Axiom + 1 Rite` (*Axiom-Dominant Cross-Phase* - `cross_phase_axiom`):**
     - *Minority Catalyst Support:* Whenever the lone Rite unit applies `Rite Sigil`, it also spreads `Rite Sigil` (`2t`) to `1` adjacent living enemy (or preserves `1` extra charge on a single boss), preventing the 3 Axiom units from starving for marks.
     - *Majority Style Bonus:* `Phase Fracture` deals `+20%` bonus True DMG (raising cap proportionally) and adds `+5%` extra AV Pushback (`20%` total).
  2. **`2 Axiom + 2 Rite` (*Dual-Chain Cross-Phase* - `cross_phase_balanced`):**
     - *Balanced Alternating Chain:* Tracks the team's last triggered reaction (`phase_fracture` vs. `resonant_collapse`). Triggering the **opposite** reaction next grants a **Seam Chain Bonus**: `+1 Team SP` and `+10 Energy` to the triggering caster (max once per alternating pair).
  3. **`1 Axiom + 3 Rite` (*Rite-Dominant Cross-Phase* - `cross_phase_rite`):**
     - *Minority Anchor Support:* Whenever the lone Axiom unit applies `Vector Lock`, it applies `+1` extra `Vector Lock` stack (still capped at `3`), enabling all 3 Rite allies to trigger consecutive `Resonant Collapse` bursts.
     - *Majority Style Bonus:* `Resonant Collapse` gains `+10%` additional hit DMG (`+35%` total) and grants `+5` extra Energy (`+15` total) to the Rite caster.
- **Enemy Wave Resonance:** Pure AI enemy waves with `>= 3` living units of a single faction retain `Axiom Overclock` or `Crimson Litany` as faction-specific enemy wave traits.

---

## 2. Objective System Audit & Approved Revisions

### Revision BAL-01: Fix `previewAction` Timeline Ghost Rank Skew (`AUD-01`)
- **Current Flaw:** In `resolver.ts`, previewing a normal turn action without `skillSelfAvAdvancePct` leaves the acting unit at `currentAV = 0` during `afterOrder` sorting, shifting predicted ranks by 1.
- **Approved Fix:** For `basic`, `skill`, and `guard` previews, reset `simActor.currentAV = getBaseAV(simActor)` before applying any self-advance and sorting `afterOrder`. Keep `simActor.currentAV` unchanged for `ultimate` previews because Ultimate Interrupts do not consume the caster's turn position.

### Revision BAL-02: Allow Ultimate Interrupts to Bypass `Taunt` (`AUD-02`)
- **Current Flaw:** `getValidTargetIds` locks single-target Ultimates onto `Taunt` enemies, preventing sniper Strikers/Disruptors (`Kaelen`, `Malakor`, `Sera`) from interrupting a backline Boss behind a `Pylon Aegis-Construct`.
- **Approved Fix:** Enforce `Taunt` strictly on `basic` and `skill` actions. Allow `ultimate` actions to target any valid enemy freely, elevating Ultimate positioning as a tactical trump card against frontline tanks.

### Revision BAL-03: Activate Telegraphed `Channeling` & Break States (`DEC-006`)
- **Current Flaw:** `StatusKind` `'channeling'` exists in `types.ts` and `resolver.ts` without any skills using it.
- **Approved Specification:**
  1. When an Elite or Boss executes a `startChannel` skill, it gains `channeling` (`duration: 1`, storing `channeledSkillId` and optional `breakCondition: 'hard_cc' | 'shield_break' | 'cross_phase'`).
  2. While `channeling`, the HUD displays a high-contrast **`CHANNELING: [Skill Name]`** warning badge on the unit and on its upcoming Action Bar tile.
  3. If the break condition is met before the unit's next turn starts, `channeling` is removed, a `CHANNEL_BROKEN` event fires, and the unit receives `Staggered` (`-20% DEF` for 1 turn) instead of unleashing the attack.
  4. If unbroken when the unit's next turn starts, the channeled devastating skill executes automatically at `0 SP`.

### Revision BAL-04 (Rev. 2): Ratio-Based Cross-Phase Parity (`DEC-013`)
- **Superseded Legacy Behavior:** Earlier v0.1/v0.2 specs allowed pure `4-0` player squads (`Axiom Overclock` / `Crimson Litany`), which conflicted with the Cross-Phase deckbuilding identity and created a widening power gap against mixed squads.
- **Approved Revision (`DEC-013`):**
  - **Player Squads (`teamA`, and both sides in `local_draft`):** Enforce `>= 1 Axiom` and `>= 1 Rite` (`3A+1R`, `2A+2R`, `1A+3R`) mapped to `cross_phase_axiom`, `cross_phase_balanced`, and `cross_phase_rite` as defined in Section `1.4`.
  - **Pure Enemy Waves (`teamB` in `vs_ai` / `anomaly_trial`):** Retain `Axiom Overclock` (`+10 SPD`, `+15 starting Energy`, `+10% DEF Ignore` at `3` `Vector Lock` stacks) and `Crimson Litany` (`+15% Effect Hit`, `+1 starting Team SP`, `+12%` Damage/Shield while an enemy holds `Rite Sigil`) when `100%` of the enemy wave shares a single faction and count `>= 3`.

### Revision BAL-05: Smarter AI Interrupt & Emergency Sustain (`ai.ts`)
- **Approved Fix:** Add `+320` AI target priority score when an action can interrupt an opposing `channeling` unit (future-proofing PvP/AI tests) and waive the `-95` last-SP conservation penalty when a Tactician or Warden heals/shields an ally below `45% HP`.

---

## 3. Ten-Character Balance & Role Evaluation

Benchmark assumptions (**Theoretical Deterministic Calculation** via `computeDamageEstimate` at baseline Lv.1 stats against a neutral `200 DEF` (`defMitigation = 0.8333`), `1,200 HP` enemy):

| Character | Role / Domain | SP Economy Profile | Neutral Skill Output (Non-Crit / Crit) | Neutral Ult Output (Non-Crit / Crit) | Practical Team Value & Counterplay |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Kaelen** | Striker / Kinetic | `-0.6 SP/t` (Consumer) | `400` / `600` (+1 Lock) | `620` / `930` (+2 Locks, KO refund) | Premier single-target delete button (`+24%` passive ceiling at 3 Locks). Checked by `Arcane` shields (`Lyra`) and `Taunt`. |
| **Isolde** | Striker / Arcane | `-0.7 SP/t` (Heavy Consumer) | `347` pri + `227`x2 adj (`801` total) | `493`x4 AoE (`616`x4 if marked!) | Unmatched multi-target cleave; requires mark setup and SP generators (`Dante`/`Noel`). Checked by `Sera` Phase Stun. |
| **Mira** | Breaker / Kinetic | `-0.5 SP/t` (Balanced) | `428` (`35% DEF Pen`, `856` vs Shield!) | `512`x3 blast (Shatters ALL Shields) | Hard-counters `Noel`, `Lyra`, and Stage 4/6 shield constructs. Checked by `Vespera` True DoT and `Seal`. |
| **Vespera** | Breaker / Phase | `-0.5 SP/t` (Balanced) | `275` hit + `248/t` True DoT (`2` stacks) | `344` hit + `495` instant True Detonate | Melts high-DEF bosses and bypasses `Reflect`/Shields (`~1,335` 2-turn total). Hard-countered by `Dante`/`Renji` Cleanse. |
| **Sera** | Disruptor / Phase | `-0.4 SP/t` (Flexible) | `235` + `Slow` + `20% Pushback` | `274` + `Stun` (1t) + `25%` adj Push | Fastest tempo opener (`124 SPD` + `12%` opening advance); premier boss channel breaker. Checked by `CC Immunity` & Kinetic burst. |
| **Malakor** | Disruptor / Kinetic | `-0.4 SP/t` (Flexible) | `255` + `Seal` (1t, `85%`) | `337` + Strip 2 + `Seal` (2t) + `20%` Push | Shuts down enemy Ultimates, buffers, and channelers (`+20%` passive vs high-Energy targets). Checked by high `Effect RES`. |
| **Noel** | Warden / Phase | `+0.3 SP/t` (Generator) | `331` self Shield + `166` ally Shield + `Taunt` | `276`x4 Team Shield + `30%` AoE Mit | Absorbs lethal Striker shots while generating `Vector Lock` on Basics. Vulnerable to `Mira` shred and `Malakor` strip. |
| **Lyra** | Warden / Arcane | `+0.2 SP/t` (Generator) | `188`x4 Team Shield (`752` total) + Counter-Sigil | `214`x4 Heal + `241`x4 Shield + `+15% RES` | Automatic `Rite Sigil` applicator against aggressive waves + sustained chip healing. Vulnerable to `Phase` Breakers. |
| **Renji** | Tactician / Arcane | `+0.3 SP/t` (Generator) | Cleanse 1 + `35% Ally AV` + `+20% ATK` (+`93` heal) | `255`x4 Team Heal + Team Cleanse + `+1 SP` | Turn-manipulation king: slingshots `Kaelen` or `Mira` for double-turns and resets SP starvation. Squishy vs `Phase` focus. |
| **Dante** | Tactician / Phase | `+0.5 SP/t` (Primary Battery) | `330` single Heal + Cleanse ALL + `Haste` | `105%` AoE + Team `Rite Sigil` + `+15` Team Energy | Best SP-positive sustain (`+94` passive heal on every Basic) and mass reaction primer. Vulnerable to `Kinetic` Strikers. |

### SP Economy Health Check
A standard 4-unit squad pairing **2 Consumers** (e.g., `Kaelen` + `Isolde`/`Mira`, `-1.2 SP/round`) with **1 Flexible Disruptor** (`Sera`/`Malakor`, alternating Skill/Basic `0 SP/round`) and **1 Generator Warden/Tactician** (`Dante`/`Noel`/`Renji`, `+0.6 to +1.0 SP/round` plus Ult `+1 SP`) naturally hovers around `1-3 SP`, forcing deliberate turn-by-turn choices over mindless Skill spam.

---

## 4. Measurable Balancing & Verification Criteria

Every balance patch must pass these deterministic Vitest benchmarks before merging:

1. **Expected Encounter Duration:**
   - Standard 1-wave skirmish (Stages 1-2): `5 to 8` player turns (`90-150 seconds` at `1x`, `50-80 seconds` at `2x`).
   - Multi-wave & Boss stages (Stages 3-8): `10 to 18` total player turns (`3.5-6 minutes`).
   - Local 4v4 Draft Duel: `12 to 22` total turns; zero infinite stall loops (`turnCount < 80` hard ceiling in automated AI vs AI soak tests across 50 seeds).
2. **Win-Rate Dominance Guard (AI vs AI Automated Soak):**
   - Across 100 deterministic random-draft 4v4 matches, no single playable character may exceed a `62%` win rate or fall below a `38%` win rate.
3. **Zero One-Shot Turn-1 Rule:**
   - No unbuffed Turn-1 attack or Ultimate (even with Domain Advantage + Crit) may deal `>= 85%` of any standardized playable character's Max HP. *(Verified highest Turn-1 Skill Crit: Kaelen vs Phase Dante `215 DEF` = `~705 DMG` vs Dante `1,180 HP` = `59.7%`, leaving clear counterplay).*
4. **Ratio Resonance & Overload Integrity Checks:**
   - Across 100 random-draft 4v4 soak matches, win rates for `3A+1R`, `2A+2R`, and `1A+3R` compositions must each stay within `43% - 57%`.
   - Unit tests must verify: (a) pure `4-0` player squads are rejected; (b) `Local 4v4 Draft` guard never deadlocks under any 2-ban permutation; (c) `Overload` works at `0 SP` and `>= 1 SP`, escalates to Backlash `Stun` on consecutive cast, is immune to `Cleanse`, cools to `0` on `Guard`, and decays by `1` on a non-Overload turn; (d) `Overload` is disabled in `local_draft`.

Related documents:
- Dedicated enemy and boss stat blocks: [enemies-and-bosses.md](./enemies-and-bosses.md)
- Unlock pacing and AP/Shard economy: [progression-and-economy.md](./progression-and-economy.md)
