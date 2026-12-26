# Presentation Spec - Low-End 3D Anime Models, Toon Shaders, Camera & VFX

This specification defines the complete Three.js rendering architecture that replaces the prototype 2D Canvas card standees (`DEC-002`, `DEC-003`, `DEC-008`) with genuine **3D Cel-Shaded Anime Characters**, crisp stylized textures, dynamic over-the-shoulder cameras, and multi-hit choreography running at `60 FPS` on low-end laptops and mobile WebViews.

---

## 1. 3D Anime Character Pipeline (`VRM / GLB` + Shared Rig)

Never build human characters out of procedural Three.js spheres or boxes. Anime appeal depends on authentic facial proportions, layered hair silhouettes, expressive eyes, and clean garment folds.

### 1.1 Model Authoring & Optimization Workflow
1. **Authoring Format:** Humanoid characters are authored using **VRoid Studio** (following the exact hair, eye, and costume sheets in `docs/03-character-dossiers/`) or Blender anime base meshes, exported as `.vrm` or `.glb`.
2. **Mandatory Export Consolidation:**
   - Enable *Combine Hair Mesh*, *Erase Transparent Meshes Underneath Clothing*, and *Bake Texture Atlas*.
   - Strip unused morph targets down to **4 essential facial expressions**: `neutral`, `blink`, `cast_fierce`, and `hit_wince`.
3. **Automated Build Compression (`npm run assets:optimize` via `@gltf-transform/cli`):**
   - `weld` + `simplify` geometry to **`4,500 - 6,500` triangles** per playable humanoid (`1,200 - 1,800` tris for non-humanoid constructs; `2,600 - 3,200` tris for bosses).
   - Compress embedded textures to **WebP (`1024x1024` Standard / `512x512` Low)** or **KTX2 Basis Universal** so each playable `.glb` weighs **`<= 1.8 MB`** over the network.
   - Merge draw surfaces to **`<= 3` materials per character**: `BodyOutfit` (Opaque / `alphaTest: 0.5`), `FaceExpression`, and `Outline` (toggled off on `Low` preset).

### 1.2 Modular Weapon Attachments & Shared Animation Clips
- **Weapon Props:** Each character's signature weapon (`300 - 480` triangles, defined in the Dossiers) loads from a shared `weapons-atlas.glb` and attaches directly to `RightHand`, `LeftForearm`, or an orbiting `Chest` dummy node.
- **Shared Humanoid Animation Pack (`combat-humanoid-anims.glb`, `< 650 KB`):**
  All 10 playable characters and 3 humanoid enemy archetypes share one standardized VRM/Mixamo humanoid bone map playing 10 core clips via `THREE.AnimationMixer` (`0.12s` cross-fade):
  `idle_combat`, `run_dash`, `melee_slash_arc`, `ranged_aim_fire`, `ritual_cast_lift`, `guard_brace`, `hit_recoil`, `stun_loop`, `ult_hero_pose`, and `defeat_kneel`.
- **Lightweight Secondary Motion:** Coat-tails and long hair braids use a 2-bone analytic damped spring solver updated only on `Standard` quality (zero physics engine dependency).

---

## 2. Crisp Anime Textures Without Low-End GPU Bloat

Modern anime games (*Honkai: Star Rail*, *Granblue Fantasy: Relink*, *Guilty Gear*) look sharp without 4-texture 4K PBR material stacks because the art lives in **hand-painted base textures paired with custom cel-shading ramps**.

### 2.1 Texture Architecture per Character
| Texture Slot | Resolution (`Standard` / `Low`) | Disk / GPU Cost | Purpose |
| :--- | :---: | :---: | :--- |
| **Hand-Painted Albedo Atlas** | `1024x1024` / `512x512` WebP or KTX2 | `~150 KB` (`1-4 MB` VRAM) | Baked hair-tip gradients, eye iris highlights, cloth folds, and faction insignia. |
| **Shared Shadow Ramp LUT** | `128x16` PNG (`Nearest/Linear` clamp) | `< 2 KB` (Shared globally) | Controls warm skin shadow tones and cool/crimson cloth shadow bands across all units. |
| **Shared Metal/Crystal MatCap** | `256x256` WebP | `~18 KB` (Shared globally) | Gives railguns, halberds, brass astrolabes, and salt crystals crisp metallic sheen at zero reflection cost. |

### 2.2 Custom `AnimeToonMaterial` Shader Rules
Implemented as a lightweight custom `THREE.ShaderMaterial` (or `MeshBasicMaterial.onBeforeCompile` skinning-compatible shader) with five deliberate anime techniques:

1. **3-Band Warm Shadow Ramp (No Grey Plastic Skin):**
   - Computes `halfLambert = dot(worldNormal, keyLightDir) * 0.5 + 0.5`.
   - Samples `uShadowRampTex` using `(halfLambert, vRampRow)`:
     - *Row 0 (Skin):* Lit cream -> soft warm peach-rose transition -> rich warm sienna shadow (`#D98A76`), preventing muddy grey facial shading.
     - *Row 1 (Axiom Cloth):* Lit crisp white/slate -> cool cobalt-cyan mid-band (`#1E3A5F`).
     - *Row 2 (Rite Cloth):* Lit ivory/crimson -> deep velvet wine shadow (`#381120`).
2. **Spherical Face-Normal Bias:**
   - Face mesh normals blend `65%` toward the head bone's forward-up vector so rotating lights never cast harsh jagged polygon shadows across anime noses or under eyes.
3. **Directional Fresnel Rim Light (Zero-Bloom Pop):**
   - `rim = smoothstep(0.68, 0.92, 1.0 - max(0.0, dot(viewDir, worldNormal))) * smoothstep(0.1, 0.45, halfLambert)`.
   - Adds crisp faction rim color (`#38BDF8` Axiom, `#E11D48` Rite, or `#F59E0B` when Ultimate is `100%` Ready), making 3D silhouettes pop cleanly against dark backgrounds without post-processing Bloom.
4. **Toggleable Inverted-Hull Ink Outline:**
   - Second sub-mesh or cloned pass with `side: THREE.BackSide`, vertices extruded along smoothed vertex normals by `0.0045 * cameraDistanceClamp`, colored deep warm charcoal-umber (`#1A1218`) rather than pure `#000000`. Disabled automatically when `quality === 'low'`.
5. **Zero-Allocation Hit & Status Uniforms:**
   - `uHitFlash` (`0..1` white impact flash) and `uStatusRim` (cyan pulse on `Stun`, crimson pulse on `Seal`) mutate scalar uniforms without recompiling shaders or allocating materials.

---

## 3. Strict Hardware Performance Budget (4v4 Battle Scene)

| Metric | `Standard` Preset Target | `Low` Preset Target | Enforcement Mechanism |
| :--- | :---: | :---: | :--- |
| **Target Frame Rate** | `60 FPS` | `60 FPS` | Fixed zero-GC render loop + pooled VFX meshes. |
| **Max Pixel Ratio (DPR)** | `1.5` | `1.0` | `Math.min(window.devicePixelRatio, cap)`. |
| **8 Character Models Total** | `~44,000` tris (`outline` on) | `~26,000` tris (`outline` off) | `gltf-transform` build gate fails if any humanoid exceeds `6,500` tris. |
| **3D Stage & Backdrop Setpieces** | `~8,000` tris | `~5,000` tris | `THREE.InstancedMesh` architectural silhouettes; dust particles off on `Low`. |
| **Active VFX Peak** | `~4,500` tris | `~2,500` tris | Pre-allocated `VfxManager` pools (`beams`, `slashArcs`, `sigilDecals`). |
| **Total Scene Draw Calls** | `< 50` idle / `< 68` peak | `< 32` idle / `< 46` peak | Merged texture atlases + instanced backdrops; verified via `renderer.info`. |
| **Total GPU Texture VRAM** | `< 45 MB` | `< 16 MB` | `1024px` vs `512px` WebP/KTX2 atlases; proper `.dispose()` on stage exit. |
| **Real-Time Shadow Maps** | **0 (Disabled)** | **0 (Disabled)** | Soft radial contact-shadow disc tracks each unit's root `Hips` XZ projection. |

---

## 4. HSR-Style Dynamic Over-the-Shoulder `CameraRig`

Replacing the distant tabletop camera (`y: 5.15, z: 9.55`) with character-level framing transforms immersion immediately at **zero GPU cost**.

### 4.1 Arena Formation Widening
To prevent foreground occlusion in over-the-shoulder views, 4-unit formations use a staggered diagonal crescent:
- **Player Squad (`teamA`, facing `+X`):** `Z = [-2.5, -0.85, 0.85, 2.5]`, `X = [-4.2, -3.1, -3.1, -4.2]`.
- **Enemy Squad (`teamB`, facing `-X`):** `Z = [-2.5, -0.85, 0.85, 2.5]`, `X = [4.2, 3.1, 3.1, 4.2]`.

### 4.2 Five Deterministic Camera States
| Camera Mode | Trigger Condition | Camera Position Offset | Look-At Target | FOV / Damp |
| :--- | :--- | :--- | :--- | :---: |
| **1. Ally Over-the-Shoulder** | Default during player offensive turn (`Basic` / offensive `Skill`) | `activePos + (-2.15, 1.58, slotZOffset + 1.45)` | Midpoint toward `selectedEnemyPos` (`y: 1.18`) | `FOV 39` / `7.5` |
| **2. Ally Squad Support** | Player selects `single_ally`, `all_allies`, or `Guard` | `(-0.45, 2.05, 5.65)` | Player squad center `(-3.4, 1.15, 0.0)` | `FOV 41` / `7.5` |
| **3. Tactical Overview** | Player toggles Overview button / `Tab` or during Interrupt Window | `(0.0, 4.45, 8.75)` | Arena center `(0.0, 0.95, 0.0)` | `FOV 42` / `6.0` |
| **4. Action Strike Follow** | Attack animation executing (melee dash or beam impact) | Dynamic flank `(targetX * 0.45, 1.85, 5.2)` | `impactCenter` (`y: 1.15`) + directional recoil shake | `FOV 36` punch / `11.0` |
| **5. Ultimate Hero Close-Up** | `ULTIMATE_INTERRUPTED` windup (`0.45s` into Diagonal Cut-In) | `casterPos + (teamSign * 1.15, 1.34, 1.75)` | `casterHeadPos` (`y: 1.42`) | `FOV 30` / `14.0` |

---

## 5. Five Per-Archetype Skill Choreographies & Multi-Hit Feel

Every skill maps to one of **5 Choreography Archetypes** via `skill.vfxArchetype` so characters never share monotonous animations:

1. **`rail_beam` (Kaelen, Rail-Hound, Siege Colossus):**
   - *Motion:* `ranged_aim_fire` pose + muzzle charge spark (`160ms`) -> **`45ms` high-contrast black-and-white CSS/Canvas Impact Frame flash** -> piercing additive cylinder beam + outer helix ring cutting straight through target(s).
2. **`melee_breaker` (Mira, Malakor, Noel):**
   - *Motion:* `run_dash` sprints directly to `1.1m` in front of target (`180ms`) -> `melee_slash_arc` or gauntlet smash spawning a textured crescent **Slash-Ribbon Mesh** + ground crack ring -> `65ms` hitstop -> agile backstep to home slot.
3. **`phase_blink` (Sera, Vector Enforcer):**
   - *Motion:* Caster fades into 2 translucent cyan silhouette clones flanking the target -> twin cross-slash arcs + clockwork deceleration ring expanding parallel to the floor.
4. **`ritual_eruption` (Isolde, Dante, Vespera, Stigmatist, Effigy-Husk):**
   - *Motion:* `ritual_cast_lift` floats caster `0.25m` upward with orbiting weapon props -> large rotating **Runic Mandala Decal** expands beneath target's feet -> vertical flame/needle/quicksilver pillars erupt upward.
5. **`sanctuary_wave` (Lyra, Renji, Salt-Ward Acolyte):**
   - *Motion:* Staff/prism plant -> expanding harmonic floor pulse + translucent geometric hex/cathedral dome rising around allies with drifting upward light motes.

### Visual Multi-Hit Damage Splitting (Zero Engine Mutation)
When `BattleCoordinator` receives a single `DAMAGE_APPLIED` event (for example `totalHit = 420` on Kaelen's `Rail Trajectory` or Isolde's `Pyre`), the presentation layer splits the visual feedback according to the skill's `hitWeights` array (e.g., `[0.2, 0.25, 0.55]` spaced `75ms` apart):
- Sub-hit 1: `-84` + light spark + crisp transient tick
- Sub-hit 2: `-105` + medium spark + pitch-stepped transient
- Final Sub-hit 3: **`CRIT -231!`** (scaled `1.35x` font) + `60ms` hitstop + directional camera shake!
The sum always equals the exact deterministic integer emitted by `src/engine/`, preserving 100% preview accuracy while multiplying combat satisfaction.

---

## 6. Three-Zone `InstancedMesh` 3D Stage Backdrops

Each of the 8 campaign locations builds from modular instanced setpiece kits (`<= 12` draw calls per stage):
- **Northern Axiom Kit (Stages 1, 2, 4):** Instanced brutalist research monoliths with emissive cyan window strips, overhead mag-rail gantry trusses, and warning beacons against a deep rainy cobalt sky gradient.
- **Southern Rite Kit (Stages 3, 5):** Instanced basalt cathedral ribs, suspended iron chain pendulums, glowing cinnabar-salt braziers, and drifting ember ash against a warm obsidian-crimson vault fog.
- **Zero-Meridian Seam & Rift Kit (Stages 6, 7, 8):** Counter-rotating giant cyan & gold collider rings in the skybox, suspended zero-gravity masonry boulders, and a vertical white-violet Crossphase horizon tear.

Related documents:
- Character modeling sheets: [character-profiles-axiom.md](../03-character-dossiers/character-profiles-axiom.md) and [character-profiles-rite.md](../03-character-dossiers/character-profiles-rite.md)
- Angled Anime HUD, Cut-In, and Audio specs: [anime-hud-ux-and-audio.md](./anime-hud-ux-and-audio.md)
