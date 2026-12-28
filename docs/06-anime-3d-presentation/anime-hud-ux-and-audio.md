# Presentation Spec - Dual-Dialect Anime HUD v2.4, Direct-Tap UX, Cut-Ins & Local Audio

This document specifies the authoritative UI/UX and audio system (`DEC-009`, `DESIGN.md`, and verified **Battle HUD v2.4** from `?proto=blocky`) for **Aizn Zero: Crossphase**. All colors strictly follow [palette.json](../08-overhaul/10-visual-compendium/palette.json) (`0` Tailwind default hex violations; `15/15` WCAG `>= 4.5:1` pairs).

---

## 1. Visual UI Language: Dual-Dialect Typography & Surfaces

### 1.1 Locally Bundled Typography (`public/fonts/*.woff2`, Zero External CDN)
Generic web/sci-fi fonts (`system-ui`, `Chakra Petch`, `Plus Jakarta Sans`) are retired in favor of three offline-safe WOFF2 families (`< 110 KB` total):
- **Display, Titles, Character Names, Ultimate Banners & Rite Damage:** **`Marcellus`** — lapidary liturgical serif expressing Crimson Rite authority.
- **UI Controls, Skill Copy, Turn Labels & Dialogue:** **`Barlow Semi Condensed`** (`400`, `500`, `600`, `700`) — crisp industrial-instrument sans-serif tuned for tight `844x390` mobile landscape legibility (`>= 14px` desktop, `>= 13px` mobile).
- **Technical Numbers, AV Readouts, HP/Energy & Axiom Damage:** **`IBM Plex Mono`** (`500`, `600`, `tabular-nums`) — precision Directorate telemetry.

### 1.2 Dual-Dialect Surfaces & Anti-Slop Rules
- **Axiom Dialect (`Kaelen`, `Sera`, `Renji`, `Mira`, `Noel`):** Matte porcelain `#E9E7DF` (`0.94` alpha), `1px` graphite hairline `#8E979E`, crisp `2px` corners, subtle vernier ticks, cobalt `#3A5A94` or teal `#2A7A70` accent, `#262A2E` primary ink (`11.67:1`).
- **Rite Dialect (`Lyra`, `Dante`, `Isolde`, `Malakor`, `Vespera`):** Deep indigo ink `#1B1830` (`0.94` alpha), aged bronze `#B08A4A` accent arcs, warm ivory `#F4F0E8` primary ink (`15.14:1`).
- **Crossphase Seam (`#CFC6F0` -> `#F4F0E8`):** Used sparingly at the vertical divider between Axiom and Rite squad cards, on Cross-Phase Reactions, and during screen/Ultimate transitions.
- **Strict Anti-Slop Constraints:** Maximum `1` meaningful border layer per card, `>= 72%` unobstructed 3D viewport, zero `//` debug comment prefixes, zero `45deg` mass chamfer boxes, zero emoji or generic AI sparkle icons, minimum `44x44px` touch targets.

---

## 2. Screen-by-Screen UX Architecture

### 2.1 Live 3D Title Screen (`TitleScreen.tsx` — `C0` Pylon 3)
- Live 3D rooftop diorama (`Pylon 3`) featuring the active 4-unit squad in unique character-specific idle poses (never generic A-poses) overlooking the severed pylon sky.
- Clean title wordmark (`AIZN ZERO` / `Crossphase` in `Marcellus`) and focused command stack (`Continue`, `Campaign`, `Anomaly Trial` [post-Stage 8], `Local 4v4 Draft`, `Character Codex`, `Settings`) leaving `> 75%` of the viewport to the 3D scene.

### 2.2 Battle HUD v2.4 (`BattleScreen.tsx`)
Verified visually on both `1920x1080` desktop and `844x390` mobile landscape:

```text
+-------------------------------------------------------------------------+
| [Slanted Turn Order (Left)]        [Target/Boss Bar + Weakness + Break] |
|  / [ACTIVE HERO (Larger)] 0 AV /                 [Auto] [1x/2x] [Menu]  |
|  / [Enemy 1 (0% Occl.)]  12 AV /                                        |
|  / [Ally 2]              18 AV /      [Target Floor Ring + Ghost HP +   |
|  / [Enemy 2]             24 AV /       "PHASE FRACTURE!" / Break Cue]   |
|                                                                         |
| [4 Party Cards (Half-Body Pop-Out   [SP Abacus-Bead: o o o . .  3/5]   |
|  above top edge + Thin HP Bar +     (Guard) (Basic) ((SKILL))           |
|  Glowing Circular ULT Button)]                                          |
+-------------------------------------------------------------------------+
```

#### Core Battle HUD v2.4 Rules
1. **Slanted Vertical Turn Order (Top-Left):**
   - Slanted parallelogram cards (`-8deg` skew) showing tight `64x64` studio face crops (`hud_portrait.png` for heroes, head-only `0%` weapon-occlusion crops for enemies).
   - The **active unit card renders visibly larger** with a leading faction bar; **AV values are shown by default** (Decision `D1`: `Show combat numbers` defaults to **ON**) alongside live animated ghost rank-shift previews when aiming a Skill.
2. **Party Cards (Bottom-Left):**
   - Each card displays a transparent **half-body bust (`party_bust.png`) breaking cleanly above the top card border**, a **clean thin HP bar with numeric readout** (`HP` + Shield overlay), `2` crisp Strain pips (`Neural Burn` / `Salt Calcification`), and a **circular Ultimate button** attached to the card corner that ignites and pulses cleanly once Energy reaches `100%` (tappable at any interrupt-legal moment).
   - A `2px` `#CFC6F0` Crossphase Seam bar separates Axiom and Rite units inside mixed squads.
3. **SP Abacus-Bead Rail & Direct-Tap Action Dials (Bottom-Right):**
   - 5 brass abacus/rosary beads slide left/right to show SP (`+1` glow on Basic, `-1` tremor on Skill).
   - Three tactile circular action controls (`Guard`, `Basic`, `Skill`, plus `Overload` toggle in Campaign/Anomaly Trial) with unique SVG skill icons, SP delta badge, and 2-line concise effect hover/hold preview.
   - **Direct-Tap / Double-Tap Execution:** Tap an action once to arm & preview exact Ghost HP + damage + AV shift + Reaction tag; tap the armed action again or tap the already-locked 3D enemy (or press `Space`/`Enter`) to execute immediately.
4. **Enemy Overhead Info & Damage Typography:**
   - Displays Enemy Name, Level/Wave Threat, Domain Weakness icon (`Strong` / `Weak`), Toughness/Break bar (when `Channeling`), and pulsing Ghost HP damage preview.
   - **Large Readable Damage Numbers (`>= 28px` standard, `>= 38px` Crit at 1080p):** Axiom uses crisp vertical-lock `IBM Plex Mono` / `Barlow Semi Condensed`; Rite uses warm inked `Marcellus`. Multi-hit Skills and Ultimates display a **cumulative rolling Total Damage counter** that climbs hit-by-hit through the final detonation.
5. **Onboarding & Quality-of-Life:**
   - Interactive Stage 1 **Tutorial T0** (3 short guided turns covering `Vector Lock`, `Rite Sigil`, `Cross-Phase Reaction`, and `Ultimate Interrupt`, skippable).
   - `Auto-Battle` toggle, `1x / 2x` speed selector, and optional mobile haptic pulse on Critical/Break hits.

### 2.3 4-Layer Frame-Breakout Ultimate Cut-In (`UltimateCutIn.tsx`)
When an Ultimate fires, all battle DOM buttons disappear (`0` buttons visible) and the 4-layer Cut-In plays cleanly:
1. **Layer Stack (Back -> Front):**
   - `L1`: Masked faction banner backdrop (Axiom calibration vernier grid / Rite astrolabe ink bands) + diagonal title typography (`44px-52px` `Marcellus`).
   - `L2`: Crisp metallic/porcelain banner frame line (`#CFC6F0` / faction accent).
   - `L3`: 3D studio cut-in character layer (`ult_cutin_frames/`, 6 live RGBA keyframes) masked cleanly inside the banner bounds.
   - `L4`: Unmasked head-breakout clone using the **exact same frame source and CSS transform matrix** per tick so the hero's head pops above the top banner line with zero seams or ghosting.
2. **Zoom-Lock Transition Into 3D Domain:**
   - Reticle (`196px`) snaps cleanly onto the hero's eye -> **`0.05s` impact pause** -> aggressive **`2.95x` zoom** toward the eye + thin muzzle tracer line -> **2-3 frame teal-tinted flash** transitioning directly into the 3D Ultimate Domain close-up.
   - When **`Kurangi Kilatan`** (`Reduce Flash`) is enabled in Settings, the 2-3 frame flash softens to a low-luminance teal veil (`<= 0.25` peak opacity) with zero bright strobe.

### 2.4 World Map, Seam Safehouse, Codex & Cutscenes
- **Zero-Meridian Campaign Map:** Illustrated city-canal SVG/Canvas map anchored on Cinder Canal with animated node paths, Wave/Threat summary, enemy silhouette preview, and direct Deploy CTA.
- **Seam Safehouse (`PreBattlePrepScreen`):** 3D tram-depot staging scene with per-character camera pan, full **Enemy Recon Panel**, Ratio Resonance readout (`3A+1R`, `2A+2R`, `1A+3R`), Slot `1-4` reorder, `3` Squad Presets, and `"Choose 2 of 4 Field Modules"` visual cards.
- **Character Codex (`CodexScreen`):** Hero-first showcase featuring full transparent `splash_cutout.png` + `splash_bg.png` parallax (and toggleable live 3D inspect), concise tabs (`Overview`, `Kit`, `Dossier`, `Progression`), and full Tier-3 stat breakdown.
- **3D Story Cutscenes (`DialogueOverlay`):** Thin `7%` cinematic letterbox + live close-up/OTS 3D camera (`2.0m-3.2m`) so 8-expression UV faces and blinking carry emotional beats; clean bottom scrim (`#14131E` at `0.86` alpha), `Marcellus` nameplate, `<= 2` dialogue lines (`26px` desktop / `18px` mobile), `Auto` + `Skip`.

### 2.5 Settings & Accessibility (`SettingsDrawer`)
- **Graphics Quality:** `Low` / `Standard` / `High`
- **Reduced FX (`Kurangi Efek`):** Disables heavy particles/camera shake and simplifies Ultimate Domain ambience.
- **Reduce Flash (`Kurangi Kilatan`):** Replaces Cut-In and Impact Frame bright flashes with low-contrast teal transitions.
- **Show Combat Numbers:** **Default `ON`** (shows AV, damage numbers, and concise preview math; toggling `OFF` switches to compact narrative HUD mode).
- **Audio:** Independent `Master`, `BGM`, and `SFX` volume sliders + mute toggle.
- **Language:** `English` / `Bahasa Indonesia` (`i18n` dictionary).

---

## 3. Local Audio Engine (`public/assets/audio/` + Web Audio Mixer)

Pure oscillator-only placeholder sound is retired for production slices. `SoundEngine.ts` operates as a hybrid **Local Sampled Audio Engine** (`.wav` / `.ogg` files under `public/assets/audio/`) with clean Web Audio gain/ducking buses and procedural fallback only if an asset has not yet been authored:
- **BGM Stems (`.ogg` loops):**
  - *Meridian Dusk* (Title / Map / Safehouse, `92 BPM`)
  - *Crossphase Vector* (Standard Battle, `134 BPM`)
  - *Severed Meridian* (Boss / Channeling, `148 BPM`, smooth low-pass duck `-8 dB` during Ultimate Cut-In)
- **Hero & Combat Cue Sets (`.wav` / `.ogg`):**
  - Proven on Kaelen v2.4 (`8` synchronized local `.wav` cues covering draw/rack bolt, charge whine, reticle lock, zoom flash, Skill fire, multi-hit impacts, and final railgun detonation).
  - Dual-dialect UI Foley: dry relay caliper click for Axiom controls; warm bronze chime/paper tap for Rite controls; brass bead clack for SP changes; glass-metal lock when Ultimate reaches `100%`.

Related documents:
- 3D Character Standard v2.4 (ID): [06-character-standard-v24.md](../08-overhaul/06-character-standard-v24.md)
- 3D Models, Shaders & Camera Spec: [3d-models-shaders-and-vfx.md](./3d-models-shaders-and-vfx.md)
- Technical Architecture & Master Roadmap: [architecture-and-roadmap.md](../07-technical-and-production/architecture-and-roadmap.md)
