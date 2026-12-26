# Presentation Spec - Angled Anime HUD, Direct-Tap UX, Cut-Ins & Audio

This document specifies the complete UI/UX and audio transformation from the v0.1 rectangular dashboard layout (`DEC-009`) into an energetic, readable anime tactical RPG interface.

---

## 1. Visual UI Language: Precision Telemetry Meets Liturgical Iron

### 1.1 Typography Pairing
Replace generic `system-ui` across combat and menus with two high-character, locally bundled variable web fonts (`< 75 KB` WOFF2 total):
- **Display, Action Titles, Turn Numbers & Damage Callouts:** **`Chakra Petch`** (or **`Rajdhani`**) - sharp geometric angled terminals that evoke tactical anime HUDs (*700 Bold* and *800 ExtraBold italic* for Ultimate banners and Crit numbers, always with `tabular-nums`).
- **Body Copy, Skill Descriptions & Dialogue Text:** **`Plus Jakarta Sans`** - clean, high-x-height humanist sans-serif ensuring crisp legibility at `12px-15px` on mobile Landscape screens.

### 1.2 Surface Geometry & Anti-Dashboard Rules
- **Angled Chamfer Panels:** Primary combat controls, timeline tiles, speaker nameplates, and title buttons use subtle `8deg-12deg` angled cuts (`clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%)`) accented by a `2px` leading faction bar (`#38BDF8` Axiom, `#E11D48` Rite, `#F59E0B` Ultimate/Boss).
- **High-Contrast Glass Dark Surfaces:** Deep obsidian-slate (`rgba(9, 13, 22, 0.86)`) with razor-thin `1px` specular borders (`rgba(226, 232, 240, 0.24)`), keeping at least **72% of the viewport unobstructed** so the 3D anime characters and arena remain the star of the screen.
- **Clean 2D Character Avatars (`AUD-05` Fix):** Timeline chips, Ultimate portraits, and Dialogue busts use dedicated clean head/bust anime renders (rendered via an offscreen 3D bust snapshot or clean transparent anime artwork) **without** baked rectangular card borders or tiny unreadable baked text.

---

## 2. Screen-by-Screen UX Redesign

### 2.1 Live 3D Title Screen (`TitleScreen.tsx`)
- **Eliminate the 2-column text documentation wall.**
- **Live 3D Diorama Backdrop:** Mounts a lightweight `ArenaScene` showcase in the background where the player's active 4-unit squad stands in heroic idle stances on the split Crossphase platform under a slow orbital camera drift and drifting ash/sparks.
- **Left Angled Command Blade:** Clean stacked angled menu blades (`Campaign`, `Anomaly Trial` [unlocked after Stage 8], `Local 4v4 Draft`, `Character Codex`, `Quick Skirmish`, `Settings`) with subtle slide-right hover feedback and audible metallic chime.

### 2.2 Streamlined Battle HUD & Direct-Tap Execution (`BattleScreen.tsx`)

```text
+-------------------------------------------------------------------------+
| [AV Timeline Queue + Ghost Shift]         [Stage/Wave] [1x/2x][BGM][Menu]|
|   1. SERA    0 AV                                                       |
|   2. ENFORCER 12 -> 31 (+2)          [Target Lock Reticle +             |
|   3. KAELEN  18                       "PHASE FRACTURE READY!" Badge]    |
|                                                                         |
|                                              [SP: ♦ ♦ ♦ ◇ ◇  3/5]       |
| [4 Angled Squad Cards + Radial ULT Ring]    (Guard)  (Basic)  ((SKILL)) |
+-------------------------------------------------------------------------+
```

#### Eliminating 3-Step Form Friction (HSR-Style Direct Input)
1. **Default Armed Action:** When an ally's turn begins, `Basic Attack` (or `Skill` if `SP >= 2` and remembered per preference) starts pre-highlighted on the primary target, displaying the **Tactical Preview Pill** and **Timeline Ghost** immediately.
2. **Two Fast Ways to Execute (Zero Separate "Confirm" Button Required):**
   - **Double-Tap Action Wheel:** Tap `Skill` once to switch mode and preview exact damage/reactions/AV shift; tap the glowing `Skill` diamond **a second time** (`CAST`) to unleash immediately!
   - **Direct Target Tap:** Tap an already-selected 3D enemy (or press `Space` / `Enter` on desktop) to execute immediately; tapping a *different* valid 3D enemy switches target lock and updates the preview first so mobile players never mis-tap!
3. **On-Target Reaction & Channeling Prompts:**
   - If the active ally's selected action will trigger `Phase Fracture` or `Resonant Collapse`, a high-contrast angled tag (**`FRACTURE!`** or **`COLLAPSE!`**) pulses directly above the target's 3D reticle.
   - If an enemy is `Channeling`, a crimson-amber countdown bar pulses beneath its floating HP bar alongside its break icon (`Break: Stun/Seal`, `Break: Shield`, or `Break: Cross-Phase`).
4. **Overload Toggle & 2-Pip Strain Meter (Campaign & Anomaly Trial Only):**
   - Beside the `Skill` diamond, a compact **`Overload`** toggle lights up when the active unit is not `Sealed` (`0 SP` auto-arms `Overload` as an emergency cast option; `>= 1 SP` lets players opt into `+25%` boosted Skill output).
   - Each squad card displays **2 crisp Strain pips** (`Neural Burn` cyan-amber glow for Axiom; `Salt Calcification` crimson-bone glow for Rite): `0` pips = safe, `1` pip = active debuff warning (toggling Overload warns **`BACKLASH STUN!`** on preview), while hovering/tapping `Guard` highlights **`COOLS STRAIN`**.
5. **Pre-Battle Recon, Slot Reorder & Squad Presets (`PreBattlePrepScreen.tsx`):**
   - Displays a compact per-wave **Enemy Recon Panel** (enemy Domains, threat icons/tags, and Boss Break requirements), live **Ratio Resonance** readout (`3A+1R`, `2A+2R`, `1A+3R`, blocking invalid `4-0` deploy), one-tap **Slot Reorder** buttons (`1-4`), and **3 Squad Preset** tabs.

### 2.3 Full-Screen Diagonal Anime Ultimate Cut-In
Replaces the tiny `64x48px` banner in `BattleScreen.tsx` when `ULTIMATE_INTERRUPTED` fires:
1. **Frame `0ms - 120ms`:** Arena dims to `25%` exposure; diagonal slash band (`16deg` angle spanning `100vw`, `38vh` tall) slices across the screen with animated white-cyan or crimson-gold speed lines.
2. **Frame `120ms - 820ms`:** Close-up anime eye/face portrait slides sharply inside the diagonal band while bold italic `44px` skill typography (`ZERO-POINT RAILGUN` / `PYRE OF THE SEVENTH SEAL`) slams into lock beside the faction emblem and character battle bark.
3. **Frame `820ms - 950ms`:** Diagonal band splits open horizontally straight into `CameraRig` Mode 4 impact zoom as the multi-hit 3D VFX detonates.

### 2.4 Story Dialogue Overlay (`DialogueOverlay.tsx`)
- Renders directly over the live 3D stage arena before wave start and after victory (`CS-01`..`CS-08`).
- Features large left/right expressive character busts (dimming non-speaking side to `55%` brightness), angled speaker nameplate with faction badge, crisp 2-line dialogue box (`<= 22` words), and top-right `Auto` + `Skip` controls.

---

## 3. Audio Identity & Layered Web Audio + BGM Engine

### 3.1 Music Direction (Zero-Stutter Procedural Sequencer + Optional `.ogg` Stems)
Combat silence was a primary reason the prototype felt unfinished. `SoundEngine.ts` gains a dedicated **`MusicDirector`** channel (independent `bgmVolume` slider in Settings) supporting both drop-in compressed `.ogg` loops (`public/assets/audio/`) and a built-in zero-asset **Web Audio Tactical Pulse Sequencer**:
- **Menu / Prep Theme (*Meridian Dusk*):** `92 BPM` atmospheric minor arpeggio + deep sub-pad + subtle metallic clock ticks.
- **Standard Combat Theme (*Crossphase Vector*):** `134 BPM` driving hybrid electronic-orchestral ostinato (tight sidechained bass pulse, syncopated snare/hi-hat transients, alternating cyan synth lead and liturgical bell motif).
- **Boss Combat Theme (*Severed Meridian*):** `148 BPM` urgent 7/8 -> 4/4 tactical drive with choir-pad swells whenever a Boss enters `Channeling`.

### 3.2 Layered Combat & Faction SFX Architecture
Every combat sound combines **3 distinct frequency layers** (Sub Weight + Mid Body + High Character Transient) rather than single raw sine waves:
- **Axiom Identity:** Sub-bass thump (`55-90 Hz`) + crisp electromagnetic rail crack (bandpass noise burst + pitch-dropped FM metallic ping) + clean digital harmonic lock on `Vector Lock`.
- **Rite Identity:** Deep cathedral drum swell (`50-80 Hz`) + resonant bronze bell/chime harmonic cluster + crackling ember/brine sizzle on `Rite Sigil` and `Hex Burn`.
- **High-Impact Moments:**
  - *Shield Break & Phase Fracture:* Crystalline glass-shatter transient cluster + `70 Hz` sub-drop synced to `65ms` hitstop.
  - *Ultimate Trigger:* Low-pass filter duck on BGM for `750ms` + rising reverse-cymbal synth whoosh + heavy impact slam on cut-in exit.

Related documents:
- 3D models, shaders, and camera rig: [3d-models-shaders-and-vfx.md](./3d-models-shaders-and-vfx.md)
- Implementation architecture and milestones: [architecture-and-roadmap.md](../07-technical-and-production/architecture-and-roadmap.md)
