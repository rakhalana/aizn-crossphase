# DESIGN.md - Aizn Zero: Crossphase Visual System

## 1. Visual Thesis: "Two Dialects, One Fractured City"

Every interface surface, 3D model, environment, and effect expresses the collision between **two ways of seeing time**:

- **Axiom Dialect (Projects the Future):** Porcelain (`#E9E7DF`), graphite (`#262A2E`), `1px` hairlines, vernier registration marks, dotted trajectory lines, crisp rectangular precision, straight linear UI motion.
- **Rite Dialect (Anchors the Past):** Indigo ink (`#1B1830`), oxblood wool (`#6B1F2E`), antique bronze (`#B08A4A`), warm vellum (`#EFE8DA`), concentric seals, fabric edges, lingering ash and ink stains, rotational UI motion.
- **Crossphase Seam (Point of Contact):** Pale lavender-white (`#CFC6F0` to `#F4F0E8`) reserved strictly for screen transitions, Cross-Phase reactions, and Ultimate triggers.

### Surface Mode Selection per Screen
- **Title Screen:** *Experience* (full-bleed 3D living key art at Pylon 3 dusk; typography-led vertical navigation, zero dashboard chrome).
- **Stage Select (Zero-Meridian Map):** *Experience + Operate* (illustrated city map displaying released stages with unified names from `docs/GLOSSARY.md` and one contextual briefing sheet).
- **Safehouse (Pre-Battle Formation & Build):** *Experience + Operate* (3D depot interior showing the active squad, formation order, and persistent hero Build controls).
- **Battle HUD:** *Operate (High-Clarity Tactical)* (vertical turn-order column with AV and shift preview, overhead enemy plates with HP + Stagger + weakness icons, 2D bust hero cards with energy-ring Ultimate triggers, SP rail, and illustrated action buttons).
- **Cutscenes:** *Experience (Cinema 2.35:1)* (3D blocking with establishing, two-shot, and close-up framing + faction nameplate above the dialogue box; Battle HUD uses 2D bust portraits per D7).
- **Roster & Archive (formerly Codex):** *Read* (character showcase with full-body framing, Overview/Skills/Build/Story tabs, plus separate Archive for encountered enemies, glossary, and reaction guide).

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

- **Zero External CDN:** Remove Google Fonts links from `index.html`. Host `.woff2` Latin subsets locally under `public/fonts/`.
- **Selected Font Trio (Pending Tahap 1 A/B Sign-Off):**
  - `--font-display`: **`Marcellus`** (inscribed serif for titles, character names, location banners, Rite damage numbers).
  - `--font-ui`: **`Barlow Semi Condensed`** (clean technical signage for UI labels, skill copy, Axiom damage numbers, dialogue).
  - `--font-mono`: **`IBM Plex Mono`** (strictly for Codex tables and Tier 3 `Show combat numbers` mode).
- **Responsive Root Scale:** `html { font-size: clamp(14px, 1.85vh, 22px); }`.
- **Hard Minimum Sizes (`REQ-UI-001`):**
  - On `1920x1080`: body `20px` (`1rem`), UI labels `>= 16px`, secondary captions `>= 14px`, primary buttons `20px`, titles `32-56px`, cutscene subtitles `26px`, Ultimate skill banner `44px`. **Zero computed text `< 14px`.**
  - On `844x390` (mobile Landscape): **Zero computed text `< 13px`**, all interactive touch targets **`>= 44x44px`**.
- **Line Measure & Contrast:** Max `60` characters per paragraph; `>= 4.5:1` contrast for all body/label text; `>= 3.0:1` for large text and graphical controls.

---

## 4. Shape, Composition & Anti-Slop Rules

- **Break the Grid:** Use circles and arcs (HP ring around portraits, circular action dials, curved SP abacus rail, horizontal circular turn ribbon), diagonal cuts, and organic paper/cloth edges.
- **Frame Breaking:** Offscreen-rendered 3D VRM hero busts overlap the top edge of HUD frames rather than sitting boxed inside borders.
- **Nesting Cap (`REQ-UI-003`):** Maximum **2 container nesting levels**. Never place bordered cards inside bordered cards inside bordered columns. Text over 3D/art uses gradient scrims, never opaque boxes.
- **Decision Cap (`REQ-UI-004`):** Maximum **3 visible decisions** per screen, one unmistakable focal subject, generous negative space.
- **Single-Weight Custom Iconography & Consistent Controls:** All Domain (`Kinetic` 3 converging chevrons, `Flux` 2 offset circles, `Arcane` spoked halo), Role, Status, and Shard icons share one unified grid and distinct colorblind-safe shapes. Use one unified corner radius across panels and three consistent game button variants (Primary, Secondary, Danger). Zero emojis, zero sparkles, zero decorative pill floods, zero `// code-comment` UI strings.

---

## 5. Player Information Policy (Revised v3 - Decision D1)

- **Default Mode (`Show combat numbers: ON`):** Players see both visual previews and crisp numerical telemetry by default: HP bars with current/max numbers, Stagger bars, vertical turn order with AV values and shift previews, large damage numbers (`36-48px` at 1080p, `22-28px` at 844x390), SP costs (`+1 SP` / `-1 SP`), ghost HP + Stagger break previews, and `Crossphase!` trigger indicators.
- **Compact Mode (`Show combat numbers: OFF`, opt-in in Settings):** Hides raw AV and detailed stat numbers during combat while preserving all visual bars, Strong/Weak arrows, ghost HP previews, and reaction callouts.
- **Roster & Archive Reference:** Complete base stats, Level/Tuning/Focus/Overdrive projections, enemy weaknesses, and glossary definitions remain readable in Roster and Archive at all times.
- **Localization (`EN` / `ID`, Decision D6):** All UI copy, tooltips, tutorials, and settings support English and Bahasa Indonesia; proper nouns remain untranslated.

---

## 6. Motion & Audio Signature

- **UI Motion (`prefers-reduced-motion` + dedicated Settings toggles):** Screen transitions wipe via a pale `#CFC6F0` Crossphase seam (`320ms`); Axiom selections snap linearly (`120ms cubic-bezier(0.2, 0, 0, 1)`); Rite selections pivot rotationally (`180ms cubic-bezier(0.16, 1, 0.3, 1)`). Screen shake and hit-stop have independent Accessibility toggles in Settings. Never use `transition: all`.
- **Audio Architecture (Decision D5):** Local offline-rendered `.ogg`/`.mp3` files under `public/assets/audio/` drive BGM loops, battle SFX, UI clicks/chimes, and location ambience through WebAudio `AudioBuffer` playback, keeping the procedural synthesizer strictly as a fallback.
