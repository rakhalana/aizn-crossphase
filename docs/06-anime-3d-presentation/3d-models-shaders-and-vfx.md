# Presentation Spec - Stylized Blocky 3D Anime Models, Toon Shaders, Camera & VFX

This specification defines the authoritative Three.js rendering architecture (`DEC-002`, `DEC-003`, `DEC-008`, Decision `D5`) that powers **Aizn Zero: Crossphase**. It standardizes the **Blocky-Contoured Stylized `SkinnedMesh` v2.4** character pipeline (proven on Kaelen Vance at `10` draw calls and `60 FPS` mobile average), custom 3-band cel-shading, single-camera Skill choreography, 2-phase Ultimate Domain cinema, and instanced 3D arenas.

> Authoritative Indonesian character benchmark & 6-point QA contract: [06-character-standard-v24.md](../08-overhaul/06-character-standard-v24.md).

---

## 1. 3D Character Pipeline (Blocky-Contoured Stylized `SkinnedMesh` + `.glb` Constructs)

Playable heroes and humanoid enemies no longer rely on raw VRoid `.vrm` recolors. Instead, all humanoids use our in-house **Blocky-Contoured Stylized 3D Rig (`v2.4`)** built directly on a shared Three.js `SkinnedMesh` architecture, while non-humanoid mechanical constructs and bosses continue to use optimized hard-surface `.glb` meshes.

### 1.1 Hero & Humanoid Authoring Architecture (`v2.4` Standard)
1. **Shared 32-Bone Humanoid Skeleton (`src/scene/rig/`):**
   - `root -> hips -> spine -> chest -> neck -> head`
   - Arms: `shoulderL/R -> upperArmL/R -> lowerArmL/R -> handL/R` (with articulated thumb + 4 gripping finger segments so weapon hands read cleanly in Splash Art and close-ups)
   - Legs: `upperLegL/R -> lowerLegL/R -> footL/R -> toeL/R`
   - Secondary cloth/hair chain bones (`coatTailL/R`, `scarf/cape/braid`, `ahoge`) animated directly in keyframe clips and damped idle loops.
2. **Silhouette & Craft Rules:**
   - **Proportional Stylized Form:** Expressive `6.8-7.4` head-proportion silhouette tailored per character height (`1.63m` - `1.88m`), contoured torso/collar/3-layer costume blocks, crisp folded sleeves, and visible rival-faction motif (`LCP-02`).
   - **Clustered Layered Hair:** Built from `5-7` overlapping tapered hair clusters (`ahoge` + sweeping side locks + crown volume), never a jagged helmet slab.
   - **Seated Ears:** Positioned flush against the side-front cranium seam with warm shading so they never float in 3/4 or close-up shots.
   - **Strict Draw-Call Budget:** **`<= 12` draw calls per hero** (Kaelen v2.4 reference benchmark: **`10` draw calls**) by merging static outfit geometry per material class (`Skin`, `FaceOverlay`, `Hair`, `Cloth`, `Metal`, `Weapon`, `Emissive`, `Outline`).
3. **UV Canvas 8-Expression Face System + Icon Mode:**
   - Dedicated crisp `1024x512` (or `512x256` Low) 4x2 UV face atlas covering **8 expressions**: `neutral`, `blink`, `determined`, `smirk`, `shout`, `focused`, `shocked`, and `relaxed`.
   - Each expression enforces strict readability:
     - `shout`: square open mouth, downturned corners, visible upper and lower teeth (never reads as laughing).
     - `focused`: sharply narrowed eyes with lowered, knitted brows (clearly distinct from `determined`).
     - `shocked`: thin open-arc eye contour, never a thick full circle that looks like glasses.
   - Supports an **`iconMode`** render flag (enlarged eye specular catchlight, crisp thin lash/brow lines, soft flat front shading) for `64x64` HUD portrait capture.
4. **6 Core Keyframe Clips & Boot-Sole Grounding Law:**
   - Every hero ships with 6 core keyframe clips: `idle_combat`, `basic_attack`, `skill_cast`, `ult_cast`, `hit_recoil`, and `victory_pose` (plus `defeat_kneel` when defeated).
   - **Ground Contact Law:** Every clip is verified across `0.05s` time steps so lowest boot-sole vertices maintain `minY` within `[-0.02, +0.02]` while grounded (zero foot sinking or floating).

### 1.2 Mechanical Constructs & Bosses (`.glb` Hard-Surface Pipeline)
- Non-humanoid enemies (`enemy_rail_hound.glb`, `Aegis-Construct`, `Effigy-Husk`, `Siege Colossus`, `Archon + Relays`) use hard-surface `.glb` meshes optimized via `npm run assets:optimize` (`@gltf-transform/cli`):
  - Budget: `1,200 - 3,200` triangles, `<= 4` materials, `<= 2.0 MB`, `1024px` (`512px` Low) WebP atlas.
  - Rigged with dedicated skeletal animations (`Idle`, `Attack_Lunge`, `Hit_React`) and real mechanical hinges.

### 1.3 Automated 5-Asset 3D Studio Kit (Zero External 2D AI Art)
To keep 2D UI artwork 100% consistent with in-game 3D models, every hero generates **5 deterministic transparent/layered PNG assets** from the live 3D rig inside the Studio renderer (`tools/capture-studio.mjs` / `?proto=blocky` studio camera):
1. `splash_cutout.png` (`RGBA` transparent): Low-angle dynamic action pose (`3/4` hero crop around knees, weapon lowered to hip or slung cleanly without blocking torso/face, flowing coat/hair curves, warm key light + subtle faction rim, matching in-game skin tone).
2. `splash_bg.png`: Layered atmospheric stage backdrop (silhouettes, energy dust, subtle foreground blur) stored separately so UI layers can parallax or swap cleanly.
3. `ult_cutin_frames/` (6 transparent `RGBA` keyframes): Dedicated angled close-up composition (NOT a splash crop) showing expressive eye + glowing weapon core tilted diagonally toward camera, driving the 4-layer frame-breakout Cut-In.
4. `hud_portrait.png` (`256x256` -> readable at `64x64`): Tight head crop (`iconMode`, eyes on upper-third line, signature pose tilt, zero weapon occlusion).
5. `party_bust.png` (`RGBA` transparent): Waist-up bust crafted to break cleanly above the top edge of the Battle HUD Party Card.

Enemy units also capture a dedicated head-only `enemy_portrait.png` (`0%` weapon or chassis occlusion) for the slanted Turn Order strip.

---

## 2. Custom Toon Shading & Warm Studio Skin Calibration

### 2.1 Texture & Material Strategy
| Slot | Specification | Purpose |
| :--- | :--- | :--- |
| **Palette-Driven Materials (`palette.json`)** | Per-character locked hex tokens (`ΔE00 >= 15.0`) | Zero Tailwind hex leakage; instant silhouette contrast across 10 heroes. |
| **Procedural / Painted Albedo & Face Atlas** | `1024x512` Face UV + crisp cloth/metal detail maps | High-clarity eyes, brows, seams, hair-tip gradients, and wear details. |
| **Shared Shadow Ramp LUT** | `128x16` stepped ramp (`Nearest/Linear` clamp) | 3-band warm skin ramp (`#F2D2C0 -> #DDA38E -> #C27B6B`) and cool/crimson cloth bands. |
| **Shared Metal MatCap** | `256x256` WebP (`Brushed Steel` / `Aged Bronze`) | Crisp weapon/buckle sheen with zero real-time reflection probes. |

### 2.2 `AnimeToonMaterial` & Skin-Safety Laws
1. **Warm Skin Key-Light Rule (Anti-Grey Skin):**
   - Skin surfaces must always receive warm frontal key light (`RGB ~221, 204, 189` verified cheek sample on Kaelen v2.4).
   - Cool faction rim lights (Axiom teal `#2FA39A`, Rite crimson/gold) are restricted strictly to grazing Fresnel edges (`rim = smoothstep(0.70, 0.94, 1 - NdotV)`) so faces never turn grey or cyan-muddy.
2. **Spherical Face-Normal Bias:**
   - Head/face normals bias toward the head bone forward vector to keep nose/cheek shadows soft and anime-clean under every camera angle.
3. **Inverted-Hull Ink Outline:**
   - Warm charcoal/plum ink (`#14181F` Axiom, `#2A1A1E` Rite, `#4A2B2B` skin at `0.4x` thickness; `0.0x` on eyes/glass/crystals). Automatically toggleable on `Low` preset.
4. **Zero-Allocation Combat Uniforms:**
   - `uHitFlash` (white hit flash paired with physical stagger recoil) and `uStatusRim` update scalars in-place without shader recompilation.

---

## 3. Strict Hardware Performance Budget (4v4 Battle Scene)

| Metric | `Standard` Target | `Low` / Mobile (`844x390`) Target | Verified Kaelen v2.4 Baseline |
| :--- | :---: | :---: | :---: |
| **Frame Rate** | `60 FPS` | `>= 55 FPS` (`60 FPS` target) | **`60 FPS avg` (`59 FPS` min) on `844x390`** |
| **Max Pixel Ratio (DPR)** | `1.5` | `1.0` | Enforced via `Math.min(dpr, cap)` |
| **Draw Calls per Hero** | `<= 12` | `<= 10` (outline off) | **`10` draw calls** |
| **Total Battle Draw Calls** | `<= 70` idle / `<= 95` peak | `<= 55` idle / `<= 70` peak | **`50 - 53` draw calls** (1v1 + C1 backdrop) |
| **Active VFX Peak** | `<= 48` standard / `<= 96` Ult | `<= 24` standard / `<= 48` Ult | Object-pooled, zero runtime allocation |
| **Real-Time Shadow Maps** | `0` (Disabled) | `0` (Disabled) | Grounded radial contact-shadow discs |

---

## 4. Camera Choreography: Gameplay, Skill, and Ultimate

### 4.1 Arena Formation & Standard Cameras
4-unit staggered crescent prevents foreground occlusion in over-the-shoulder views:
- **Player Squad (`teamA`, facing `+X`):** `Z = [-2.5, -0.85, 0.85, 2.5]`, `X = [-4.2, -3.1, -3.1, -4.2]`.
- **Enemy Squad (`teamB`, facing `-X`):** `Z = [-2.5, -0.85, 0.85, 2.5]`, `X = [4.2, 3.1, 3.1, 4.2]`.

| Camera Mode | Trigger | Purpose |
| :--- | :--- | :--- |
| **1. Ally Over-the-Shoulder (OTS)** | Default offensive turn (`Basic` / `Skill`) | Keeps active hero foreground-left and enemy targets large and readable center-right. |
| **2. Ally Squad Support** | `single_ally`, `all_allies`, or `Guard` | Frames player formation cleanly for buffs/shields/heals. |
| **3. Tactical Overview** | `Tab` / Overview toggle / Interrupt check | Elevated wide framing with zero enemy silhouette overlap. |
| **4. Cutscene Shot-Reverse-Shot** | Pre/post stage story scenes (`CS-01`..`CS-08`) | Medium close-up / OTS dialogue framing (`2.0m - 3.2m`) so 8-expression UV faces and blinking read clearly. |

### 4.2 Skill vs. Ultimate Choreography Separation (Verified v2.4 Law)
To prevent camera nausea and preserve the prestige gap between regular Skills and Ultimates:
1. **Standard Skill (`~1.6s - 2.0s` — Strictly 1 Continuous Gameplay Camera):**
   - **Never cut between 3-4 camera angles** during a regular Skill.
   - Stay on the active gameplay camera with subtle FOV punch and directional impact shake.
   - Deliver visceral weight via **3D muzzle/weapon flash**, **weapon + torso recoil**, **`0.08s` (`80ms`) hit-stop**, and **physical enemy stagger + knockback** (paired with brief white hit flash).
2. **Ultimate (`~5.5s - 7.5s` — 2-Phase Cinema + Domain Shift):**
   - **Phase 1: 4-Layer Frame-Breakout Cut-In (`~1.6s`):**
     - Animates 6 transparent 3D keyframes (subtle breathing camera push, flowing coat/hair, glowing eyes, diagonal weapon tilt).
     - **Zoom-Lock Transition:** Bold `196px` reticle snaps onto hero's eye -> **`0.05s` crisp pause** -> aggressive **`2.95x` zoom** into eye + thin muzzle tracer line -> **2-3 frame teal-tinted flash** (softened when `Kurangi Kilatan` is ON).
   - **Phase 2: Ultimate Domain Shift (`~4.0s - 5.5s`):**
     - Main arena group hides temporarily (`arenaGroup.visible = false`) and swaps to a lightweight character-specific **Ultimate Domain** (`15-25` draw calls).
     - Clean **close-up charging beat** framing both the hero's expressive eye and glowing weapon core (never letting the barrel block the face).
     - Mechanical/tactile signature gesture (e.g., Kaelen racking the railgun bolt) -> **2-frame stylized impact frame** -> multi-hit beam/detonation with **cumulative rolling Total Damage** (ticking smoothly across hits from first shot to final explosion) -> clean camera return to battle arena.
   - **HUD Hygiene During Ultimate:** All standard battle DOM buttons and action dials hide completely (`domButtonsDuringUlt = 0`); `Esc` skip is locked unless explicitly allowed in debug/replay mode.

---

## 5. Five Per-Archetype VFX Choreographies & Cumulative Multi-Hit

Every skill maps to one of **5 Choreography Archetypes** (`vfx-language.md` compliant — zero wireframe spheres, zero generic neon toruses):
1. **`rail_beam` (Kaelen, Rail-Hound, Siege Colossus):** Precision vernier aim line -> 3D muzzle flash + recoil + `0.08s` hit-stop -> piercing rail beam + helix ring + floor scorch decal.
2. **`melee_breaker` (Mira, Malakor, Noel):** Grounded dash (`0.05s` sole check) -> crescent slash ribbon + ground shockwave crack -> `0.08s` hit-stop -> crisp return.
3. **`phase_blink` (Sera, Vector Enforcer):** Dual cyan silhouette afterimages flanking target -> twin diagonal shear planes + clockwork deceleration ring.
4. **`ritual_eruption` (Isolde, Dante, Vespera, Stigmatist, Effigy-Husk):** Elevated cast -> rotating floor runic mandala decal -> vertical ink/ember/needle pillars + slow drifting ash residue.
5. **`sanctuary_wave` (Lyra, Renji, Salt-Ward Acolyte):** Staff/prism plant -> expanding harmonic floor pulse + translucent cellular Fresnel arc (`<= 0.08` center opacity, zero face occlusion).

### Cumulative Multi-Hit Damage Presentation
When `BattleCoordinator` receives a deterministic `DAMAGE_APPLIED` event, the presentation layer splits visual hits by `skill.hitWeights` while displaying a **cumulative rolling Total Damage counter** that climbs smoothly from the first hit through the final detonation so multi-hit attacks feel genuinely multi-hit while summing to the exact integer from `src/engine/`.

---

## 6. Three-Zone `InstancedMesh` 3D Stage Backdrops

Each of the 8 campaign arenas builds from modular instanced setpieces (`<= 18` draw calls per backdrop, matched to its Zone Keypaint):
- **Northern Axiom Kit (`C1` Axiom Calibration Yard, Stages 1, 2, 4):** Modular steel gantry trusses, concrete range deck with painted calibration lines & sandbags, canal water reflection plane, layered overcast cloud skybox.
- **Southern Rite Kit (Stages 3, 5):** Instanced basalt cathedral ribs, suspended iron chain pendulums, cinnabar-salt braziers, warm obsidian-oxblood vault haze.
- **Zero-Meridian Seam & Rift Kit (Stages 6, 7, 8):** Counter-rotating giant pale-seam & bronze collider rings, floating masonry slabs, vertical Crossphase horizon tear.

Related documents:
- Authoritative v2.4 Character Standard (ID): [06-character-standard-v24.md](../08-overhaul/06-character-standard-v24.md)
- Model & 5-Asset Studio Pipeline: [04-model-pipeline.md](../08-overhaul/04-model-pipeline.md)
- Dual-Dialect HUD, Cut-In & Local Audio Spec: [anime-hud-ux-and-audio.md](./anime-hud-ux-and-audio.md)
