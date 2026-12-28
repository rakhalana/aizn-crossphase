# Technical Direction & Production Roadmap

This document translates the audited codebase, the verified **Kaelen Blocky v2.4 Reference Prototype**, and the locked design decisions (`DEC-001`..`DEC-017`, `D1`..`D8`) into a concrete technical architecture and milestone roadmap.

> Full Indonesian Master Plan v2 (status matrix, risk log, and detailed M0-M5 breakdown): [07-master-plan-v2.md](../08-overhaul/07-master-plan-v2.md).

---

## 1. Layered Architecture & Dependency Policy

We preserve the strict 5-layer separation (`src/data` -> `src/engine` -> `src/app` -> `src/scene` + `src/audio` + `src/ui`). `src/engine/` remains **100% pure TypeScript**, deterministic, and free of Three.js/DOM/browser dependencies so unit tests and future online rooms share one source of truth.

### Updated Dependency Policy (Post-v2.4 Decision `D5`)
- **Playable Heroes & Humanoid Enemies:** Built using our in-house **Shared Blocky-Contoured Stylized Rig Kit (`src/scene/rig/`)** on standard Three.js `SkinnedMesh` + UV Canvas 8-expression atlas. **VRoid `.vrm` and `@pixiv/three-vrm` are retired for heroes** (removed from the production bundle once all 4 starter heroes migrate in Milestone `M2`, eliminating VRM runtime overhead and VRoid visual identity issues).
- **Mechanical Constructs & Bosses:** Standard Three.js `GLTFLoader` loading optimized `.glb` hard-surface meshes (`<= 3,200` tris, `1024px/512px` WebP atlases).
- **Dev/Build Tooling (Zero Runtime Cost):** `@gltf-transform/cli`, `@gltf-transform/core`, `@gltf-transform/functions`, `sharp` (for `.glb` construct optimization), `scripts/palette-lint.mjs` (WCAG + Tailwind guard), and headless Playwright/Chromium studio capture scripts (`tools/capture-studio.mjs` for deterministic 5-asset 2D PNG generation).

---

## 2. Core Technical Architecture Map

```text
aizntbase/
├── public/
│   ├── fonts/                   # Local WOFF2: Marcellus, Barlow Semi Condensed, IBM Plex Mono
│   └── assets/
│       ├── studio/              # Per-hero 5-asset 2D PNG kits (splash_cutout, splash_bg, ult_cutin_frames, hud_portrait, party_bust) + enemy portraits
│       ├── models/              # Optimized hard-surface .glb mechanical constructs & bosses
│       └── audio/               # Local BGM (.ogg) + per-hero/combat SFX (.wav/.ogg)
├── scripts/
│   ├── palette-lint.mjs         # Automated palette.json / WCAG / Tailwind ban linter
│   └── optimize-models.mjs      # gltf-transform decimation for mechanical .glb constructs
└── src/
    ├── data/                    # Characters, enemies, stages, upgrades, dialogues, anomalyTrials, i18n
    ├── engine/                  # Pure deterministic AV battle engine, reactions, Overload/Strain, Channeling, progression math
    ├── app/                     # BattleCoordinator (multi-hit visual splitter, cumulative damage stream, camera/audio hooks)
    ├── scene/
    │   ├── rig/                 # Shared 32-bone Blocky-Contoured Stylized Rig Kit, UV 8-expr face atlas, clip grounding guard
    │   ├── heroes/              # Per-hero assemblies (Kaelen promoted from src/proto/, then Sera, Lyra, Dante, + 6 unlockables)
    │   ├── AnimeToonMaterial.ts # 3-band warm-skin toon shader + faction Fresnel rim + toggleable outline
    │   ├── StageBackdropBuilder.ts # InstancedMesh C0/C0b/C1 + Rite + Rift environments
    │   ├── CameraRig.ts         # OTS, Support, Overview, Cutscene Close-Up, Skill 1-Cam, Ultimate Domain Shift
    │   └── VfxManager.ts        # Pooled 5-archetype VFX + muzzle flash + 2-frame impact frame
    ├── audio/
    │   └── SoundEngine.ts       # Local WAV/OGG sample player + BGM ducking + UI dialect foley
    └── ui/
        ├── screens/             # Title, Zero-Meridian Map, Seam Safehouse, BattleScreen (HUD v2.4), Codex, AnomalyTrial, LocalDraft
        └── components/          # SlantedTurnOrder, PartyCardPopout, UltimateCutIn (4-layer breakout), DialogueOverlay, SettingsDrawer
```

---

## 3. Technical Gap Closure Status

| Area | Legacy State | Authoritative Target & Status |
| :--- | :--- | :--- |
| **Combat Engine Core (`src/engine/`)** | Deterministic AV/SP/Reactions + 47 passing tests | **Solid foundation.** Extend in `M1` with Hero Level/Progression, Auto-Battle AI, Tutorial T0 hooks, and Save v3 migration. |
| **Hero Visuals & Rig (`src/scene/`)** | Recolored VRoid `.vrm` + procedural `sin()` arms (`509` DC) | **Standard locked (`v2.4`).** Kaelen Blocky v2.4 verified at `10` DC, `60 FPS avg` mobile, 8 UV expressions, 6 grounded clips, 5 studio PNGs (`src/proto/`). Extract Shared Rig Kit and migrate full roster in `M2`–`M3`. |
| **Skill vs. Ultimate Cinema** | Repetitive multi-cut Skill; flat static Ultimate | **Standard locked (`v2.4`).** Skill strictly 1 gameplay camera + `0.08s` hit-stop + 3D muzzle flash + recoil + stagger. Ultimate = 4-layer 6-frame breakout Cut-In + `196px` reticle + `0.05s` pause + `2.95x` zoom + `Kurangi Kilatan` + Domain Shift + cumulative rolling Total Damage. |
| **Battle HUD & Meta UI (`src/ui/`)** | Numbers default OFF, horizontal no-AV ribbon, web-dashboard Map/Codex | **Standard locked (`v2.4`).** Slanted vertical Turn Order (active larger, AV ON by default, 0% enemy weapon occlusion), Party Card half-body pop-out + thin HP bar + glowing circular Ult button, Codex hero splash layout, Map & Safehouse polish (`M1`–`M3`). |
| **Audio (`src/audio/`)** | 100% Web Audio oscillator synth, `0` audio files | **Proven in v2.4 (`8` local `.wav` cues).** Expand to full BGM stems + combat/UI foley library in `M2`–`M4`. |
| **Performance & Bundle** | `509-514` DC in old C1 slice; unsplit main bundle | **Target `<= 70` idle DC / `>= 55 FPS` mobile (`60 FPS` verified in v2.4).** Retire `@pixiv/three-vrm` after hero migration and split `three` / `audio` / `codex` chunks (`M2`–`M5`). |

---

## 4. Aligned Production Roadmap (`M0` -> `M5`)

1. **M0 — Foundation & Visual Pivot (COMPLETED):**
   - `M0-01`..`M0-05` delivered (`9a5e667`, `f8ba2c5`, `4cdfb1b`): palette lint (`0` Tailwind violations, `15/15` WCAG), local WOFF2 fonts, core tests.
   - **Kaelen Blocky v2.4 Reference Prototype (`?proto=blocky`) COMPLETED & APPROVED:** Verified `10` DC, `60 FPS avg` mobile, `47/47` tests, 4 visual proof sheets, 2 MP4 recordings.
   - **M0.5 Documentation Lock (CURRENT):** Single source of truth across `PRODUCT.md`, `DESIGN.md`, `06-character-standard-v24.md`, `03-requirements.md`, `04-model-pipeline.md`, `traceability-matrix.md`, `docs/06-*`, `docs/07-*`, starter recipes, and `07-master-plan-v2.md`.
2. **M1 — Combat Systems, Progression, Battle HUD v2.4 & UX Core:**
   - Implement Battle HUD v2.4 in main `BattleScreen.tsx` (Slanted Turn Order, Party Card pop-out + circular glowing Ult button, cumulative damage counter, `Show combat numbers: ON` default, `Auto-Battle`, `1x/2x`).
   - Add `Kurangi Kilatan` & `Reduced FX` settings, Stage 1 Tutorial `T0`, hero progression/leveling + Save `v3`, and `i18n` (`EN` / `ID`).
3. **M2 — Golden Stage 1 (`Axiom Calibration Yard` Vertical Slice at v2.4 Quality):**
   - Extract Shared 32-Bone Blocky Rig Kit (`src/scene/rig/`) from `src/proto/` and promote **Kaelen** into production `src/scene/heroes/`.
   - Build **Sera**, **Lyra**, **Dante**, and **Choir Stigmatist** to full v2.4 standard (rig, 8 UV expressions, 6 grounded clips, 5 studio 2D assets, 1-cam Skill, 2-phase Ultimate, local SFX) + verify `enemy_rail_hound.glb` head-only portrait.
   - Retire `@pixiv/three-vrm` hero loader; upgrade `C1` Axiom Yard backdrop to match Keypaint `C1` (`<= 70` DC, `>= 55 FPS` mobile); upgrade Stage 1 Cutscene to close-up/OTS camera (`2.0m-3.2m`); integrate Stage 1 BGM & UI foley.
   - **Hard Visual Gate (Gate B-v2):** Side-by-side comparison vs. Keypaint `C1` & Kaelen v2.4 standard + external 3-5 player playtest.
4. **M3 — Meta UI Overhaul (Title `C0`, World Map, Seam Safehouse `C0b`, Codex):**
   - Replace web-dashboard layouts with illustrated Zero-Meridian Map, hero-first Codex (`splash_cutout` + `splash_bg`), upgraded Safehouse camera & visual module impact, and posed 4-hero Title diorama.
5. **M4 — Full Roster & 8-Stage Campaign Expansion:**
   - Scale remaining 6 playable heroes (`Mira`, `Isolde`, `Renji`, `Malakor`, `Vespera`, `Noel`), remaining enemy archetypes/3 mechanical bosses, Rite Cathedral & Zero-Meridian Rift backdrops, Stages 2-8 dialogues/encounters, and Anomaly Trial.
6. **M5 — Performance Sweep, QA Release Gate & Mobile/Web Packaging:**
   - Code-splitting, asset compression audit, mobile Capacitor (`844x390`) touch/haptic/FPS verification (`>= 55 FPS`), full regression test suite, and release candidate sign-off.
7. **Post-MVP (Deferred — `DEC-012`):** Authoritative WebSocket Online Private Rooms reusing `src/engine/`.

Related documents:
- Master documentation index: [README.md](../README.md)
- Detailed Indonesian Master Plan v2: [07-master-plan-v2.md](../08-overhaul/07-master-plan-v2.md)
- Character Standard v2.4: [06-character-standard-v24.md](../08-overhaul/06-character-standard-v24.md)
