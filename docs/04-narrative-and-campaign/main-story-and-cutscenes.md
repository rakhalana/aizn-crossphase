# Narrative Design - Main Storyline, Pacing & Cutscene Specifications

## 1. Protagonist Architecture: Why Ensemble Beats Self-Insert

**Decision (`DEC-004`):** *Aizn Zero: Crossphase* uses a **Dual-Perspective Ensemble** anchored by **Kaelen Vance** (Axiom field lead) and **Lyra Ashford** (Rite sanctuary warden), flanked from Scene 1 by **Sera Kuroda** and **Dante Vesper**.

### Design Justification
- A silent self-insert "Commander" weakens ideological friction because players never hear the protagonist argue back against Directorate coldness or Synod dogma.
- Centering the opening act on the **4 unlocked starter units** directly binds narrative reality to gameplay: the four people arguing across the canal barricade in the opening scene are the exact four 3D characters standing in the player's Stage 1 squad.
- Every newly unlocked character (Stages 1 through 6) joins the ensemble organically through an on-screen combat alliance rather than appearing arbitrarily from a menu.

---

## 2. Main Story Arc: *The Night of Severed Pylons*

### Central Premise & Mystery
Over a single twenty-four-hour crisis in `Year 22 ZM`, unknown saboteurs disable **Dampening Pylon 3**, destabilizing the **Zero-Meridian Fault** at the heart of New Meridian. Each side initially blames the other for breaking the truce. As Kaelen and Lyra's unauthorized joint squad traces the power drain inward toward Sector Aizn-0, they uncover **The Orthogonal Choir**: a conspiracy of rogue Division Zero physicists (**Prelate Cassian Vale**) and exiled Seventh Cell liturgists (**Cantor-General Moros**) using stolen Pylon energy to ignite a city-wide Crossphase Convergence.

### Three-Act Structure Across 8 Stages

| Act | Stages | Dramatic Question | Escalation & Turning Points |
| :--- | :---: | :--- | :--- |
| **Act I: Unlawful Resonance** | Stages 1-3 | *Who sabotaged Pylon 3, and can Axiom and Rite fight together without tearing space apart?* | Starter duo teams clash with hijacked constructs at Axiom Yard (recruiting **Isolde**), stabilize Mag-Rail 09 with **Dr. Renji**, and prove an inside job to Inquisitor **Malakor** inside the Rune Vault. |
| **Act II: The Sabotaged Ring** | Stages 4-6 | *Why is the Choir draining Pylons inward instead of destroying them outright?* | **Mira** breaches the Choir's barrier blockade at Iron Spire; **Vespera** exposes Moros's living-effigy conduits in the Cursed Gallery; Captain **Noel** defies a corrupt Directorate stand-down order to defend evacuees at Vector Plaza. |
| **Act III: Zero Meridian** | Stages 7-8 | *Can humanity stabilize the Year 0 wound through voluntary cooperation rather than forced post-human sacrifice?* | Renji and Kaelen confront Cassian Vale on the Twin Theorem Collider Bridge, uncovering Kaelen's father's final dampening equation, before descending into **Crossphase Zero** to shatter the Choir's Apex Convergence Core. |

### Climax, Resolution & Future Hook
- **Climax (Stage 8):** Cassian Vale and Moros fuse their stolen Pylon relays into the **Archon of the Severed Meridian**, channeling a lethal city-wide collapse pulse that the player must interrupt using coordinated Cross-Phase Reactions and Ultimate turn-cuts.
- **Resolution:** Renji and Dante execute the completed Kepler-Ashford stabilization harmonic, re-anchoring the Fault safely. The Meridian Civic Accord ratifies the **Crossphase Taskforce Charter**, legalizing the ten-member squad while surviving Division Zero patrons on the Board retreat into the shadows.
- **Post-MVP Hook (Act IV / v0.3):** Deep-fault telemetry detects a *seventh* unregistered pylon pulsing beneath the flooded harbor outside New Meridian.

---

## 3. Narrative Delivery System (Battle-First Pacing)

Story sequences must heighten anticipation for combat without trapping players in twenty-minute text walls.

### Pacing Rules
1. **Pre-Battle Briefing (`4-7` dialogue lines, `~25-40` seconds):** Establishes location stakes, character friction, and a subtle hint toward the encounter's tactical threat. Rendered directly over the live 3D stage backdrop before battle HUD activates.
2. **Mid-Battle Event Bark (`1-2` lines, non-blocking or `2.5s` boss phase cut):** Triggers on Wave 2 arrival or when a Boss begins `Channeling` its signature threat.
3. **Post-Battle Resolution (`3-6` lines, `~20-30` seconds):** Resolves the immediate character beat, introduces the newly recruited ally, and hands off cleanly to the Reward & Next Stage screen.
4. **Player Controls:** Every dialogue sequence provides `Tap / Space to Advance`, `Auto-Advance Toggle`, and a single-press `Skip Scene` button (showing a 1-sentence synopsis toast when skipped).

---

## 4. Implementable Cutscene Scripts (Key Campaign Beats)

### Scene CS-01: Stage 1 Pre-Battle & Mid-Fight Discovery (`Axiom Calibration Yard`)
- **Characters:** Kaelen, Sera, Lyra, Dante, Isolde (off-field -> Post-Battle recruit).
- **3D Camera & Staging:** Dusk rain mist over Axiom Yard. Camera starts low behind Kaelen's right shoulder (`FOV 38`); Kaelen aims his coil-carbine across the cracked seam where Lyra stands holding her salt-bell staff in front of Dante. Red alarm beacons pulse every `2.0s`.
- **Audio Cue:** Low siren drone + distant sub-bass tremor from Pylon 3.

**Pre-Battle Script:**
> **KAELEN** *(narrowed eyes, carbine raised)*: "Halt at the grid line, Rite Wardens. Pylon Three went dark ninety seconds ago, and your salt ash is all over my perimeter sensors."
>
> **SERA** *(visor snapping down, tonfas sparking)*: "Say the word, Kaelen. I can disarm both of them before the tall guy finishes smiling."
>
> **DANTE** *(hands raised lightly, astrolabe spinning)*: "Tempting, little comet, truly-except we crossed the canal because someone just ripped three reliquary stabilizers out of St. Jude's basement."
>
> **LYRA** *(stepping firm, staff chiming gold)*: "Look behind your own fence, Calculator! Those patrol drones aren't reading Directorate commands-their cores are bleeding crimson salt!"
>
> *[Camera whips 120 degrees right: two corrupted **Axiom Rail-Hounds** and an **Orthogonal Stigmatist** vault onto the deck, targeting both groups.]*
>
> **KAELEN** *(clicking rail slug into breach)*: "...IFF stripped clean. Fine. Hold your barrier up, Warden. Don't cross my firing vector."

**Mid-Battle Trigger (First time an enemy gains `Rite Sigil` on Turn 1-2):**
> **DANTE** *(portrait callout, enthusiastic)*: "Calculator-fire straight through Lyra's red sigil! Trust the math!"
> *(HUD highlights target with pulsing `PHASE FRACTURE READY` indicator.)*

**Post-Battle Script (Isolde arrival):**
> *[Crimson ember blades slice apart a final malfunctioning drone from above; **Isolde Cinder** lands on the gantry rail.]*
> **ISOLDE** *(haughty, ember blades hovering)*: "Lyra! The Synod sent me to pull you clear of Directorate treachery-yet I find you shielding one of their gunners?"
> **KAELEN** *(lowering smoking carbine)*: "That 'treachery' just shot a rigged drone off your flank, Cantor. The power drain leads up Mag-Rail Nine. Come help us cut it, or stay here arguing with scrap metal."

---

### Scene CS-03: Stage 3 Wave 2 Confrontation (`Beneath the Salt-Rune Vault`)
- **Characters:** Malakor Veyne (Boss/Elite Adversary in Wave 1-2 -> Ally post-fight), Lyra, Kaelen, Dante.
- **3D Camera & Staging:** Basalt vault bathed in amber-crimson torchlight. Camera tilts slightly upward at Malakor (`y: 1.1 -> 1.65`) as he blocks the inner reliquary gate, chain-halberd planted.

**Pre-Battle Script:**
> **MALAKOR** *(grave, halberd chains taut)*: "Step back from the inner seal, Warden Ashford. Mixing Choir equations with Rite salt violates Article Four of the Concordat."
> **LYRA** *(urgent)*: "Adjudicator Veyne, listen to us! The Pylon core isn't being attacked from outside-someone carried it *into* this vault!"
> **MALAKOR** *(raising halberd, golden Seal rune igniting)*: "The vault lock bears unbroken Synod signets. Drop your weapons and submit to `Silence`, or be judged as saboteurs."
> **KAELEN** *(stepping beside Lyra)*: "We don't have three hours for a tribunal while the Fault expands. Break his guard-non-lethal!"

**Post-Battle Script (Turn Beat):**
> *[Malakor drops to one knee, halberd cracking a hollow basalt sarcophagus behind him-revealing wired Division Zero capacitors inside an official Synod chest.]*
> **MALAKOR** *(staring silently at the wires, voice low and dangerous)*: "...Arch-Cantor Moros's personal seal. Forged from inside the Tribunal."
> **DANTE** *(softly)*: "Still keen on arresting us, Adjudicator?"
> **MALAKOR** *(rising, gripping his halberd toward the exit tunnel)*: "Article Four is suspended under High Treason. Lead on, Calculator. The Iron Tribunal owes these traitors a verdict."

---

### Scene CS-06: Stage 6 Stand at the Evacuation Concourse (`Vector Convergence Plaza`)
- **Characters:** Noel Axis, Mira Solis, Kaelen, Lyra.
- **3D Camera & Staging:** Wide shot of evacuation concourse; cyan-crimson lightning flickers through the massive circular blast gate in the background. Noel stands alone holding a flickering hexagonal barrier before Mira slams down beside him, cracking the stone under her pile-gauntlets.

**Pre-Battle Script:**
> **MIRA** *(grinning fiercely through sparks)*: "Still planting your boots like a statue, Tin Man? Thought the Board ordered Division Two to pull back to the northern towers!"
> **NOEL** *(unflinching, spatial prisms flaring)*: "Train Seven still has four hundred canal residents aboard. I deactivated my comm-link three minutes ago."
> **MIRA** *(blinking in surprise, then slamming gauntlets together)*: "...Hah. Took you two years to learn how to break a stupid order, Noel. Leave the heavy shields to me!"
> **NOEL** *(faint nod)*: "Welcome back to the vanguard, Mira. Hold the line!"

---

### Scene CS-08: Stage 8 Finale (`Crossphase Zero Sanctum`)
- **Characters:** Kaelen, Lyra, Dr. Renji, Vespera, vs. **Archon Convergence Core** (Prelate Cassian Vale & Cantor-General Moros).
- **3D Camera & Staging:** Dramatic low upward sweep from the split obsidian platform toward the towering bi-colored reactor core suspended in frozen lightning.

**Pre-Battle Script:**
> **CASSIAN VALE (VOICE OVER CORE)** *(metallic, layered calm)*: "Twenty-two years of patching a leaking dam with burnt-out children, Renji! One push across the threshold and humanity never fears the Fault again!"
> **DR. RENJI** *(adjusting glasses, voice steel-sharp)*: "You aren't curing humanity, Cassian. You're deleting ninety-seven percent of the city to balance a broken equation."
> **VESPERA** *(needles fanned, cold focus)*: "And stitching stolen souls into Moros's salt dolls. Every thread ends here."
> **LYRA** *(raising salt-bell staff alongside Kaelen's charging railgun)*: "All units-synchronize marks! When the core channels its convergence pulse, cut its timeline together!"
> **KAELEN** *(cyan lightning arcing down his barrel)*: "Zero-Meridian coordinates locked. Let's finish my father's math!"

---

## 5. Dialogue Writing Guidelines

- **Maximum Line Length:** `<= 22` words per dialogue box (2 lines at `16px-18px` on mobile Landscape) for instant readability.
- **Distinct Voice Test:** Cover the speaker nameplate; a reader must still tell Kaelen (clipped ballistics shorthand), Sera (fast kinetic slang), Dante (playful scholar), Malakor (judicial gravity), and Mira (dockside brawler) apart immediately.
- **Terminology Consistency:** Never use banned real-world fantasy terms; always use world-authentic nouns (*Slide-Rule*, *Salt Ward*, *Concordat*, *Vein Frost*, *Neural Burn*, *Pylon*).

Related documents:
- Complete 8-stage encounter blueprints: [campaign-stage-design.md](./campaign-stage-design.md)
- Enemy and Boss combat mechanics: [enemies-and-bosses.md](../05-combat-and-enemies/enemies-and-bosses.md)
