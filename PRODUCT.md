# PRODUCT.md - Aizn Zero: Crossphase

## 1. Product Essence

**Aizn Zero: Crossphase** is a 4v4 anime tactical turn-based RPG built for desktop web, mobile Landscape browsers, and Capacitor native wrappers. Players direct an ensemble squad drawn from two rival institutions across a fractured coastal metropolis:

- **Axiom Directorate (Science & Projection):** Computes boundary equations to rewrite future trajectories (`Vector Lock`).
- **Crimson Rite (Liturgy & Memory):** Anchors historical structure with red mineral salt and bronze seals (`Rite Sigil`).
- **Crossphase:** When a Skill or Ultimate from one discipline strikes a target marked by the opposing discipline, future projection collides with anchored memory to trigger **Crossphase: Fracture** or **Crossphase: Collapse**.

All canonical UI terms, domain labels (`Kinetic / Flux / Arcane`), and stage names are locked in [docs/GLOSSARY.md](./docs/GLOSSARY.md).

## 2. Target Audience & Content Release Scope

- **Primary Audience:** Tactical turn-based RPG players who enjoy turn-order manipulation, Stagger breaks, Crossphase combo setups, and distinct ensemble characters without gacha monetization or stamina gates.
- **Active Playable Scope (Content Gate, Phase 0-4):**
  - **4 Starter Heroes (Kaelen, Sera, Lyra, Dante):** Only characters with dedicated 3D rigs are exposed to players.
  - **Stage 1 (`Axiom Yard`) + Interactive Tutorial (`T0`, Phase 2):** Single polished vertical slice before expanding to further districts.
  - **Permanent Hero Progression (Phase 1+):** Hero Level via battle XP, Level Cap breakthroughs via Shards, Skill Tuning (A/B), Stat Focus (`Speed / Attack / Resist`), and Ultimate Overdrive. Zero gacha, zero stamina.
- **Gated Roadmap Content (Hidden via `src/config/contentGate.ts` until assets reach `final` status):**
  - **Act I Completion (Phase 5):** Stages 2-3 (`Mag-Rail Conduit 09`, `Salt-Rune Vault` with Boss Malakor), Surge Cards UI, Challenge Mode.
  - **Act II & Roster Expansion (Phase 6):** Stages 4-6, Full Free Battle, and 4 additional heroes (`Malakor`, `Isolde` retroactive for Stage 1 clears, `Renji`, `Mira`).
  - **Act III, Full Roster, & Endgame (Phase 7):** Stages 7-8 (`Twin Theorem Collider Bridge`, `Meridian Sanctum`), final 2 heroes (`Vespera`, `Noel`), Team Bonus UI, **Local 4v4 Draft** (10/10 final heroes), and Anomaly Trial.

## 3. Revised Design Pillars (v3 - Locked Decisions D1-D8)

1. **A Living, Rule-Bound World:** Every released stage is a painted, rule-bound district of New Meridian verified side-by-side against its keypaint (`G-Visual`), with unified location naming across all screens.
2. **Memorable Individuals Over Stat Blocks:** Every released hero has a custom 3-layer outfit (no unmodified base uniforms), distinct non-A-pose idles, keyframed combat clips, and 2D splash/bust art.
3. **Readable Outcomes With Numbers On by Default (D1):** Combat displays clear numerical telemetry (`HP`, `AV`, damage numbers, Stagger values) by default alongside visual previews (ghost HP preview, Stagger reduction, `Crossphase!` highlight, Strong/Weak icons). Players who prefer minimal numbers can switch to **Compact** mode in Settings.
4. **Living 3D Cutscenes With Readable Framing (D7):** Story scenes run in 3D sets using close-up, over-the-shoulder, and two-shot framing so facial expressions and lip-sync remain visible, paired with a faction nameplate above the dialogue box. Battle HUD and turn order use crisp 2D bust portraits.
5. **Authentic Stylized 3D Anime Craft Within Performance Budgets:** Custom Blender/VRM rigs with keyframed `AnimationMixer` motion, cel shading, painted environment atlases, and real audio files (`.ogg`/`.mp3`) targeting `<= 120` draw calls, `60 FPS` on integrated laptop GPUs, and `>= 30 FPS` on target mobile devices.
6. **Tangible Permanent Progression (D4):** Players feel their squad grow stronger across sessions through XP, Level Caps, Tuning, Focus, and Overdrive, funded by playing rather than gacha or stamina.
7. **Staged Terminology & Accessibility (D6):** Mechanics are introduced progressively (`<= 16` core terms across Act I) with English and Bahasa Indonesia localization, colorblind domain shapes, and mobile-first ergonomics (`>= 44x44px` touch targets, zero HUD overlap on faces).

## 4. Hard Technical & Production Boundaries

- **Pure Deterministic Engine (`src/engine/`):** Remains independent of React and Three.js with unit tests and 50-seed soak tests.
- **Offline First & Zero-Budget Local Pipeline:** All fonts (`.woff2`), 3D models, animations, painted textures, 2D art, and audio ship locally under `public/` with zero external CDN requests.
- **Honest Release Gates:** No stage, hero, or mode may be un-gated until it passes **G-Visual**, **G-Playtest**, **G-Perf**, and **G-Content** (zero visible placeholders).
