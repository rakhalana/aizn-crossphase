# PRODUCT.md - Aizn Zero: Crossphase

## 1. Product Essence

**Aizn Zero: Crossphase** is a 4v4 anime tactical turn-based RPG built for desktop web, mobile Landscape browsers, and Capacitor native wrappers. Players direct an ensemble squad drawn from two rival institutions across a fractured coastal metropolis:

- **Axiom Directorate (Science & Projection):** Computes boundary equations to rewrite future trajectories (`Vector Lock`).
- **Crimson Rite (Liturgy & Memory):** Anchors historical structure with red mineral salt and bronze seals (`Rite Sigil`).
- **Crossphase:** When both disciplines strike the same target, future projection collides with anchored memory, triggering **Phase Fracture** or **Resonant Collapse**.

## 2. Target Audience & Modes

- **Primary Audience:** Tactical turn-based RPG players who enjoy turn-order manipulation, combo setups, and distinct ensemble characters without bloated gacha monetization or slow spreadsheet menus.
- **Campaign (vs AI, 8 Stages):** Authored 1-to-2 wave encounters against dedicated Choir enemies, mid-boss elites, and 3 multi-mechanic bosses. Unlocks 6 additional playable characters organically across Stages 1-6 plus Shards for early recruitment.
- **Local 4v4 Draft:** Single-device competitive Snake Draft (`1 Ban + 1-2-2-2-1 Pick`) with all 10 heroes unlocked at standardized stats.
- **Quick Battle & Character Codex:** Instant 4v4 skirmish and an archival dossier where players inspect 3D character models, lore, and detailed combat numbers.

## 3. Revised Design Pillars (Overhaul v2)

1. **A Living, Rule-Bound World:** Every stage is a specific district of New Meridian at a motivated time of day, grounded in three depth layers and visible civic stakes.
2. **Memorable Individuals Over Stat Blocks:** All 10 heroes differ in silhouette, height (`163-188 cm`), color distance (`CIEDE2000 >= 16`), acting habits, and carry one physical motif from the opposing faction.
3. **Readable Outcomes (Replaces Legacy Pillar C):** Players always know what an action will cause **without reading raw math**. Combat defaults to visual outcomes (ghost HP preview bars, Strong/Weak arrows, animated turn-ribbon shifts, 3-pip summary bars, and illustrated Field Modules). Raw combat statistics (`HP`, `ATK`, `DEF`, `SPD`, `AV`, `Crit%`, `Est DMG`) live in the **Codex** and behind an opt-in Settings toggle (`Show combat numbers`, default **OFF**).
4. **Living 3D Cutscenes:** Story scenes happen in location-specific 3D sets with natural conversational blocking, facial expressions, vowel lip-sync, eye look-at, listener reactions, and 2.35:1 cinema framing with zero duplicate 2D portrait cards.
5. **Authentic Stylized 3D Anime Craft at 60 FPS:** True `.vrm`/`.glb` humanoid rigs (hybrid VRoid + Blender pipeline), light-driven cel shading, SkinnedMesh clip-space outlines, painted modular environments, and textured toon VFX running at `60 FPS` on integrated laptop GPUs and offline Capacitor builds.

## 4. Hard Technical & Production Boundaries

- **Pure Deterministic Engine (`src/engine/`):** Remains untouched by UI or Three.js dependencies. All visual, cutscene, and information-tier changes live strictly in presentation layers.
- **Offline First:** All web fonts (`.woff2`), 3D models, textures, and audio ship locally inside `public/` with zero external CDN requests.
- **Language:** Full English, rewritten in crisp, natural, active prose free of developer telemetry or banned explicit fantasy terms.
- **Quality Gates:** Production overhaul executes strictly through **GATE A** (Visual Compendium + validated `.vrm` models) and **GATE B** (Stage 1 Vertical Slice verification) before scaling across all 10 heroes and 8 stages.
