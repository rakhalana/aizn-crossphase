# PRODUCT.md - Aizn Zero: Crossphase

## 1. Product Essence

**Aizn Zero: Crossphase** is a 4v4 anime tactical turn-based RPG built for desktop web, mobile Landscape browsers, and Capacitor native wrappers. Players direct an ensemble squad drawn from two rival institutions across a fractured coastal metropolis:

- **Axiom Directorate (Science & Projection):** Computes boundary equations to rewrite future trajectories (`Vector Lock`).
- **Crimson Rite (Liturgy & Memory):** Anchors historical structure with red mineral salt and bronze seals (`Rite Sigil`).
- **Crossphase:** When a Skill or Ultimate from one discipline strikes a target marked by the opposing discipline, future projection collides with anchored memory to trigger **Crossphase: Fracture** or **Crossphase: Collapse**.

All canonical UI terms, domain labels (`Kinetic / Flux / Arcane`), and stage names are locked in [docs/GLOSSARY.md](./docs/GLOSSARY.md).

## 2. Target Audience & Content Release Scope

- **Primary Audience:** Tactical turn-based RPG players who enjoy turn-order manipulation, Stagger breaks, Crossphase combo setups, and distinct ensemble characters without gacha monetization or stamina gates.
- **Active Playable Scope (Content Gate, M0-M2):**
  - **4 Starter Heroes (Kaelen, Sera, Lyra, Dante):** Only characters built to the verified **Blocky-Contoured Stylized v2.4 Standard** (`docs/08-overhaul/06-character-standard-v24.md`) are exposed to players.
  - **Stage 1 (`Axiom Yard`) + Interactive Tutorial (`T0`):** Single polished vertical slice (*Golden Stage*) before expanding to further districts.
  - **Permanent Hero Progression (M1+):** Hero Level via battle XP, Level Cap breakthroughs via Shards, Skill Tuning (A/B), Stat Focus (`Speed / Attack / Resist`), and Ultimate Overdrive. Zero gacha, zero stamina.
- **Gated Roadmap Content (Hidden via `src/config/contentGate.ts` until assets reach `final` status):**
  - **Act I Completion (M3):** Stages 2-3 (`Mag-Rail Conduit 09`, `Salt-Rune Vault` with Boss Malakor), Surge Cards UI, Challenge Mode.
  - **Act II & Roster Expansion (M4):** Stages 4-6, Full Free Battle, and 4 additional heroes (`Malakor`, `Isolde` retroactive for Stage 1 clears, `Renji`, `Mira`).
  - **Act III, Full Roster, & Endgame (M5):** Stages 7-8 (`Twin Theorem Collider Bridge`, `Meridian Sanctum`), final 2 heroes (`Vespera`, `Noel`), Team Bonus UI, **Local 4v4 Draft** (10/10 final heroes), and Anomaly Trial.

## 3. Revised Design Pillars (v4 - Locked Decisions D1-D8 + Character Standard v2.4)

1. **A Living, Rule-Bound World:** Every released stage is a stylized, rule-bound district of New Meridian verified side-by-side against its keypaint (`G-Visual`), with unified location naming across all screens.
2. **Memorable Individuals Under One Stylized Craft Standard (D5):** Every released hero uses the verified **Blocky-Contoured Stylized 3D Rig** (`<= 12` draw calls, sculpted layered attire, articulated gripping hands, 8-expression UV face atlas, `>= 6` keyframed `AnimationMixer` clips with `0.05s` boot-sole grounding) and ships a complete **5-asset 3D-studio art kit** (RGBA Splash Art + BG/FG, 6-frame animated Ultimate Cut-In sheet, tight `64x64`-verified HUD portrait, half-body Party Card bust, and zero-occlusion enemy turn-order icons). Zero unmodified VRoid base models and zero 2D AI overrides.
3. **Readable Outcomes With Numbers On by Default (D1):** Combat displays clear numerical telemetry (`HP`, `AV`, damage numbers, cumulative multi-hit totals, Stagger values) by default alongside visual previews (ghost HP preview, Stagger reduction, `Crossphase!` highlight, Strong/Weak icons). Players who prefer minimal numbers can switch to **Compact** mode in Settings.
4. **Living 3D Cutscenes & Expressive Cinema Framing (D7):** Story scenes run in 3D sets using establishing, two-shot, and close-up framing so facial expressions, eye gaze, and blinking remain readable, paired with a faction nameplate above the dialogue box. Regular Skills keep one continuous gameplay camera with heavy impact feel (`0.08s` hit-stop, 3D muzzle/impact VFX, recoil, enemy stagger), while Ultimates execute a 2-phase sequence (6-frame breakout Cut-In + eye-anchored zoom-lock -> 3D mechanical gesture, Domain Shift, impact frame, and cumulative damage roll) with `0` DOM buttons during cinema.
5. **High-Framerate Stylized 3D Within Strict Budgets:** Procedural contoured `SkinnedMesh` humanoid rigs (`<= 12 DC`, Kaelen verified at `10 DC`), optimized `.glb` mechanical constructs, shared cel-shading (`AnimeToonMaterial`), instanced stage backdrops, and real local audio files (`.wav`/`.ogg`) targeting `<= 120` draw calls and `60 FPS` on desktop plus `>= 55 FPS` (`<= 70 DC`) on mobile landscape (`844x390`).
6. **Tangible Permanent Progression (D4):** Players feel their squad grow stronger across sessions through XP, Level Caps, Tuning, Focus, and Overdrive, funded by playing rather than gacha or stamina.
7. **Staged Terminology & Accessibility (D6):** Mechanics are introduced progressively (`<= 16` core terms across Act I) with English and Bahasa Indonesia localization, colorblind domain shapes, dedicated flash-reduction (`Kurangi Kilatan`) and `Reduced FX` toggles, and mobile-first ergonomics (`>= 44x44px` touch targets, zero HUD overlap on faces).

## 4. Hard Technical & Production Boundaries

- **Pure Deterministic Engine (`src/engine/`):** Remains independent of React and Three.js with unit tests and 50-seed soak tests.
- **Offline First & Zero-Budget Local Pipeline:** All fonts (`.woff2`), 3D rigs/constructs, animations, 3D-rendered studio art assets, and audio ship locally under `public/` and `src/` with zero external CDN requests.
- **Honest Release Gates:** No stage, hero, or mode may be un-gated until it passes **G-Visual**, **G-Playtest**, **G-Perf**, and **G-Content** (zero visible placeholders).
