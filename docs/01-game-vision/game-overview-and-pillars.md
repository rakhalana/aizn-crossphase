# Aizn Zero: Crossphase - Game Overview, Design Pillars & Decision Register

## 1. Project Identity

- **Title:** Aizn Zero: Crossphase
- **Primary Genre:** Anime-Inspired Tactical Turn-Based RPG
- **Secondary Genres:** Science-Occult Urban Fantasy, Squad Synergy Tactics, Story-Driven Campaign RPG
- **Target Platforms:** Desktop & Mobile Web Browsers (Landscape) + Android/iOS Native Wrapper via Capacitor
- **Target Hardware Floor:** Integrated laptop GPUs (Intel UHD 620 class) and mid/low-tier mobile WebViews at steady `60 FPS`

### Core Player Promise

**Aizn Zero: Crossphase** delivers two mutually reinforcing experiences:

1. **High-Agency Tactical Combat:** Players calculate turn order on a continuous Action Value (AV) timeline, manage a shared Team Skill Point (SP) pool, interrupt enemy actions with personal Ultimates and Crowd Control, and detonate Cross-Phase Reactions between rival power systems.
2. **Character-Driven Science-Occult Conflict:** Every stage advances an ensemble story set in a fractured metropolis where equation-wielding **Axiom Directorate** operators and liturgical **Crimson Rite** wardens must form an uneasy alliance to contain a reality-warping catastrophe.

---

## 2. Five Formal Design Pillars

Every feature, character kit, stage layout, visual effect, and UI screen must uphold these five pillars.

### Pillar A: A Living, Rule-Bound World
The universe operates on clear internal laws. Both **Axiom** (personal reality equations) and **Rite** (resonant blood-salt liturgies) manipulate the same underlying physical substrate from opposite directions, and both exact measurable physiological prices when overused. Locations reflect civic infrastructure, institutional rivalry, and visible Crossphase scars rather than interchangeable arena backdrops.

### Pillar B: Memorable Individuals Over Stat Blocks
Characters are defined by distinct ideologies, personal flaws, speech habits, and interpersonal friction before combat numbers. A character's animations, camera framing, passive trait, and skill kit must express who they are in the story.

### Pillar C: Readable Calculation Over Hidden Complexity
Every mechanic exists to create a non-obvious tactical choice. Before committing any move, players can inspect exact non-crit/crit damage, shield break thresholds, domain multipliers, Crowd Control hit probabilities, Cross-Phase Reaction triggers, and live Action Value rank shifts.

### Pillar D: Narrative-Driven Encounter Escalation
Campaign stages are never random skirmishes against cloned player units. Each stage pairs a specific story beat and architectural setting with purpose-built enemy archetypes, environmental context, and telegraphed boss threats that reward tactical adaptation.

### Pillar E: Stylized 3D Anime Presentation on Low-End Hardware
Combat must look and feel like an energetic anime tactical RPG without sacrificing frame rate or readability. In-house **Blocky-Contoured Stylized 3D `SkinnedMesh` rigs (`v2.4`, `<= 12` draw calls/hero)** with warm-skin 3-band cel-shading, 8-expression UV face atlases, 5-asset 3D studio artwork, single-camera punchy Skills, 2-phase Ultimate Domain Shifts, and dual-dialect HUD v2.4 take priority over generic VRoid recolors, expensive PBR stacks, or real-time shadow maps.

---

## 3. Scope Boundaries & Release Targets

| Domain | Initial Production Target (v0.2 Anime Overhaul MVP) | Deferred Post-MVP Expansion (v0.3+) |
| :--- | :--- | :--- |
| **Playable Roster** | 10 playable 3D anime characters (5 Axiom, 5 Rite) with personal passives; 6 starters (`3 Axiom + 3 Rite`) unlocked from Stage 1 + 4 specialist unlocks | 12-16 characters for deeper draft bans |
| **Enemy & Boss Roster** | 6 dedicated faction enemy archetypes + 3 multi-mechanic campaign bosses + post-Campaign **Anomaly Trial / Boss Rush** (per-floor modifiers, free deck swap between floors) | Seasonal leaderboards & community modifier seeds |
| **Narrative Campaign** | 8 story-driven stages with pre/post dialogue scenes, full Pre-Battle Recon, Overload/Strain combat, and deterministic rewards | Full voice-over recording & branching epilogues |
| **PvP Modes** | Local 4v4 Draft (1 Ban + Snake Pick on one device, standardized stats, mandatory >=1 Axiom & >=1 Rite guard, ratio resonances, no Overload/Strain) | Online Private Room multiplayer via authoritative WebSocket server |
| **3D Visual Pipeline** | In-house Blocky-Contoured Stylized `SkinnedMesh` v2.4 heroes (`<= 12` DC) + `.glb` mechanical constructs, 5-asset 3D studio PNG kits, warm-skin Toon Shader, 1-cam Skills + 2-phase Ultimate Domains, 3 themed 3D backdrops | Destructible arena props & expanded mid-battle dynamic story cutscenes |
| **HUD & Audio** | Dual-dialect Battle HUD v2.4 (`Marcellus`/`Barlow`/`IBM Plex Mono`), 4-layer 6-frame breakout Cut-In + `Kurangi Kilatan`, direct-tap controls, local BGM + WAV/OGG combat SFX, EN/ID i18n | Dynamic adaptive music stems & full voice-over packs |

---

## 4. Authoritative Decision Register

Status legend:
- **Confirmed:** Approved for immediate specification and implementation.
- **Proposed:** Designed and recommended; validated during implementation milestone gates.
- **Needs Validation:** Requires runtime profiling or playtest verification before full rollout.
- **Deferred:** Explicitly excluded from the current production cycle to protect MVP quality.

| ID | Decision | Rationale | Alternatives Considered | Impact | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **DEC-001** | Retain original non-derivative power terms (`Axiom` and `Rite`) and keep `Arcane` strictly as a Domain name. | Preserves distinct IP identity and prevents terminology collision between factions and the 3-way Domain triangle. | Generic sci-fi/fantasy labels; symmetric 2-domain system. | All docs, UI badges, lore scripts, and `src/data/`. | **Confirmed** |
| **DEC-002** | Replace 2.5D cards and legacy VRoid `.vrm` recolors with in-house **Blocky-Contoured Stylized 3D `SkinnedMesh` heroes (`v2.4`)** + hard-surface `.glb` mechanical constructs rendered with warm-skin Toon Shading (locked via Decision `D5`). | Generic VRoid recolors broke IP identity and exceeded draw-call budgets (`509` DC); the verified Kaelen v2.4 rig hits `10` DC and `60 FPS` mobile with bespoke 8-expression faces and 5-asset studio artwork. | 2.5D cutouts; VRoid `.vrm` recolors; commissioned external high-poly rigs. | Replaces VRM hero loader with Shared Rig Kit (`src/scene/rig/`) + `src/scene/heroes/`. | **Confirmed (Updated v2.4)** |
| **DEC-003** | Enforce strict low-end 3D budget: `<= 12` draw calls/hero (`10` target), `<= 70` idle battle draw calls, `>= 55 FPS` mobile (`60 FPS` target), `<= 3,200` tris for `.glb` constructs, zero real-time shadow maps. | Guarantees smooth `60 FPS` performance on integrated laptop GPUs and `844x390` mobile WebViews without visual stutter. | Unoptimized VRoid exports; full PBR 4-texture pipeline. | Enforced by `06-character-standard-v24.md`, `04-model-pipeline.md`, and headless audit gates. | **Confirmed (Updated v2.4)** |
| **DEC-004** | Adopt an **Ensemble Narrative** centered on the emergency field squad (`Kaelen`, `Sera`, `Lyra`, `Dante`) rather than a silent self-insert commander. | Eliminates passive exposition dumps and creates immediate ideological friction between Axiom and Rite starters from Stage 1. | Silent player-named tactician; single lone-wolf protagonist. | Shapes all campaign scripts, stage briefings, and relationship arcs. | **Confirmed** |
| **DEC-005** | Replace random playable-clone enemy pools in Campaign with 6 dedicated Enemy Archetypes and 3 Mechanical Bosses. | Fighting randomized copies of playable units destroys narrative believability and wastes the `channeling` interrupt mechanic. | Keeping mirror-match enemy pools with stat multipliers. | Extends `src/data/` with `enemies.ts` and updates `stages.ts` & `battleEngine.ts`. | **Confirmed** |
| **DEC-006** | Activate telegraphed `channeling` skills on Elite Enemies and Bosses that players must cancel via `Ultimate Interrupt` or Hard CC (`Stun` / `Seal`). | Gives `Ultimate Interrupt` a high-stakes defensive/tactical purpose beyond extra burst damage. | Bosses with passive stat inflation only. | Uses existing `channeling` hook in `resolver.ts` and adds HUD telegraph indicators. | **Confirmed** |
| **DEC-007** | Add 1 Signature Passive Trait to each of the 10 playable characters. | Differentiates character playstyles on basic turns and connects personal lore directly to combat behavior. | Keeping characters limited to 3 active skills with no passive identity. | Updates `CharacterDefinition` in `types.ts`, `characters.ts`, and `resolver.ts`. | **Proposed** |
| **DEC-008** | Shift `CameraRig` from elevated tabletop view to dynamic over-the-shoulder active-unit framing during player turns. | Immediately delivers modern anime turn-based immersion (similar to *Honkai: Star Rail*) at zero extra GPU polygon cost. | Static side-view 2D fighter camera; fixed isometric camera. | Updates `CameraRig.ts`, unit spacing in `ArenaScene.ts`, and HUD safe zones. | **Confirmed** |
| **DEC-009** | Redesign HUD from rectangular slate admin cards to angled sci-fi/liturgical anime HUD with direct-tap / double-tap skill execution. | Removes clunky 3-click form friction and matches the visual energy of 3D anime combat. | Retaining 4 rectangular form buttons + separate Confirm button. | Overhauls `index.css`, `TitleScreen.tsx`, `BattleScreen.tsx`, and HUD components. | **Confirmed** |
| **DEC-010** | Deliver Stage 1 as a complete **3D Anime Vertical Slice** before scaling 3D assets across all 10 characters and 8 stages. | Validates 60 FPS performance, shader quality, HSR camera feel, and anime HUD craft early before mass asset production. | Building all 8 stages and 19 models before testing visual feel. | Governs Milestone M1-M3 sequence in the production roadmap. | **Confirmed** |
| **DEC-011** | Use `World Archive` and `Character Dossiers` across all documentation and tooling, avoiding religious/generic compendium labels. | Keeps documentation naming clean, domain-authentic, and distinct from the in-game `Character Codex` UI screen. | Legacy 5-file flat structure or 32-file micro-split structure. | Establishes 7-folder, 17-file studio documentation architecture. | **Confirmed** |
| **DEC-012** | Keep Online Private Room multiplayer deferred until single-player 3D anime campaign and Local 4v4 Draft meet all quality gates. | Prevents network infrastructure work from diluting visual, narrative, and combat polish while `src/engine/` stays 100% deterministic and server-ready. | Building WebSocket rooms concurrently with 3D engine rewrite. | Preserves pure `src/engine/` boundary; schedules Online Room in Milestone M6. | **Deferred** |
| **DEC-013** | Enforce mandatory mixed-faction 4-unit player squads (`>= 1 Axiom` and `>= 1 Rite`; `3A+1R`, `2A+2R`, or `1A+3R`; disallow pure `4-0` / `0-4`) with distinct **Ratio-Based Cross-Phase Resonances** that also reinforce the minority-faction catalyst. | Guarantees every player squad expresses the core Cross-Phase identity without locking players into rigid `2+2` decks, turning ratio selection into an enemy-matchup deckbuilding lever. | Locking squads strictly to `2+2`; allowing pure `4-0` mono-faction player squads. | Updates `battleEngine.ts`, `resolver.ts`, `draftEngine.ts`, `PreBattlePrepScreen.tsx`, and `LocalDraftScreen.tsx`. | **Confirmed** |
| **DEC-014** | Expand Campaign starter roster to **6 characters (`3 Axiom + 3 Rite`)**: `Kaelen`, `Sera`, `Mira` + `Lyra`, `Dante`, `Isolde`. Recruit the remaining 4 specialists (`Renji`, `Malakor`, `Vespera`, `Noel`) across Stages 2, 3, 5, and 6 (or early via Shards). | Lets players experiment with `3-1`, `2-2`, and `1-3` ratios, all 5 roles, and all 3 Domains starting at Stage 1 instead of being locked to a single 4-unit starter team. | Starting with only 4 characters; unlocking all 10 immediately; adding trial loaner units. | Updates `characters.ts`, `stages.ts`, `saveStore.ts`, and `docs/03-`..`05-`. | **Confirmed** |
| **DEC-015** | Implement lore-grounded **`Overload` & 2-Tier `Strain`** (`Neural Burn` for Axiom, `Salt Calcification` for Rite) in Campaign and Anomaly Trial, cooled by `Guard` or 1 non-Overload turn and immune to standard `Cleanse`. Keep Local 4v4 Draft streamlined without `Overload/Strain`. | Turns world physiological limits into an interactive push-your-luck SP/burst mechanic while giving `Guard` a decisive active role without making cleansers (`Dante`/`Renji`) mandatory. | No Overload mechanic; 0-SP emergency only; allowing `Cleanse` to erase `Strain`. | Updates `types.ts`, `battleEngine.ts`, `resolver.ts`, `upgrades.ts`, and `BattleScreen.tsx`. | **Confirmed** |
| **DEC-016** | Upgrade Pre-Battle Prep with a full **Enemy Recon Panel** (per-wave Domains, threat tags, Break conditions), **soft-to-medium counter** tuning, **Slot 1-4 Reorder**, **3 Squad Presets**, and Overload/Strain **Surge Cards**. | Empowers players to read enemy compositions and intentionally craft counter decks while keeping multiple creative squads viable. | Hard-counter puzzle gates; removing Surge Cards; frontline/backline stat rows. | Updates `PreBattlePrepScreen.tsx`, `enemies.ts`, `upgrades.ts`, and `saveStore.ts`. | **Confirmed** |
| **DEC-017** | Add post-Campaign Endgame mode **`Anomaly Trial / Boss Rush`** featuring per-floor Recon + combat modifiers, free between-floor deck and `Field Modules` reconfiguration, and full HP/Energy reset per floor. | Provides a repeatable tactical sandbox to test diverse `3-1`, `2-2`, and `1-3` decks against escalated enemy combinations after finishing Stage 8. | Locked 1-deck roguelite gauntlet; persistent HP attrition across floors. | Adds `src/data/anomalyTrials.ts`, new Endgame screen/flow in `App.tsx`, and save progress fields. | **Confirmed** |

---

## 5. System Synergy Overview

```mermaid
flowchart LR
  Lore["World Archive & Faction Laws"] --> Chars["10 Playable Dossiers & 9 Enemy/Boss Specs"]
  Chars --> Story["8-Stage Ensemble Campaign & Cutscenes"]
  Chars --> Engine["Deterministic Battle Engine (AV, SP, Interrupt, Cross-Phase)"]
  Story --> Stages["Purpose-Built Encounters & Boss Telegraphs"]
  Stages --> Engine
  Engine --> Scene["3D Anime Scene (Blocky Rig v2.4 + .glb Constructs + 2-Phase Cinema)"]
  Engine --> HUD["Dual-Dialect HUD v2.4 + 4-Layer Cut-In + Live Tactical Preview"]
```

Related documents:
- Audit of current codebase: [repository-audit.md](./repository-audit.md)
- World rules and factions: [cosmology-and-crossphase.md](../02-world-archive/cosmology-and-crossphase.md)
- 3D anime rendering pipeline: [3d-models-shaders-and-vfx.md](../06-anime-3d-presentation/3d-models-shaders-and-vfx.md)
