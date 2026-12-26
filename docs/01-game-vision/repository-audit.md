# Aizn Zero: Crossphase - Full Repository & Implementation Audit

This document records the factual baseline of the repository prior to the 3D Anime & Narrative Overhaul, comparing the legacy v0.1 Markdown files against the actual TypeScript/React/Three.js implementation under `src/`.

---

## 1. Repository Overview

- **Build & Runtime Stack:** Vite `6.2`, TypeScript `5.8` (strict), React `19.0`, Tailwind CSS `4.0`, Three.js `0.174`, Vitest `3.0`, Capacitor `9.2` (`@capacitor/core`, `@capacitor/screen-orientation`).
- **Source Footprint:**
  - `src/data/`: 4 files (`domains.ts`, `characters.ts`, `upgrades.ts`, `stages.ts`).
  - `src/engine/`: 7 pure logic files (`types.ts`, `rng.ts`, `timeline.ts`, `resolver.ts`, `battleEngine.ts`, `draftEngine.ts`, `ai.ts`) + 3 Vitest suites.
  - `src/scene/`: 5 Three.js presentation files (`ArenaScene.ts`, `StandeeUnit.ts`, `PortraitGenerator.ts`, `CameraRig.ts`, `VfxManager.ts`).
  - `src/audio/`: 1 Web Audio synthesizer (`SoundEngine.ts`).
  - `src/app/`: 2 orchestration modules (`BattleCoordinator.ts`, `mobileOrientation.ts`).
  - `src/storage/`: 1 persistence store (`saveStore.ts`) + 1 Vitest suite.
  - `src/ui/`: 6 screens (`TitleScreen`, `StageSelectScreen`, `PreBattlePrepScreen`, `LocalDraftScreen`, `CodexScreen`, `BattleScreen`) + 7 components.
- **External Assets Present:** Zero external 3D models, zero texture files, zero audio tracks (`public/` has no authored assets).

---

## 2. Feature Inventory: Documentation vs. Actual Code

| System / Feature | Legacy Doc Status | Actual Code Status | Verification & Notes |
| :--- | :--- | :--- | :--- |
| **Pure Deterministic Engine** | Specified | **Implemented & Tested** | `src/engine/` has zero DOM/React/Three imports and uses seeded `Mulberry32` (`rng.ts`). |
| **AV Timeline & Speed Scaling** | Specified | **Implemented** | `timeline.ts` handles `10000 / effectiveSPD`, tie-breakers, Advance/Pushback, and mid-track speed recalculation. |
| **Team SP & Ultimate Interrupt** | Specified | **Implemented** | Shared `0-5` SP (`6` with `emergency_conduit`), FIFO `interruptQueue`, and fair Local 4v4 `Interrupt Window`. |
| **Cross-Phase Reactions** | Specified | **Implemented** | `Phase Fracture` and `Resonant Collapse` resolve in `battleEngine.ts` with Surge scaling. |
| **CC & Anti-Stunlock Immunity** | Specified | **Implemented** | Natural expiry or Cleanse of `Stun` / `Seal` grants 1-turn `cc_immunity` (`resolver.ts:514-538`). |
| **Channeling / Charge Interrupt** | Mentioned in CC table | **Dead Scaffolding** | `StatusKind` includes `'channeling'` and Hard CC removes it (`resolver.ts:440-452`), but zero skills or enemies ever apply or resolve a channeled attack. |
| **10 Playable Character Kits** | Specified | **Implemented (No Passives)** | All 10 characters exist in `characters.ts` with `basic`, `skill`, and `ultimate`, but lack personal passive traits. |
| **8-Stage PvE Campaign** | Specified | **Partially Implemented (Clone Flaw)** | `stages.ts` defines 8 stages, but enemies are randomized clones of the 10 playable characters. `isBossWave: true` on Stages 7-8 is never read anywhere in code. |
| **World Lore, Story & Dialogue** | 3-bullet summary | **Missing** | Zero story scenes, zero stage briefings, zero character biographies, and zero enemy lore exist in code or docs. |
| **Pre-Battle AP & Mid-Battle Surge** | Specified | **Implemented (Pacing Gap)** | `PreBattlePrepScreen.tsx` and `SurgeModal.tsx` work, but single-wave Stages 1-2 rarely reach `100` `surgeMeter` before the 2nd enemy dies. |
| **Local 4v4 Ban + Snake Draft** | Specified | **Implemented & Tested** | `draftEngine.ts` and `LocalDraftScreen.tsx` support coin flip, 1 Ban each, `1-2-2-2-1` Snake Pick, and slot swaps. |
| **Character Visuals in 3D** | 2.5D Standee | **Prototype Grade (Needs Replacement)** | `PortraitGenerator.ts` draws boxy geometric busts inside bordered ID cards via Canvas2D and maps them onto flat `PlaneGeometry` cards (`StandeeUnit.ts`). |
| **3D Arena & Camera** | 3/4 Elevated Arena | **Minimalist / Empty** | `ArenaScene.ts` renders one floating box slab in solid `#0c1017` fog. `CameraRig.ts` stays in a distant high angle (`y: 5.15, z: 9.55`). |
| **Skill Choreography & VFX** | Snappy Geometric VFX | **Repetitive** | Every offensive skill across all 10 characters fires the exact same `OctahedronGeometry(0.22)` bolt and `RingGeometry` (`VfxManager.ts`). |
| **Battle HUD & Title UX** | Landscape React HUD | **Functional but SaaS-Styled** | Uses `system-ui` font, rectangular `slate-900` boxes, tiny `64x48px` Ultimate cut-in banner, and slow 3-step `Action -> Target -> Confirm` form input. |
| **Audio Feedback** | Web Audio Synth | **Minimal Oscillator Tones** | `SoundEngine.ts` plays raw short oscillators with zero BGM loop and thin impact weight. |

---

## 3. Verified Technical & Mechanical Discrepancies

### Issue AUD-01: Timeline Ghost Rank Skew on Normal Turn Preview
- **Location:** `src/engine/resolver.ts` (`previewAction`, lines `990-998` and `1128-1152`).
- **Problem:** During an active unit's normal turn (`currentAV === 0`), `previewAction` clones living units to simulate `afterOrder`. However, `simActor.currentAV` is only reset to `getBaseAV(simActor)` when `actor.upgradeModifier.skillSelfAvAdvancePct` is truthy (line `1132`). For all standard skills without that upgrade, `simActor` remains at `currentAV = 0` in `afterOrder`, shifting every other unit's predicted `newRank` by 1.
- **Fix Required:** Always reset `simActor.currentAV = getBaseAV(simActor)` for `basic`, `skill`, and `guard` previews (excluding `ultimate`, which does not reset AV) before computing `afterOrder`.

### Issue AUD-02: `Taunt` Restricts Single-Target & Blast Ultimates Undocumentedly
- **Location:** `src/engine/resolver.ts` (`getValidTargetIds`, lines `248-255` and `resolveTargetsForSkill`, lines `284-290`) vs legacy `docs/02-combat-system.md` (line `140`).
- **Problem:** Legacy combat docs state `Taunt` forces *Basic and Active Skills* to hit the Taunt caster, whereas `resolver.ts` enforces `Taunt` on `ultimate` actions as well, and applies it to `blast_enemy` primary targeting.
- **Design Resolution:** Keep `Taunt` enforcing primary target lock on `basic` and `skill` (including `blast_enemy` center target), while allowing **Ultimate Interrupts** to bypass `Taunt` so players can snipe channeling backline bosses with single-target Ultimates (`Kaelen`, `Malakor`, `Vespera`).

### Issue AUD-03: Unused `isBossWave` Flag & Hardcoded `getCharacterById` Dependency
- **Location:** `src/data/stages.ts` (lines `135, 156`) and `src/engine/battleEngine.ts` (lines `51, 84`).
- **Problem:** `battleEngine.ts` looks up every combatant strictly via `getCharacterById(id)` from playable roster data. Enemy-only units and bosses cannot exist without polluting the playable Codex and Local 4v4 Draft pool.
- **Fix Required:** Introduce a unified `getCombatantById(id)` lookup spanning playable `CHARACTERS_BY_ID` and non-playable `ENEMIES_BY_ID`, while keeping `CHARACTER_LIST` strictly for playable roster screens.

### Issue AUD-04: Single-Wave `Surge Meter` Starvation in Early Campaign
- **Location:** `src/engine/battleEngine.ts` (`549, 582, 961-969, 1054-1062`) and `src/engine/resolver.ts` (`801, 873`).
- **Problem:** Single-wave stages (Stages 1 and 2) require `surgeMeter >= 100` to trigger a Tactical Surge card. With only 2 enemies in Stage 1 (`+40` meter per KO), battles routinely end at `80` meter before the player ever experiences Tactical Surge.
- **Fix Required:** Lower single-wave threshold or award `+15` Surge Meter on Domain Advantage / Skill usage so Stage 2 reliably introduces Tactical Surge, while keeping Stage 1 clean for core AV/SP/Cross-Phase onboarding.

### Issue AUD-05: Presentation Layer Coupling to 2D Portrait Data URLs
- **Location:** `TitleScreen.tsx`, `ActionBar.tsx`, `UltimateBar.tsx`, `BattleScreen.tsx`, `CodexScreen.tsx`, `LocalDraftScreen.tsx`, `PreBattlePrepScreen.tsx`.
- **Problem:** All UI screens call `getCharacterPortraitDataUrl(id)` from `src/scene/PortraitGenerator.ts`, which renders the full bordered standee card (including tiny baked text headers) inside `20x28px` timeline thumbnails where the baked text becomes unreadable noise.
- **Fix Required:** Separate **2D UI Character Avatars** (clean head/bust anime crop without baked text frames) from **3D Arena Actor Models** (`AnimeActorUnit.ts` loading `.vrm/.glb` meshes).

---

## 4. What Must Be Preserved vs. Redesigned

### Preserve (High-Value Working Foundations)
1. **Pure `src/engine/` Isolation & Determinism:** Zero UI/3D dependencies, seeded PRNG, immutable state cloning, and serializable `BattleCommand` / `BattleEvent` contracts.
2. **Core Tactical Mechanics:** Continuous AV timeline, shared `3/5` Team SP economy, FIFO Ultimate Interrupts, fair Local 4v4 Interrupt Window, Cross-Phase Reactions (`Phase Fracture` & `Resonant Collapse`), 3-Domain Triangle, and 1-turn `CC Immunity` anti-stunlock rule.
3. **10 Character Core Identities & Balanced 5x2 Role Matrix:** 5 Axiom and 5 Rite characters covering Striker, Breaker, Disruptor, Warden, and Tactician across Kinetic, Phase, and Arcane domains.
4. **Local 4v4 Ban + Snake Draft Engine & Versioned Save Store:** `draftEngine.ts`, `saveStore.ts` (with migration to `v2` for story progress), and Capacitor Landscape lock.

### Redesign / Overhaul (High-Impact Weaknesses)
1. **3D Character & Arena Layer (`src/scene/`):** Replace flat Canvas2D card standees and empty slab with `.vrm/.glb` cel-shaded 3D anime characters, weapon attachments, shared humanoid combat animations, `InstancedMesh` architectural backdrops, HSR-style over-the-shoulder camera framing, and per-archetype multi-hit VFX.
2. **World, Narrative & Campaign Encounters (`docs/` + `src/data/`):** Build full World Archive, 10 Character Dossiers, 6 enemy archetypes, 3 mechanical bosses using telegraphed `channeling` skills, and an 8-stage ensemble story with implementable pre/mid/post battle dialogue overlays.
3. **UI Craft, Input Flow & Audio (`src/ui/` + `src/audio/`):** Replace boxy dashboard UI with angled anime tactical HUD, live 3D Title Screen backdrop, full-screen diagonal Ultimate cut-in, direct-tap/double-tap action execution, battle BGM sequencer/loop support, and layered impact SFX.

---

## 5. Recommended Execution Priorities

1. **Priority 1 (Design & Spec Lock):** Complete World Archive, 10 Character Dossiers (with 3D modeling sheets), Enemy/Boss specs, Story/Stage scripts, Combat Balance fixes, and 3D Anime Shader/VRM specifications.
2. **Priority 2 (Engine Evolution):** Fix `AUD-01`..`AUD-04`, add `CombatantDefinition` enemy/boss registry, activate telegraphed `channeling` boss skills, and add Signature Passives + unit tests.
3. **Priority 3 (3D Anime Vertical Slice - Stage 1):** Build VRM/GLB loader, custom 3-band Toon Shader, HSR `CameraRig`, Stage 1 3D backdrop, multi-hit VFX choreography, diagonal Ultimate Cut-In, Dialogue Overlay, and Angled Anime HUD.
4. **Priority 4 (Full Roster & 8-Stage Content Scale):** Populate optimized 3D anime assets, enemy/boss encounters, BGM/SFX layers, and story scripts across Stages 1-8 and Local 4v4 Draft.
