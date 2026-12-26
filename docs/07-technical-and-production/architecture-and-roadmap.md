# Technical Direction & Production Roadmap

This document translates the audited codebase findings and approved creative/3D specifications into a concrete technical architecture and dependency-ordered production plan.

---

## 1. Architecture Evaluation & Technical Gap Analysis

The existing 5-layer separation (`src/data` -> `src/engine` -> `src/app` -> `src/scene` + `src/audio` + `src/ui`) is clean, testable, and Online-Room ready. **We preserve the layered architecture and `src/engine/` purity rule while upgrading specific modules.**

### Approved Dependency Policy
To support genuine `.vrm` / `.glb` anime characters and offline texture/mesh compression without bloating the runtime bundle:
- **Runtime Dependency Added:** `@pixiv/three-vrm` (lightweight official Three.js VRM humanoid/expression bridge; tree-shaken into the `vendor-three` chunk) alongside Three.js's built-in `GLTFLoader`.
- **Dev/Build Dependencies Added (Zero Runtime Bundle Cost):** `@gltf-transform/cli`, `@gltf-transform/core`, `@gltf-transform/functions`, and `sharp` (used strictly by `scripts/optimize-models.mjs` to decimate meshes and generate `1024px` / `512px` WebP atlases).

### Technical Gap Matrix (Codebase Audit -> Target Solution)

| Gap ID | Current Implementation | Identified Problem | Proposed Technical Solution | Affected Files | Priority |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **GAP-01** | `battleEngine.ts` calls `getCharacterById` for both teams; `stages.ts` uses playable IDs. | Cannot spawn dedicated enemy constructs or mechanical bosses without adding them to playable Codex/Draft. | Create `CombatantDefinition` base interface shared by `CharacterDefinition` (`characters.ts`) and `EnemyDefinition` (`enemies.ts`); expose `getCombatantById(id)`. | `src/engine/types.ts`, `src/data/enemies.ts`, `src/data/stages.ts`, `src/engine/battleEngine.ts` | **P0** |
| **GAP-02** | `'channeling'` exists in `StatusKind` (`types.ts:33`) with no active skills or break events. | Boss encounters lack telegraphed turn-cutting puzzles. | Add `channelSpec` to `SkillDefinition`, `CHANNEL_STARTED` / `CHANNEL_BROKEN` to `BattleEvent`, and break checks (`hard_cc`, `shield_break`, `cross_phase`) in `resolver.ts` & `battleEngine.ts`. | `src/engine/types.ts`, `src/engine/resolver.ts`, `src/engine/battleEngine.ts`, `src/engine/ai.ts` | **P0** |
| **GAP-03** | `previewAction` skips resetting `simActor.currentAV` unless `skillSelfAvAdvancePct` is set (`AUD-01`), and locks Ultimates to `Taunt` (`AUD-02`). | Timeline Ghost rank shifts off by 1 on normal turns; Ultimates cannot snipe backline channelers. | Reset `simActor.currentAV = getBaseAV(simActor)` on non-Ultimate previews; bypass `Taunt` when `actionKind === 'ultimate'`. | `src/engine/resolver.ts`, `src/engine/__tests__/combatEngine.test.ts` | **P0** |
| **GAP-04** | `CharacterDefinition` lacks passive traits; mono-faction resonances fall behind mixed reactions (`BAL-04`). | Characters feel similar on basic turns; mono-squads lack late-wave scaling. | Add declarative `passiveId` hooks for all 10 characters and mono-resonance scaling riders in `resolver.ts`. | `src/data/characters.ts`, `src/engine/resolver.ts`, `src/engine/battleEngine.ts` | **P1** |
| **GAP-05** | `StandeeUnit.ts` + `PortraitGenerator.ts` render Canvas2D polygon ID cards on flat planes. | Breaks anime immersion ("overnight school project" look). | Build `AnimeActorUnit.ts`, `ModelAssetLoader.ts` (`.vrm/.glb` cache + quality texture switcher), `AnimeToonMaterial.ts` (3-band warm ramp + rim + toggleable outline), and weapon bone attachments. | `src/scene/AnimeActorUnit.ts`, `src/scene/AnimeToonMaterial.ts`, `src/scene/ModelAssetLoader.ts`, `src/scene/AvatarRenderer.ts` | **P0** |
| **GAP-06** | `ArenaScene.ts` renders an empty box in black fog; `CameraRig.ts` stays at `(0, 5.15, 9.55)`. | Zero world depth and tabletop board-game camera feel. | Build `StageBackdropBuilder.ts` (`InstancedMesh` Axiom/Rite/Rift setpieces + gradient sky dome) and 5-mode HSR over-the-shoulder `CameraRig.ts`. | `src/scene/ArenaScene.ts`, `src/scene/StageBackdropBuilder.ts`, `src/scene/CameraRig.ts` | **P0** |
| **GAP-07** | `VfxManager.ts` fires identical octahedrons; `BattleCoordinator.ts` shows 1 damage popup per target. | Repetitive combat animations across all 10 characters. | Implement 5 `vfxArchetype` choreographies (rail-beam + 45ms impact frame, melee sprint + slash ribbon, blink clones, floor mandala eruption, sanctuary dome) + multi-hit visual damage splitter. | `src/scene/VfxManager.ts`, `src/app/BattleCoordinator.ts` | **P1** |
| **GAP-08** | Rectangular dashboard UI, 3-click Confirm form, tiny Ultimate pill, no story overlay, silent BGM. | Slow combat input, zero story delivery, flat audiovisual excitement. | Build Angled Anime HUD (`Chakra Petch` + `Plus Jakarta Sans`), direct-tap/double-tap controls, Full-Screen Diagonal Ultimate Cut-In, `DialogueOverlay.tsx` (`src/data/dialogues.ts`), live 3D Title backdrop, and `MusicDirector` + 3-layer SFX. | `src/index.css`, `src/data/dialogues.ts`, `src/ui/**`, `src/audio/SoundEngine.ts` | **P1** |
| **GAP-09** | `battleEngine.ts` permits pure `4-0` player squads and treats all mixed squads identically (`cross_phase`); `draftEngine.ts` has no faction-mix guard. | Lacks distinct tactical identity across `3A+1R`, `2A+2R`, and `1A+3R` decks and lets minority primers starve. | Enforce `>= 1 Axiom` & `>= 1 Rite` for player squads, implement 3 Ratio-Based Cross-Phase Resonances (`cross_phase_axiom`, `cross_phase_balanced`, `cross_phase_rite`), and add deadlock-free faction guard in `draftEngine.ts`. | `src/engine/types.ts`, `src/engine/battleEngine.ts`, `src/engine/resolver.ts`, `src/engine/draftEngine.ts` | **P0** |
| **GAP-10** | Campaign starts with only 4 characters (`Kaelen`, `Sera`, `Lyra`, `Dante`). | Players cannot test `3-1` or `1-3` ratios or role swaps in Stage 1. | Expand starter roster to 6 characters (`Kaelen`, `Sera`, `Mira` + `Lyra`, `Dante`, `Isolde`), adjust Stage 1/4 Shard caches, and migrate `saveStore.ts` cleanly for existing saves. | `src/data/characters.ts`, `src/data/stages.ts`, `src/storage/saveStore.ts` | **P0** |
| **GAP-11** | No `Overload` or `Strain` (`Neural Burn` / `Salt Calcification`) mechanic; `Guard` offers minimal tactical incentive over `Basic`. | Lore physiological costs have no gameplay expression and `Guard` is rarely chosen. | Implement `Overload` command flag (`0 SP` cast or `>= 1 SP` boost), 2-tier non-cleansable `Strain` + Backlash `Stun`, `Guard` reset + 1-turn natural decay, and 2 Overload Surge Cards (Campaign & Anomaly Trial only; off in `local_draft`). | `src/engine/types.ts`, `src/engine/battleEngine.ts`, `src/engine/resolver.ts`, `src/data/upgrades.ts`, `src/ui/screens/BattleScreen.tsx` | **P0** |
| **GAP-12** | `PreBattlePrepScreen.tsx` shows enemy names only, lacks Slot Reorder and Squad Presets. | Players lack structured Recon to craft enemy counter decks and cannot save favorite compositions. | Add per-wave Enemy Recon (Domains, threat tags, Break rules), tap-to-swap Slot Reorder (`1-4`), mandatory faction-mix deploy validation, and 3 persisted Squad Presets. | `src/data/enemies.ts`, `src/storage/saveStore.ts`, `src/ui/screens/PreBattlePrepScreen.tsx` | **P1** |
| **GAP-13** | No post-Campaign endgame deck-testing mode. | Once Stage 8 is cleared, players lack escalated multi-modifier encounters for testing `3-1`, `2-2`, and `1-3` builds. | Add post-Campaign **`Anomaly Trial / Boss Rush`** (`src/data/anomalyTrials.ts` + floor modifier hooks in `battleEngine.ts` + Trial selector/prep loop in `App.tsx`) with free between-floor deck/AP reconfiguration and full HP/Energy reset. | `src/data/anomalyTrials.ts`, `src/engine/battleEngine.ts`, `src/storage/saveStore.ts`, `src/ui/screens/AnomalyTrialScreen.tsx`, `src/App.tsx` | **P1** |

---

## 2. Target Folder Additions (Incremental, Zero Destructive Rewrite)

```text
aizntbase/
├── public/
│   └── assets/
│       ├── models/              # Optimized .glb / .vrm characters, constructs, weapons & shared anims
│       ├── textures/            # Shared 128x16 shadow-ramp.png & 256x256 metal-matcap.webp
│       └── avatars/             # Clean 2D anime bust/head crops (zero card text frames)
├── scripts/
│   └── optimize-models.mjs      # gltf-transform mesh decimation + 1024px/512px WebP atlas generator
└── src/
    ├── data/
    │   ├── enemies.ts           # NEW: 6 enemy archetypes, 3 elites, 3 mechanical bosses + relays
    │   └── dialogues.ts         # NEW: Structured pre/mid/post stage dialogue & mid-battle banter
    ├── scene/
    │   ├── AnimeToonMaterial.ts # NEW: 3-band warm shadow ramp + face-normal bias + rim + outline
    │   ├── ModelAssetLoader.ts  # NEW: Cached GLTF/VRM loader + Standard/Low texture switcher
    │   ├── AnimeActorUnit.ts    # NEW: Replaces StandeeUnit with 3D humanoid/construct + AnimationMixer
    │   └── StageBackdropBuilder.ts # NEW: InstancedMesh Axiom, Rite & Zero-Meridian 3D worlds
    └── ui/
        └── components/
            ├── DialogueOverlay.tsx   # NEW: Typewriter story scenes with Auto / Skip over live 3D stage
            └── UltimateCutInSlash.tsx # NEW: Full-screen 16deg diagonal anime Ultimate cut-in
```

---

## 3. Dependency-Aware Production Roadmap (6 Milestones)

Development prioritizes a **verified, visually striking 3D Anime Vertical Slice (Stage 1)** before scaling content across all 8 stages, ensuring quality is proven early.

### Milestone M1: Engine Evolution, Enemy/Boss Mechanics & Balance Fixes
- **Objective:** Upgrade `src/engine/` and `src/data/` to support dedicated enemies, telegraphed `channeling` bosses, signature passives, and audit fixes while preserving 100% purity and determinism.
- **Tasks:**
  - `TASK-101` (`P0`): Implement `CombatantDefinition`, `src/data/enemies.ts` (6 archetypes, 3 elites, 3 bosses), and `getCombatantById`.
  - `TASK-102` (`P0`): Implement `channeling` start/execute/break logic (`hard_cc`, `shield_break`, `cross_phase`) and `Staggered` status in `resolver.ts` and `battleEngine.ts`.
  - `TASK-103` (`P0`): Fix `AUD-01` (`previewAction` AV reset), `AUD-02` (Ultimate `Taunt` bypass), and `AUD-04` (Stage 1-2 Surge pacing).
  - `TASK-104` (`P1`): Add 10 Signature Passives (`DEC-007`), mono-faction resonance riders (`BAL-04`), and AI interrupt scoring (`BAL-05`).
- **Dependencies:** Approved `docs/05-combat-and-enemies/`.
- **Verification & Definition of Done:** `npm run typecheck` and `vitest run` pass 100%, including new deterministic tests for all 3 Boss break conditions, timeline preview accuracy, and 50-seed AI vs AI soak balance (`< 80` turns, zero crashes).

### Milestone M2: 3D Anime Rendering Core & Shader Pipeline
- **Objective:** Build the low-end safe Three.js 3D Anime character, shader, animation, and backdrop pipeline (`src/scene/`).
- **Tasks:**
  - `TASK-201` (`P0`): Add `@pixiv/three-vrm` + `scripts/optimize-models.mjs` (`@gltf-transform`) enforcing `<= 6,500` tris and `1024px`/`512px` WebP textures.
  - `TASK-202` (`P0`): Implement `AnimeToonMaterial.ts` (3-band warm shadow ramp LUT, spherical face-normal bias, faction Fresnel rim light, hit/status uniforms, and toggleable `BackSide` outline).
  - `TASK-203` (`P0`): Implement `ModelAssetLoader.ts` and `AnimeActorUnit.ts` (humanoid VRM/GLB + mechanical construct loader, weapon bone attachment, `AnimationMixer` state machine, foot-tracked contact shadow).
  - `TASK-204` (`P0`): Implement `StageBackdropBuilder.ts` (`InstancedMesh` Axiom Yard setpieces + sky gradient) and 5-mode HSR over-the-shoulder `CameraRig.ts`.
- **Dependencies:** Milestone M1.
- **Known Risk & Mitigation:** Unoptimized raw VRoid exports have `25k+` triangles and `12+` draw calls; mitigated by gating asset ingestion through `scripts/optimize-models.mjs` and verifying `renderer.info.render.calls < 50`.
- **Verification & Definition of Done:** 8 simultaneous 3D anime actors + Axiom Yard backdrop render cleanly at `60 FPS` (`< 50` idle draw calls on `Standard`, `< 32` on `Low`) with smooth over-the-shoulder camera transitions.

### Milestone M3: Stage 1 Vertical Slice (VFX Choreography, Angled Anime HUD, Cut-In & Story)
- **Objective:** Deliver **Stage 1 (`Axiom Yard`)** as a complete, shippable-quality anime RPG showcase from Live 3D Title Screen -> Story Briefing -> 3D Tactical Battle -> Victory Recruit.
- **Tasks:**
  - `TASK-301` (`P0`): Implement the 5 `vfxArchetype` choreographies in `VfxManager.ts` & `BattleCoordinator.ts` (including 45ms B&W impact frame, melee sprint + slash ribbon, ground rune mandala, and multi-hit damage number splitting).
  - `TASK-302` (`P0`): Overhaul `index.css` (`Chakra Petch` + `Plus Jakarta Sans`, chamfer tokens), `TitleScreen.tsx` (live 3D diorama background), and `BattleScreen.tsx` (direct-tap/double-tap action diamonds, on-target `FRACTURE!` badge, clean 2D bust avatars).
  - `TASK-303` (`P1`): Build `UltimateCutInSlash.tsx` (full-screen `16deg` diagonal anime cut-in) and `DialogueOverlay.tsx` wired to Stage 1 script (`CS-01`).
  - `TASK-304` (`P1`): Upgrade `SoundEngine.ts` with `MusicDirector` battle pulse loop and 3-layer impact SFX.
- **Dependencies:** Milestone M2.
- **Acceptance Gate (User Playtest Gate):** User plays Stage 1 end-to-end and approves visual anime fidelity, texture sharpness, camera energy, HUD feel, and low-end laptop smoothness before scaling remaining assets.

### Milestone M4: Full 10-Character & Enemy/Boss 3D Roster Production
- **Objective:** Populate optimized 3D anime `.glb/.vrm` models, weapon meshes, and clean 2D avatars for all 10 playable dossiers, 6 enemy archetypes, and 3 campaign bosses.
- **Tasks:**
  - `TASK-401` (`P1`): Prepare and compress remaining 6 playable character models (`Isolde`, `Renji`, `Malakor`, `Mira`, `Vespera`, `Noel`) + signature weapon attachments matching `docs/03-character-dossiers/`.
  - `TASK-402` (`P1`): Build low-poly hard-surface `.glb` meshes for mechanical constructs/bosses (`Rail-Hound`, `Aegis-Construct`, `Effigy-Husk`, `Siege Colossus`, `Archon + Relays`) and hooded Choir humanoid variants.
  - `TASK-403` (`P1`): Build Rite Cathedral (`Stages 3, 5`) and Zero-Meridian Rift (`Stages 6, 7, 8`) `InstancedMesh` backdrop kits in `StageBackdropBuilder.ts`.
- **Dependencies:** Milestone M3 approval.
- **Verification & Definition of Done:** Every combatant ID loads its dedicated optimized 3D asset (`0` missing asset warnings, all files within triangle/VRAM budgets).

### Milestone M5: Full 8-Stage Narrative Campaign, Codex Upgrade & Polish
- **Objective:** Wire authored encounters, dialogue scripts, boss phase transitions, and save v2 features across all 8 campaign stages, Codex, Prep, and Local 4v4 Draft.
- **Tasks:**
  - `TASK-501` (`P1`): Author `src/data/stages.ts` (Stages 1-8 authored waves) and `src/data/dialogues.ts` (all stage briefings, boss phase barks, and Cross-Phase combat banter).
  - `TASK-502` (`P1`): Upgrade `CodexScreen.tsx` (live 3D rotating character viewer + Dossier biography tabs + Shard mastery unlocks), `PreBattlePrepScreen.tsx` (enemy archetype/boss channel recon + persisted AP layout), and `LocalDraftScreen.tsx` (angled anime draft board).
  - `TASK-503` (`P2`): Migrate `saveStore.ts` to `v2` (preserving existing progress cleanly) and run full Capacitor mobile Landscape & touch-target sweep.
- **Dependencies:** Milestone M4.
- **Verification & Definition of Done:** Complete playthrough from Stage 1 to Stage 8 ending epilogue + full Local 4v4 Draft match verified with `tsc --noEmit`, `vitest run`, and `vite build`.

### Milestone M5.5: Deckbuilding Freedom, Overload/Strain & Anomaly Trial (`DEC-013`..`DEC-017`)
- **Objective:** Upgrade combat and pre-battle deckbuilding so every player squad (`3A+1R`, `2A+2R`, `1A+3R`) creates distinct Cross-Phase gameplay, integrates `Overload / Strain`, supports Recon-driven counter building, and culminates in post-Campaign `Anomaly Trial / Boss Rush`.
- **Tasks:**
  - `TASK-551` (`P0`): Implement Ratio-Based Cross-Phase Resonances, mandatory `>= 1 Axiom` & `>= 1 Rite` validation, and deadlock-free `Local 4v4 Draft` faction guard (`GAP-09`).
  - `TASK-552` (`P0`): Expand starter roster to 6 characters (`Kaelen`, `Sera`, `Mira`, `Lyra`, `Dante`, `Isolde`), adjust Stage 1/4 rewards, and upgrade `saveStore.ts` migration + 3 Squad Presets (`GAP-10`).
  - `TASK-553` (`P0`): Implement `Overload` (`0 SP` or `>= 1 SP` boost), 2-tier non-cleansable `Strain` (`Neural Burn` / `Salt Calcification`) + Backlash `Stun`, `Guard` strain reset, and 2 Overload Surge Cards (Campaign & Anomaly Trial only; disabled in `local_draft`) (`GAP-11`).
  - `TASK-554` (`P1`): Upgrade `PreBattlePrepScreen.tsx` (Enemy Recon Panel, Slot Reorder `1-4`, 3 Squad Presets, ratio resonance banner) and `BattleScreen.tsx` (`Overload` toggle, 2-pip `Strain` meter, Backlash/Guard preview cues) (`GAP-11`, `GAP-12`).
  - `TASK-555` (`P1`): Build post-Campaign `Anomaly Trial / Boss Rush` floor definitions, combat modifier hooks, and between-floor deck/AP reconfiguration flow (`GAP-13`).
- **Verification & Definition of Done:** `npm run typecheck`, `vitest run` (including ratio resonance soak balance `43%-57%`, Overload/Strain & Guard tests, and Draft guard permutation tests), and `npm run build` pass 100%.

### Milestone M6: Post-MVP Expansion (Deferred - `DEC-012`)
- **Scope:** Authoritative WebSocket Online Private Room server reusing `src/engine/`, roster expansion to 12+ characters, and Act IV (*Harbor Seventh Pylon*) campaign expansion.

Related documents:
- Master documentation index: [README.md](../README.md)
- Repository baseline audit: [repository-audit.md](../01-game-vision/repository-audit.md)
