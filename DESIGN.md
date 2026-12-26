# DESIGN.md - Aizn Zero: Crossphase Visual System

## 1. Visual Thesis: "Two Dialects, One Fractured City"

Every interface surface, 3D model, environment, and effect expresses the collision between **two ways of seeing time**:

- **Axiom Dialect (Projects the Future):** Porcelain (`#E9E7DF`), graphite (`#262A2E`), `1px` hairlines, vernier registration marks, dotted trajectory lines, crisp rectangular precision, straight linear UI motion.
- **Rite Dialect (Anchors the Past):** Indigo ink (`#1B1830`), oxblood wool (`#6B1F2E`), antique bronze (`#B08A4A`), warm vellum (`#EFE8DA`), concentric seals, fabric edges, lingering ash and ink stains, rotational UI motion.
- **Crossphase Seam (Point of Contact):** Pale lavender-white (`#CFC6F0` to `#F4F0E8`) reserved strictly for screen transitions, Cross-Phase reactions, and Ultimate triggers.

### Surface Mode Selection per Screen
- **Title Screen:** *Experience* (full-bleed 3D living key art at Pylon 3 dusk; typography-led vertical navigation, zero dashboard chrome).
- **Stage Select (Zero-Meridian Map):** *Experience + Operate* (illustrated city map with 8 linked nodes and one contextual side briefing sheet).
- **Seam Safehouse (Pre-Battle Prep):** *Experience + Operate* (3D depot interior where camera moves to the selected character's personal corner; maximum 3 visible decisions).
- **Battle HUD:** *Operate (High-Clarity Tactical)* (uncluttered peripheral rings, horizontal turn ribbon, circular action dials, abacus-bead SP rail).
- **Cutscenes:** *Experience (Cinema 2.35:1)* (3D blocking + bottom scrim subtitle only; zero portrait cards or dialog boxes).
- **Codex Dossier:** *Read* (editorial porcelain/vellum character sheet with 3D turntable and opt-in full numbers).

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
| `--domain-phase` | `#2FA39A` | Phase icon/VFX fill (`#1B6B64` on porcelain, `5.09:1`) |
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
- **Single-Weight Custom SVG Iconography:** All Domain (`Kinetic` 3 converging chevrons, `Phase` 2 offset circles, `Arcane` spoked halo), Role, Status, and Shard icons share one unified vector stroke grid. Zero emojis, zero sparkles, zero decorative pill floods, zero `// code-comment` UI strings.

---

## 5. Three-Tier Player Information Policy (`REQ-INFO`)

- **Tier 1 (Always Visible):** Numberless HP bars, abacus-bead SP rail, circular Ultimate energy ring (clicks with seal stamp when full), status icons with turn counters, Strong/Weak domain arrows, floating combat damage numbers, skill names, 3-pip character summaries (*Guard / Power / Tempo*), and illustrated Field Modules (*Choose 2 of 4*).
- **Tier 2 (On Hover / Target Select):** Plain-English skill sentence, **ghost HP preview segment** directly on the target's HP bar, animated portrait shift on the turn ribbon, and Boss Channeling telegraph with break icon.
- **Tier 3 (Codex & Opt-In Toggle):** Full numerical stats (`HP`, `ATK`, `DEF`, `SPD`, `Crit%`, `EffHit`, `EffRES`, `AV`, `Est DMG`) appear in **Codex** and when the player enables **`Show combat numbers`** in Settings (default **OFF**, persisted in `saveStore`).

---

## 6. Motion & Audio Signature

- **UI Motion (`prefers-reduced-motion` respected):** Screen transitions wipe via a pale `#CFC6F0` Crossphase seam (`320ms`); Axiom selections snap along straight lines (`120ms cubic-bezier(0.2, 0, 0, 1)`); Rite selections pivot/stamp rotationally (`180ms cubic-bezier(0.16, 1, 0.3, 1)`). Never use `transition: all`.
- **UI Audio:** Axiom controls trigger crisp dry mechanical clicks; Rite controls trigger short muted bronze bell chimes or parchment brush ticks; Cross-Phase transitions layer both.
