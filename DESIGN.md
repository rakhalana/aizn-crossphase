# DESIGN.md - Aizn Zero: Crossphase Visual System

## 1. Visual Thesis: "Two Dialects, One Fractured City"

Every interface surface, 3D character rig, environment, and effect expresses the collision between **two ways of seeing time**:

- **Axiom Dialect (Projects the Future):** Porcelain (`#E9E7DF`), graphite (`#262A2E`), `1px` hairlines, vernier registration marks, dotted trajectory lines, crisp rectangular precision, straight linear UI motion.
- **Rite Dialect (Anchors the Past):** Indigo ink (`#1B1830`), oxblood wool (`#6B1F2E`), antique bronze (`#B08A4A`), warm vellum (`#EFE8DA`), concentric seals, fabric edges, lingering ash and ink stains, rotational UI motion.
- **Crossphase Seam (Point of Contact):** Pale lavender-white (`#CFC6F0` to `#F4F0E8`) reserved strictly for screen transitions, Crossphase reactions, and Ultimate triggers.

### Surface Mode Selection per Screen
- **Title Screen:** *Experience* (full-bleed 3D living key art at Pylon 3 dusk; typography-led vertical navigation, zero dashboard chrome).
- **Stage Select (Zero-Meridian Map):** *Experience + Operate* (illustrated city map displaying released stages with unified names from `docs/GLOSSARY.md` and one contextual briefing sheet).
- **Safehouse (Pre-Battle Formation & Build):** *Experience + Operate* (3D depot interior showing the active squad, formation order, and persistent hero Build controls).
- **Battle HUD (Verified v2.4 Standard):** *Operate (High-Clarity Tactical)*:
  - **Left Slanted Turn Order:** Parallelogram cards (`skewX(-12deg)` with counter-skewed face crops), active unit enlarged (`~1.25x`), red border on enemies, and `0%` weapon occlusion on all portraits.
  - **Bottom Party Cards:** Half-body 3D-rendered transparent RGBA bust rising above the top card border (*frame breakout*), thin crisp HP bar with current/max numbers, and a pulsing circular Ultimate button (`ULT 100%`) beside each ready hero.
  - **Combat Field & Action Controls:** Overhead enemy plates (name, level, weakness icon, HP bar, Stagger bar), SP rail, and illustrated action controls. All DOM buttons and HUD panels auto-hide (`0` buttons) during Ultimate cinema.
- **Cutscenes:** *Experience (Cinema 2.35:1)* (3D blocking with establishing, two-shot, and close-up framing + faction nameplate above the dialogue box; Battle HUD uses dedicated 3D-studio 2D portraits per D7).
- **Roster & Archive (formerly Codex):** *Read* (character showcase using full RGBA Splash Art + layered dockyard/faction BG & FG or full-body 3D view, Overview/Skills/Build/Story tabs, plus separate Archive for encountered enemies, glossary, and reaction guide).

---

## 2. Locked Color Tokens (`docs/08-overhaul/10-visual-compendium/palette.json`)

Default Tailwind colors (`sky-*`, `rose-*`, `amber-*`, `slate-*`, `cyan-*`, `emerald-*`, `orange-*`) and neon cyan/crimson/amber glow palettes are **strictly forbidden** (`scripts/palette-lint.mjs`).

### Value Ratio Rule
`50% midtone / 30% grounded dark / 20% light porcelain/vellum and restrained accent`. Interfaces are **not** uniformly dark.

| CSS Custom Property | Hex | Role |
| :--- | :---: | :--- |
| `--axiom-porcelain` | `#E9E7DF` | Primary light surface (Axiom sheets, headers, dossiers) |
| `--axiom-graphite` | `#262A2E` | Primary dark ink on porcelain; instrument housings |
| `--axiom-slate-mid` | `#4D565E` | Midtone labels and structural frames |
| `--axiom-hairline` | `#8E979E` | `1px` registration lines and technical ticks |
| `--axiom-cobalt` | `#2E4A7D` | Accessible Axiom faction accent on porcelain (`7.09:1`) |
| `--axiom-teal` | `#1E665D` | Accessible Instrument Teal focus/active on porcelain (`5.45:1`) |
| `--axiom-shadow` | `#5B6E8C` | 3D cel-shading shadow hue for Axiom zones |
| `--rite-ink` | `#1B1830` | Primary dark surface (Rite sheets, deep banners) |
| `--rite-oxblood` | `#6B1F2E` | Rite fabric fill, seal accents, warning anchors |
| `--rite-bronze` | `#B08A4A` | Ornamental frames, abacus beads, astrolabe rings |
| `--rite-bronze-light` | `#D6B577` | Accessible Rite highlight text on `#1B1830` (`8.80:1`) |
| `--rite-vellum` | `#EFE8DA` | Warm light parchment surface for Rite dossiers |
| `--rite-vermilion` | `#C8402D` | High-urgency threat telegraph and sigil spark |
| `--rite-shadow` | `#4A2340` | 3D cel-shading shadow hue for Rite zones |
| `--crossphase-seam` | `#CFC6F0` | Phase-shift wipe seam and reaction intersection |
| `--crossphase-white` | `#F4F0E8` | Warm white body text on dark Rite/scrim surfaces (`15.14:1`) |
| `--domain-kinetic` | `#D9772B` | Kinetic icon/VFX fill (`#9A4B12` on porcelain, `5.00:1`) |
| `--domain-phase` | `#2FA39A` | Flux (`phase` ID) icon/VFX fill (`#1B6B64` on porcelain, `5.09:1`) |
| `--domain-arcane` | `#B8323B` | Arcane icon/VFX fill (`#98222B` on porcelain, `6.53:1`) |
| `--heal-pale` | `#BFE3C9` | Restrained healing tint (`#1E5E42` on porcelain) |

---

## 3. Typography & Local Offline Font Hosting

- **Zero External CDN:** Never link Google Fonts in `index.html`. Host `.woff2` Latin subsets locally under `public/fonts/`.
- **Locked Font Trio:**
  - `--font-display`: **`Marcellus`** (inscribed serif for titles, character names, location banners, Rite damage numbers).
  - `--font-ui`: **`Barlow Semi Condensed`** (clean technical signage for UI labels, skill copy, Axiom damage numbers, dialogue).
  - `--font-mono`: **`IBM Plex Mono`** (strictly for Archive/Roster tables and tabular numeric telemetry).
- **Responsive Root Scale:** `html { font-size: clamp(14px, 1.85vh, 22px); }`.
- **Hard Minimum Sizes (`REQ-UI-002`):**
  - On `1920x1080`: body `20px` (`1rem`), UI labels `>= 16px`, secondary captions `>= 14px`, primary buttons `20px`, titles `32-56px`, cutscene subtitles `26px`, Ultimate Cut-In title `52-66px`, damage numbers `36-68px`. **Zero computed text `< 14px`.**
  - On `844x390` (mobile Landscape): **Zero computed text `< 13px`**, all interactive touch targets **`>= 44x44px`**.
- **Line Measure & Contrast:** Max `60` characters per paragraph; `>= 4.5:1` contrast for all body/label text; `>= 3.0:1` for large text and graphical controls.

---

## 4. Character Art, Studio 3D Assets & Frame Breaking (Locked v2.4 Standard)

All 2D portraits, party busts, splash art, and Ultimate cut-ins are rendered directly from each character's canonical **Blocky-Contoured Stylized 3D Rig** (`docs/08-overhaul/06-character-standard-v24.md`) so in-game models and UI art match 1:1.

- **Warm Skin Lighting Law:** Studio renders place a warm upper-front-left key light (`#FFD2A2` hero / `#FFDDC0` icon) so facial skin lands cleanly in the warm peach band (never cool gray or washed white). Faction rim color stays strictly on outer cloth/metal/hair silhouettes, and emissive bloom stays localized to glowing weapon cores.
- **Frame Breaking (Party Cards & Ultimate Cut-Ins):**
  - **Party Cards:** Transparent RGBA half-body bust (`*_party_bust.png`) rises cleanly above the top card border without colliding with character name text.
  - **Ultimate Cut-In (4-Layer Seam-Free Breakout):** Layered strictly back-to-front: (1) masked diagonal banner backdrop, (2) top & bottom diagonal border lines, (3) masked animated 6-frame character body (`*_ult_cutin_anim.png`, `3x2` sheet), and (4) unmasked pop-out head copy using the **exact same image source, frame index, and CSS transform** so there is `0` seam and `0` double shadow across all frames and zoom levels.
- **Tight `64x64` HUD Portraits:** Dedicated icon render with eyes placed at the upper third (`y = 33-38%`), head filling `~80%` of frame, thinner outline (`0.0018`), enlarged specular eye catchlights, subtle character-specific head tilt, and `0%` clothing/weapon clutter. Enemy turn-order icons use dedicated tight head renders with `0%` weapon occlusion.
- **Nesting Cap & Anti-Slop Rules (`REQ-UI-006`):** Maximum **2 container nesting levels**. Text over 3D/art uses gradient scrims, never opaque nested boxes. Use one unified corner radius across panels and three consistent game button variants (Primary, Secondary, Danger). Zero emojis, zero sparkles, zero decorative pill floods, zero `// code-comment` UI strings.

---

## 5. Combat Camera, Ultimate Cut-In & Player Information Policy

- **Default Mode (`Show combat numbers: ON`, Decision D1):** Players see both visual previews and crisp numerical telemetry by default: HP bars with current/max numbers, Stagger bars, slanted Turn Order with AV values and shift previews, bold damage numbers (`36-68px` desktop, `22-44px` mobile), cumulative multi-hit Total Damage banners rolling up hit-by-hit, SP costs (`+1 SP` / `-1 SP`), ghost HP + Stagger break previews, and `Crossphase!` indicators.
- **Compact Mode (`Show combat numbers: OFF`, opt-in in Settings):** Hides raw AV and detailed stat numbers during combat while preserving all visual bars, Strong/Weak arrows, ghost HP previews, and reaction callouts.
- **Skill vs. Ultimate Cinema Law:**
  - **Regular Skills (`~2.1s`):** Stay on **one continuous gameplay camera** (zero angle jumps) with subtle aim FOV push, directional recoil shake, 3D muzzle/impact VFX, `0.08s` hit-stop, physical recoil, and clear enemy stagger reaction.
  - **Ultimates (`6.0-8.0s`):** Run **2 strict sequential phases**: Phase A (`0.00-1.15s`: animated 6-frame breakout Cut-In + slow push-in `1.00->1.08` + eye glint + bold optical reticle `196px`/`118px` + `0.05s` lock hold + aggressive `~2.95x` eye-anchored zoom + pre-flash weapon tracer + 2-3 frame faction flash) followed by Phase B (3D gesture close-up keeping eyes and weapon core both visible -> Domain Shift -> climax + 2-frame impact frame -> Reality Shatter + rolling cumulative Total Damage). Zero DOM buttons appear during Ultimate cinema.
- **Localization (`EN` / `ID`, Decision D6):** All UI copy, tooltips, tutorials, and settings support English and Bahasa Indonesia; proper nouns remain untranslated.

---

## 6. Motion, Accessibility & Audio Signature

- **UI Motion & Flash Safety:** Screen transitions wipe via a pale `#CFC6F0` Crossphase seam (`320ms`); Axiom selections snap linearly (`120ms cubic-bezier(0.2, 0, 0, 1)`); Rite selections pivot rotationally (`180ms cubic-bezier(0.16, 1, 0.3, 1)`). Settings provide independent toggles for **`Kurangi Kilatan` (Reduce Flash)**, **`Reduced FX`**, **Screen Shake**, and **Hit-Stop**, honoring `prefers-reduced-motion`. Never use `transition: all`.
- **Audio Architecture (Decision D5):** Local offline-rendered `.wav`/`.ogg` files under `public/assets/audio/` drive BGM loops, battle SFX (8 synced cues per Ultimate, 4 per Skill), UI clicks/chimes, and location ambience through WebAudio `AudioBuffer` playback, keeping the procedural synthesizer strictly as a fallback.
