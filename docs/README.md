# Aizn Zero: Crossphase - Authoritative Design & Production Archive

Welcome to the authoritative studio design and technical documentation for **Aizn Zero: Crossphase**, an anime-inspired 3D tactical turn-based RPG built for web browsers and mobile devices (Capacitor).

---

## 1. Documentation Map

### 01. Game Vision & Repository Audit
- [game-overview-and-pillars.md](./01-game-vision/game-overview-and-pillars.md): Creative direction, 5 formal Design Pillars, MVP vs. Post-MVP scope boundaries, and the **Decision Register (`DEC-001` to `DEC-017`)**.
- [repository-audit.md](./01-game-vision/repository-audit.md): Factual baseline comparing legacy docs against `src/`, documenting engine strengths, verified bugs (`AUD-01`..`AUD-05`), and presentation debt.

### 02. World Archive
- [cosmology-and-crossphase.md](./02-world-archive/cosmology-and-crossphase.md): Laws of the Aizn Substrate, Domain physics, Axiom reality equations (*Neural Burn*), Rite blood-salt resonance (*Salt Calcification*), and Crossphase detonation rules.
- [timeline-and-locations.md](./02-world-archive/timeline-and-locations.md): Historical timeline (`340 BZM` to `Year 22 ZM`) and all 8 New Meridian campaign locations with 3D arena setpiece requirements.
- [factions-and-institutions.md](./02-world-archive/factions-and-institutions.md): Internal hierarchies, ethics, and contradictions of the **Axiom Directorate**, **Crimson Rite**, **Meridian Civic Accord**, and **The Orthogonal Choir**.

### 03. Character Dossiers
- [character-profiles-axiom.md](./03-character-dossiers/character-profiles-axiom.md): Full narrative biographies, **3D Anime Modeling Specifications**, combat kits, and proposed Signature Passives for `Kaelen`, `Sera`, `Renji`, `Mira`, and `Noel`.
- [character-profiles-rite.md](./03-character-dossiers/character-profiles-rite.md): Full narrative biographies, **3D Anime Modeling Specifications**, combat kits, and proposed Signature Passives for `Lyra`, `Dante`, `Isolde`, `Malakor`, and `Vespera`.
- [relationships-and-arcs.md](./03-character-dossiers/relationships-and-arcs.md): Cross-roster relationship network, ideological tensions, 8-stage character growth arcs, and in-battle banter triggers.

### 04. Narrative & Campaign Design
- [main-story-and-cutscenes.md](./04-narrative-and-campaign/main-story-and-cutscenes.md): Ensemble protagonist structure, 3-act *Night of Severed Pylons* storyline, battle-first dialogue delivery rules, and sample cutscene scripts (`CS-01`, `CS-03`, `CS-06`, `CS-08`).
- [campaign-stage-design.md](./04-narrative-and-campaign/campaign-stage-design.md): Complete 8-stage blueprint detailing objectives, waves, enemy AI behaviors, tutorial beats, cutscenes, and rewards.

### 05. Combat, Enemies & Progression
- [combat-audit-and-balance.md](./05-combat-and-enemies/combat-audit-and-balance.md): Verified engine math, balance revisions (`BAL-01`..`BAL-05`), mandatory mixed-faction Ratio Resonances (`3A+1R`, `2A+2R`, `1A+3R`), `Overload` / 2-tier `Strain` (`Neural Burn` & `Salt Calcification`), telegraphed `Channeling` break rules, 10-character output benchmarks, and automated soak criteria.
- [enemies-and-bosses.md](./05-combat-and-enemies/enemies-and-bosses.md): 6 dedicated enemy archetypes, 3 mid-stage elites, and 3 multi-mechanic campaign bosses replacing prototype playable-clone pools.
- [progression-and-economy.md](./05-combat-and-enemies/progression-and-economy.md): 6-starter roster & 4-specialist zero-grind unlock curve, Crossphase Shards economy, Pre-Battle Recon, Slot Reorder, 3 Squad Presets, Overload-synergy Surge Cards, Local 4v4 Draft guard, and Endgame `Anomaly Trial / Boss Rush`.

### 06. 3D Anime Presentation, HUD & Audio
- [3d-models-shaders-and-vfx.md](./06-anime-3d-presentation/3d-models-shaders-and-vfx.md): Blocky-Contoured Stylized `SkinnedMesh` v2.4 character pipeline (`<= 12` draw calls, `60 FPS` mobile verified), 8-expression UV face atlas, 5-asset 3D studio PNG kit, custom 3-band warm-skin `AnimeToonMaterial`, single-camera Skills, 2-phase Ultimate Domain Shift, and `.glb` mechanical constructs.
- [anime-hud-ux-and-audio.md](./06-anime-3d-presentation/anime-hud-ux-and-audio.md): Dual-dialect tactical anime HUD v2.4 (`Marcellus` + `Barlow Semi Condensed` + `IBM Plex Mono`, `palette.json`), slanted Turn Order, half-body pop-out Party Cards with glowing circular Ult buttons, 4-layer 6-frame Cut-In breakout + `Kurangi Kilatan`, `Show combat numbers: ON` default, and local WAV/OGG audio engine.

### 07. Technical Direction & Production Roadmap
- [architecture-and-roadmap.md](./07-technical-and-production/architecture-and-roadmap.md): Layered architecture preservation, VRM retirement for heroes in favor of the Shared Blocky Rig Kit (`src/scene/rig/`), technical gap closure status, and aligned Milestones `M0` through `M5`.

### 08. Overhaul Specs, Character Standard v2.4 & Master Plan v2 (ID)
- [06-character-standard-v24.md](./08-overhaul/06-character-standard-v24.md): **Authoritative Single Source of Truth** for all heroes & enemies extracted from the verified Kaelen Blocky v2.4 prototype (`10` DC, `60 FPS avg` mobile, 32-bone rig, 8 UV expressions, 6 grounded clips, 5 studio 2D assets, 6-point QA gate).
- [07-master-plan-v2.md](./08-overhaul/07-master-plan-v2.md): **Updated Master Plan v2** consolidating Decisions `D1`-`D8` (`D5` locked), completed `M0` + Kaelen v2.4 status, Battle HUD v2.4, and execution milestones `M1`-`M5`.
- [03-requirements.md](./08-overhaul/03-requirements.md), [04-model-pipeline.md](./08-overhaul/04-model-pipeline.md), & [traceability-matrix.md](./08-overhaul/traceability-matrix.md): 59 measurable requirements (`REQ-*`), 6-step Blocky Rig + 5-Asset Studio Pipeline, and live implementation traceability.

---

## 2. Canonical Terminology Glossary

| Term | Canonical Meaning | Forbidden / Deprecated Synonyms |
| :--- | :--- | :--- |
| **Axiom** | Equation-based reality discipline practiced by the **Axiom Directorate** (`Vector Lock` marker). | Never use generic psychic/superpower labels. |
| **Rite** | Blood-salt liturgical resonance practiced by the **Crimson Rite** (`Rite Sigil` marker). | Never use generic spellcaster/sorcery labels. |
| **Domains** | The three Substrate physical axes: **`Kinetic`**, **`Flux`** (legacy code alias: `phase`), and **`Arcane`** (`Kinetic > Flux > Arcane > Kinetic`). | Do not use `Arcane` as a synonym for the `Rite` faction. |
| **World Archive / Character Dossiers** | Canonical documentation terms for universe lore and character profiles. | Do not use religious compendium labels; reserve `Codex` for the in-game UI screen (`CodexScreen`). |
| **Cross-Phase Reactions** | **`Phase Fracture`** (Axiom hits `Rite Sigil`) and **`Resonant Collapse`** (Rite hits `Vector Lock`), shaped by squad ratio resonance (`3A+1R`, `2A+2R`, `1A+3R`). | - |
| **Overload & Strain** | Campaign & Anomaly Trial risk-reward toggle allowing 0-SP emergency Skills or boosted Skills (`>= 1 SP`) at the cost of HP and 2-tier personal `Strain` (`Neural Burn` for Axiom, `Salt Calcification` for Rite). Cooled by `Guard` or 1 non-Overload turn; immune to standard `Cleanse`. | - |
| **Channeling** | Telegraphed Elite/Boss windup state broken before the caster's next turn via Hard CC, Shield Break, or Cross-Phase Reaction. | - |
| **Anomaly Trial** | Post-Campaign Endgame / Boss Rush mode with per-floor Recon and modifiers, free between-floor deck and `Field Modules` reconfiguration, and full HP/Energy reset per floor. | - |

---

## 3. Legacy File Migration Map

The five initial prototype documents (`01-vision-and-scope.md` through `05-architecture-and-roadmap.md`) have been audited, upgraded, and superseded by the 7-module structure above:

- `01-vision-and-scope.md` -> `01-game-vision/game-overview-and-pillars.md` & `02-world-archive/*`
- `02-combat-system.md` -> `05-combat-and-enemies/combat-audit-and-balance.md`
- `03-characters-and-upgrades.md` -> `03-character-dossiers/*`, `04-narrative-and-campaign/campaign-stage-design.md`, & `05-combat-and-enemies/progression-and-economy.md`
- `04-visual-ux-and-audio.md` -> `06-anime-3d-presentation/3d-models-shaders-and-vfx.md` & `06-anime-3d-presentation/anime-hud-ux-and-audio.md`
- `05-architecture-and-roadmap.md` -> `01-game-vision/repository-audit.md` & `07-technical-and-production/architecture-and-roadmap.md`
