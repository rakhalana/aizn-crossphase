import * as THREE from 'three';
import { PALETTE } from '../data/palette';

export type ToonRampRow = 'skin' | 'axiom' | 'rite' | 'metal';
export type ToonMaterialClass =
  | 'face'
  | 'eye'
  | 'brow'
  | 'hair'
  | 'cloth'
  | 'metal'
  | 'glass'
  | 'crystal';

export interface SceneLightUniforms {
  uKeyDir: { value: THREE.Vector3 };
  uKeyColor: { value: THREE.Color };
  uHemiSky: { value: THREE.Color };
  uHemiGround: { value: THREE.Color };
  uShadowTint: { value: THREE.Color };
}

/**
 * Shared single-DirectionalLight uniform block synchronized every frame from
 * ArenaScene's active DirectionalLight & HemisphereLight (REQ-REND-001).
 */
export const SHARED_SCENE_LIGHT: SceneLightUniforms = {
  uKeyDir: { value: new THREE.Vector3(0.55, 0.62, 0.56).normalize() },
  uKeyColor: { value: new THREE.Color('#F0C99A') },
  uHemiSky: { value: new THREE.Color('#BFC9CF') },
  uHemiGround: { value: new THREE.Color('#5E6F82') },
  uShadowTint: { value: new THREE.Color(PALETTE.axiom.shadowTint) },
};

export function syncSharedSceneLight(params: {
  keyDir: THREE.Vector3;
  keyColor: THREE.ColorRepresentation;
  hemiSky: THREE.ColorRepresentation;
  hemiGround: THREE.ColorRepresentation;
  shadowTint: THREE.ColorRepresentation;
}): void {
  SHARED_SCENE_LIGHT.uKeyDir.value.copy(params.keyDir).normalize();
  SHARED_SCENE_LIGHT.uKeyColor.value.set(params.keyColor);
  SHARED_SCENE_LIGHT.uHemiSky.value.set(params.hemiSky);
  SHARED_SCENE_LIGHT.uHemiGround.value.set(params.hemiGround);
  SHARED_SCENE_LIGHT.uShadowTint.value.set(params.shadowTint);
}

let cachedRampTexture: THREE.DataTexture | null = null;

/**
 * Generates a 256x4 calibrated anime cel-shading ramp LUT.
 * Row 0 (v=0.125): Warm peach-rose skin ramp
 * Row 1 (v=0.375): Cool slate-porcelain Axiom cloth ramp
 * Row 2 (v=0.625): Deep plum-oxblood Rite cloth ramp
 * Row 3 (v=0.875): Crisp architectural metal / bronze ramp
 */
export function getSharedToonRampTexture(): THREE.DataTexture {
  if (cachedRampTexture) return cachedRampTexture;

  const width = 256;
  const height = 4;
  const data = new Uint8Array(width * height * 4);

  const writeRow = (
    row: number,
    stops: Array<{ at: number; r: number; g: number; b: number }>,
  ) => {
    for (let x = 0; x < width; x += 1) {
      const t = x / (width - 1);
      let left = stops[0];
      let right = stops[stops.length - 1];
      for (let i = 0; i < stops.length - 1; i += 1) {
        if (t >= stops[i].at && t <= stops[i + 1].at) {
          left = stops[i];
          right = stops[i + 1];
          break;
        }
      }
      const span = Math.max(0.0001, right.at - left.at);
      const local = Math.min(1, Math.max(0, (t - left.at) / span));
      const smooth = local * local * (3 - 2 * local);
      const idx = (row * width + x) * 4;
      data[idx] = Math.round(left.r + (right.r - left.r) * smooth);
      data[idx + 1] = Math.round(left.g + (right.g - left.g) * smooth);
      data[idx + 2] = Math.round(left.b + (right.b - left.b) * smooth);
      data[idx + 3] = 255;
    }
  };

  // Row 0: Warm Anime Skin (richer peach-rose cheek/jaw depth, clean luminous sunlit face)
  writeRow(0, [
    { at: 0.0, r: 164, g: 112, b: 120 },
    { at: 0.34, r: 204, g: 148, b: 144 },
    { at: 0.44, r: 244, g: 216, b: 204 },
    { at: 0.54, r: 253, g: 246, b: 241 },
    { at: 1.0, r: 255, g: 255, b: 255 },
  ]);

  // Row 1: Axiom Cloth (deeper cool slate shadow #5B6E8C -> crisp 3-step porcelain depth)
  writeRow(1, [
    { at: 0.0, r: 74, g: 94, b: 126 },
    { at: 0.36, r: 102, g: 122, b: 154 },
    { at: 0.45, r: 148, g: 164, b: 186 },
    { at: 0.51, r: 226, g: 232, b: 238 },
    { at: 0.62, r: 250, g: 252, b: 254 },
    { at: 1.0, r: 255, g: 255, b: 255 },
  ]);

  // Row 2: Rite Cloth (deeper aubergine-plum shadow #4A2340 -> crisp 3-step warm ivory depth)
  writeRow(2, [
    { at: 0.0, r: 74, g: 46, b: 72 },
    { at: 0.36, r: 108, g: 68, b: 96 },
    { at: 0.45, r: 158, g: 122, b: 132 },
    { at: 0.51, r: 230, g: 218, b: 208 },
    { at: 0.62, r: 252, g: 246, b: 239 },
    { at: 1.0, r: 255, g: 255, b: 255 },
  ]);

  // Row 3: Metal / Gunmetal / Bronze (high-contrast architectural dual step)
  writeRow(3, [
    { at: 0.0, r: 62, g: 72, b: 88 },
    { at: 0.40, r: 96, g: 108, b: 124 },
    { at: 0.48, r: 218, g: 224, b: 230 },
    { at: 0.80, r: 244, g: 242, b: 236 },
    { at: 0.88, r: 255, g: 255, b: 255 },
    { at: 1.0, r: 255, g: 255, b: 255 },
  ]);

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedRampTexture = tex;
  return tex;
}

const RAMP_ROW_V: Record<ToonRampRow, number> = {
  skin: 0.125,
  axiom: 0.375,
  rite: 0.625,
  metal: 0.875,
};

export interface AnimeToonOptions {
  color?: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  rampRow?: ToonRampRow;
  materialClass?: ToonMaterialClass;
  rimColor?: THREE.ColorRepresentation;
  rimStrength?: number;
  emissiveColor?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  faceNormalBias?: number;
  doubleSided?: boolean;
  transparent?: boolean;
  opacity?: number;
  alphaTest?: number;
}

export interface AnimeToonMaterialInstance {
  material: THREE.MeshBasicMaterial;
  materialClass: ToonMaterialClass;
  setHitFlash: (amount: number) => void;
  setRimIntensity: (strength: number) => void;
  setEmissiveBoost: (intensity: number) => void;
  setCameraDither: (alpha: number) => void;
  setHeadAxes: (forward: THREE.Vector3, up: THREE.Vector3) => void;
}

export interface AnimeOutlineInstance {
  material: THREE.MeshBasicMaterial;
  setCameraDither: (alpha: number) => void;
  setOutlineScale: (scale: number) => void;
}

const BAYER_DITHER_GLSL = /* glsl */ `
float bayer4x4(vec2 p) {
  vec2 c = floor(mod(p, 4.0));
  int idx = int(c.x) + int(c.y) * 4;
  if (idx == 0) return 0.0 / 16.0;
  if (idx == 1) return 8.0 / 16.0;
  if (idx == 2) return 2.0 / 16.0;
  if (idx == 3) return 10.0 / 16.0;
  if (idx == 4) return 12.0 / 16.0;
  if (idx == 5) return 4.0 / 16.0;
  if (idx == 6) return 14.0 / 16.0;
  if (idx == 7) return 6.0 / 16.0;
  if (idx == 8) return 3.0 / 16.0;
  if (idx == 9) return 11.0 / 16.0;
  if (idx == 10) return 1.0 / 16.0;
  if (idx == 11) return 9.0 / 16.0;
  if (idx == 12) return 15.0 / 16.0;
  if (idx == 13) return 7.0 / 16.0;
  if (idx == 14) return 13.0 / 16.0;
  return 5.0 / 16.0;
}
`;

/**
 * Classifies a glTF/VRM material name strictly by REQ-MDL-011 prefixes.
 */
export function classifyMaterialName(name: string): ToonMaterialClass {
  const lower = name.toLowerCase();
  if (lower.startsWith('face')) return 'face';
  if (lower.startsWith('eye')) return 'eye';
  if (lower.startsWith('brow')) return 'brow';
  if (lower.startsWith('hair')) return 'hair';
  if (lower.startsWith('acc_metal') || lower.includes('metal') || lower.includes('weapon')) return 'metal';
  if (lower.startsWith('glass_')) return 'glass';
  if (lower.startsWith('crystal_')) return 'crystal';
  return 'cloth';
}

/**
 * Toon Shader v3 (REQ-REND-001, REQ-REND-002, REQ-CAM-002):
 * - Single shared scene DirectionalLight & HemisphereLight binding
 * - Head-bone driven face normal bias (eliminates nose/socket artifacts on both teams)
 * - Hair Angel Ring specular band
 * - Shadowless Eye/Brow diffuse
 * - Dual-step metallic reflection on Acc_Metal & translucent Fresnel on Glass/Crystal
 * - Bayer 4x4 Screen-Door Dither for camera-corridor fade (zero alpha sorting artifacts)
 */
export function createAnimeToonMaterial(options: AnimeToonOptions = {}): AnimeToonMaterialInstance {
  const matClass: ToonMaterialClass = options.materialClass ?? 'cloth';
  const rampRow: ToonRampRow =
    options.rampRow ?? (matClass === 'face' ? 'skin' : matClass === 'metal' ? 'metal' : 'axiom');

  const isTranslucent =
    options.transparent ?? (matClass === 'glass' || matClass === 'crystal' || matClass === 'brow');
  const defaultOpacity =
    options.opacity ?? (matClass === 'glass' ? 0.42 : matClass === 'crystal' ? 0.78 : 1.0);
  const writeDepth = matClass !== 'glass' && matClass !== 'brow';

  const material = new THREE.MeshBasicMaterial({
    color: options.color ?? 0xffffff,
    map: options.map ?? null,
    side: options.doubleSided || matClass === 'hair' || matClass === 'cloth' || matClass === 'brow' || matClass === 'glass'
      ? THREE.DoubleSide
      : THREE.FrontSide,
    transparent: isTranslucent,
    opacity: defaultOpacity,
    depthWrite: writeDepth,
    alphaTest: options.alphaTest ?? (isTranslucent ? 0 : 0.05),
    vertexColors: false,
    fog: true,
  });

  const uniforms = {
    uRampMap: { value: getSharedToonRampTexture() },
    uRampV: { value: RAMP_ROW_V[rampRow] },
    uKeyDir: SHARED_SCENE_LIGHT.uKeyDir,
    uKeyColor: SHARED_SCENE_LIGHT.uKeyColor,
    uHemiSky: SHARED_SCENE_LIGHT.uHemiSky,
    uHemiGround: SHARED_SCENE_LIGHT.uHemiGround,
    uShadowTint: SHARED_SCENE_LIGHT.uShadowTint,
    uRimColor: { value: new THREE.Color(options.rimColor ?? PALETTE.axiom.tealLight) },
    uRimStrength: { value: options.rimStrength ?? (matClass === 'face' ? 0.22 : matClass === 'eye' || matClass === 'brow' ? 0.05 : 0.42) },
    uHitFlash: { value: 0.0 },
    uEmissive: { value: new THREE.Color(options.emissiveColor ?? 0x000000) },
    uEmissiveIntensity: {
      value: options.emissiveIntensity ?? (matClass === 'crystal' ? 0.45 : 0.0),
    },
    uFaceBias: {
      value: options.faceNormalBias ?? (matClass === 'face' ? 0.62 : 0.0),
    },
    uHeadForward: { value: new THREE.Vector3(0, 0, 1) },
    uHeadUp: { value: new THREE.Vector3(0, 1, 0) },
    uHairRing: { value: matClass === 'hair' ? 1.0 : 0.0 },
    uMetalSpec: { value: matClass === 'metal' ? 1.0 : 0.0 },
    uClothRelief: { value: matClass === 'cloth' ? 1.0 : matClass === 'metal' ? 0.85 : 0.0 },
    uCavityStrength: { value: matClass === 'cloth' ? 0.24 : matClass === 'hair' ? 0.16 : matClass === 'metal' ? 0.22 : 0.0 },
    uEyeCatchlight: { value: matClass === 'eye' ? 1.0 : 0.0 },
    uUnlitFactor: { value: matClass === 'eye' || matClass === 'brow' ? 0.88 : 0.0 },
    uGlassFresnel: { value: matClass === 'glass' || matClass === 'crystal' ? 1.0 : 0.0 },
    uCameraDither: { value: 1.0 },
  };

  material.customProgramCacheKey = () => 'anime-toon-v4-depth-relief';

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vToonWorldNormal;
        varying vec3 vToonWorldPos;`,
      )
      .replace(
        '#include <project_vertex>',
        `#if defined( USE_ENVMAP ) || defined( USE_SKINNING )
          vec3 toonLocalNormal = objectNormal;
        #else
          vec3 toonLocalNormal = normal;
        #endif
        vToonWorldNormal = normalize( mat3( modelMatrix ) * toonLocalNormal );
        vec4 toonWorldPos = modelMatrix * vec4( transformed, 1.0 );
        vToonWorldPos = toonWorldPos.xyz;
        #include <project_vertex>`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uRampMap;
        uniform float uRampV;
        uniform vec3 uKeyDir;
        uniform vec3 uKeyColor;
        uniform vec3 uHemiSky;
        uniform vec3 uHemiGround;
        uniform vec3 uShadowTint;
        uniform vec3 uRimColor;
        uniform float uRimStrength;
        uniform float uHitFlash;
        uniform vec3 uEmissive;
        uniform float uEmissiveIntensity;
        uniform float uFaceBias;
        uniform vec3 uHeadForward;
        uniform vec3 uHeadUp;
        uniform float uHairRing;
        uniform float uMetalSpec;
        uniform float uClothRelief;
        uniform float uCavityStrength;
        uniform float uEyeCatchlight;
        uniform float uUnlitFactor;
        uniform float uGlassFresnel;
        uniform float uCameraDither;
        varying vec3 vToonWorldNormal;
        varying vec3 vToonWorldPos;
        ${BAYER_DITHER_GLSL}`,
      )
      .replace(
        'vec3 outgoingLight = reflectedLight.indirectDiffuse;',
        `if (uCameraDither < 0.995) {
          if (uCameraDither <= bayer4x4(gl_FragCoord.xy)) discard;
        }
        vec3 baseAlbedo = diffuseColor.rgb;
        vec3 N = normalize(vToonWorldNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vToonWorldPos);
        vec3 L = normalize(uKeyDir);

        // Head-bone driven face normal smoothing (prevents harsh nose/socket shadows on both sides)
        vec3 faceGuide = normalize(uHeadForward * 0.72 + uHeadUp * 0.28);
        vec3 shadeN = normalize(mix(N, faceGuide, uFaceBias));

        // Screen-space texture micro-relief & crease beveling on cloth/metal (makes stitches, gauze wraps, seams & treads tactile)
        float texLuma = dot(baseAlbedo, vec3(0.299, 0.587, 0.114));
        float reliefShift = 0.0;
        if (uClothRelief > 0.01) {
          vec3 dPosX = dFdx(vToonWorldPos);
          vec3 dPosY = dFdy(vToonWorldPos);
          float dLumX = dFdx(texLuma);
          float dLumY = dFdy(texLuma);
          vec3 surfGrad = dPosX * dLumX + dPosY * dLumY;
          float gradLen = length(surfGrad);
          if (gradLen > 0.00001) {
            vec3 bumpDir = surfGrad / (gradLen + 0.015);
            shadeN = normalize(shadeN - bumpDir * (uClothRelief * 0.28));
            reliefShift = clamp(dot(bumpDir, L) * 0.22, -0.10, 0.10) * uClothRelief;
          }
        }

        // Real-time geometric cavity / crevice AO + underside grounding depth (collars, jacket hems, folds, boots)
        float cavityAo = 1.0;
        if (uCavityStrength > 0.01) {
          float nDiv = clamp(length(fwidth(N)) * 1.45, 0.0, 1.0);
          float underShade = smoothstep(-0.65, 0.25, N.y);
          cavityAo = 1.0 - uCavityStrength * (0.52 * nDiv + 0.48 * (1.0 - underShade));
        }

        float halfLambert = clamp(dot(shadeN, L) * 0.5 + 0.5 + reliefShift, 0.02, 0.98);
        vec3 rampSample = texture2D(uRampMap, vec2(halfLambert, uRampV)).rgb;

        // Crisp chromatic terminator accent right along the light-shadow boundary (Genshin / Star Rail depth pop)
        float terminatorBand = exp(-pow((halfLambert - 0.47) / 0.055, 2.0)) * (1.0 - uUnlitFactor);
        vec3 termTint = mix(uShadowTint, vec3(0.95, 0.62, 0.52), step(0.5, uFaceBias));
        rampSample = mix(rampSample, rampSample * mix(vec3(1.0), termTint * 1.25, 0.42), terminatorBand * 0.55);

        // Calibrated scene light & hemisphere integration with preserved shadow contrast (REQ-REND-001)
        float hemiMix = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 hemiColor = mix(uHemiGround, uHemiSky, hemiMix);
        vec3 litTint = mix(vec3(1.0), uKeyColor, 0.26);
        float litMask = smoothstep(0.43, 0.56, halfLambert);
        vec3 shadowMix = mix(rampSample * mix(vec3(1.0), uShadowTint * 1.38, 0.38), rampSample, litMask);
        vec3 envScale = mix(hemiColor * 0.42 + 0.48, litTint * 1.04, litMask);
        vec3 celLit = baseAlbedo * shadowMix * envScale * cavityAo;

        // Subtle crisp cloth edge-sheen on raised folds & bright trim catching directional light
        if (uClothRelief > 0.5) {
          vec3 H_cloth = normalize(L + V);
          float clothSheen = smoothstep(0.58, 0.84, pow(clamp(dot(shadeN, H_cloth), 0.0, 1.0), 10.0)) * litMask;
          celLit += mix(baseAlbedo, uKeyColor, 0.35) * clothSheen * 0.09;
        }

        // Shadowless crisp eyes and brows + subtle camera-reactive eye catchlight spark
        celLit = mix(celLit, baseAlbedo * mix(vec3(1.0), uKeyColor, 0.14), uUnlitFactor);
        if (uEyeCatchlight > 0.5) {
          vec3 H_eye = normalize(L * 0.55 + V * 0.85 + uHeadUp * 0.25);
          float eyeGlint = smoothstep(0.92, 0.985, clamp(dot(N, H_eye), 0.0, 1.0));
          float irisMask = smoothstep(0.08, 0.35, dot(baseAlbedo, vec3(0.3, 0.59, 0.11)));
          celLit += vec3(0.96, 0.99, 1.0) * eyeGlint * irisMask * 0.32;
        }

        // Hair Angel Ring dual-band anisotropic highlight calibrated for 5k-6k smooth hair (REQ-REND-002)
        if (uHairRing > 0.5) {
          vec3 H = normalize(L + V);
          float primaryBand = pow(clamp(dot(N, normalize(H + uHeadUp * 0.38)), 0.0, 1.0), 22.0);
          float secondaryBand = pow(clamp(dot(N, normalize(H - uHeadUp * 0.18)), 0.0, 1.0), 10.0);
          float ringStep = smoothstep(0.30, 0.52, primaryBand) * smoothstep(0.32, 0.52, halfLambert);
          float softSheen = smoothstep(0.42, 0.72, secondaryBand) * 0.35 * smoothstep(0.28, 0.55, halfLambert);
          celLit += mix(baseAlbedo + vec3(0.12), uKeyColor, 0.58) * (ringStep * 0.42 + softSheen * 0.26);
        }

        // Crisp metallic dual-step specular + grazing edge glint on Acc_Metal
        if (uMetalSpec > 0.5) {
          vec3 H = normalize(L + V);
          float spec = pow(clamp(dot(shadeN, H), 0.0, 1.0), 32.0);
          float specStep = smoothstep(0.32, 0.44, spec);
          float broadSpec = smoothstep(0.14, 0.28, pow(clamp(dot(shadeN, H), 0.0, 1.0), 8.0));
          celLit += mix(uHemiSky, uKeyColor, 0.65) * (specStep * 0.50 + broadSpec * 0.16);
        }

        // Dual Fresnel rim: lit key-side rim + subtle cool shadow-side separation so dark boots/shorts stay volumetric
        float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
        float rimBand = smoothstep(0.46, 0.72, fresnel) * smoothstep(0.26, 0.62, halfLambert);
        float backRim = smoothstep(0.56, 0.82, fresnel) * (1.0 - litMask) * (1.0 - uUnlitFactor) * (1.0 - uFaceBias);
        celLit += uRimColor * rimBand * uRimStrength * 0.58;
        celLit += mix(uHemiSky, uRimColor, 0.45) * backRim * 0.18;

        // Translucent Fresnel edge on Glass_* and Crystal_*
        if (uGlassFresnel > 0.5) {
          float gEdge = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.0);
          celLit += mix(uHemiSky, uKeyColor, 0.4) * gEdge * 0.45;
        }

        celLit += uEmissive * uEmissiveIntensity;
        celLit = mix(celLit, vec3(0.98, 0.96, 0.92), clamp(uHitFlash, 0.0, 1.0));
        vec3 outgoingLight = celLit;`,
      );
  };

  return {
    material,
    materialClass: matClass,
    setHitFlash: (amount: number) => {
      uniforms.uHitFlash.value = amount;
    },
    setRimIntensity: (strength: number) => {
      uniforms.uRimStrength.value = strength;
    },
    setEmissiveBoost: (intensity: number) => {
      uniforms.uEmissiveIntensity.value = intensity;
    },
    setCameraDither: (alpha: number) => {
      uniforms.uCameraDither.value = alpha;
    },
    setHeadAxes: (forward: THREE.Vector3, up: THREE.Vector3) => {
      uniforms.uHeadForward.value.copy(forward).normalize();
      uniforms.uHeadUp.value.copy(up).normalize();
    },
  };
}

export interface AnimeOutlineOptions {
  thickness?: number;
  color?: THREE.ColorRepresentation;
  useSmoothNormal?: boolean;
  useVertexMask?: boolean;
}

/**
 * Inverted-hull clip-space anime ink outline compatible with BOTH static Mesh
 * and SkinnedMesh (REQ-REND-003). Reads baked _smooth_normal + COLOR_0.a thickness mask
 * and synchronizes Bayer 4x4 dither when faded by camera clearance.
 */
export function createAnimeOutlineMaterialV3(options: AnimeOutlineOptions = {}): AnimeOutlineInstance {
  const useSmooth = Boolean(options.useSmoothNormal);
  const useMask = Boolean(options.useVertexMask);
  const baseWidth = options.thickness ?? 0.0036;

  const material = new THREE.MeshBasicMaterial({
    color: options.color ?? PALETTE.axiom.outline,
    side: THREE.BackSide,
    depthWrite: true,
    vertexColors: false,
    fog: true,
  });

  const uniforms = {
    uOutlineWidth: { value: baseWidth },
    uOutlineScale: { value: 1.0 },
    uCameraDither: { value: 1.0 },
  };

  material.customProgramCacheKey = () =>
    `anime-outline-v3-${useSmooth ? 'sm' : 'nm'}-${useMask ? 'mk' : 'nomk'}`;

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    const extraAttrs = [
      useSmooth ? 'attribute vec3 _smooth_normal;' : '',
      useMask ? 'attribute vec4 color;' : '',
      'uniform float uOutlineWidth;',
      'uniform float uOutlineScale;',
    ]
      .filter(Boolean)
      .join('\n');

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${extraAttrs}`)
      .replace(
        '#include <beginnormal_vertex>',
        useSmooth
          ? 'vec3 objectNormal = vec3( _smooth_normal );'
          : 'vec3 objectNormal = vec3( normal );',
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        #if defined( USE_ENVMAP ) || defined( USE_SKINNING )
          vec3 outlineViewN = normalize( transformedNormal );
        #else
          vec3 outlineViewN = normalize( normalMatrix * (${useSmooth ? '_smooth_normal' : 'normal'}) );
        #endif
        float outlineMask = ${useMask ? 'color.a' : '1.0'};
        vec2 clipN = (projectionMatrix * vec4(outlineViewN, 0.0)).xy;
        float clipLen = length(clipN);
        vec2 clipDir = clipLen > 0.0001 ? (clipN / clipLen) : vec2(0.0);
        // Aspect ratio correction so horizontal & vertical pixel widths match
        float invAspect = projectionMatrix[0][0] / max(0.0001, projectionMatrix[1][1]);
        clipDir.x *= invAspect;
        // Distance-compensated clip-space extrusion keeping crisp 1.2 - 2.2 px ink weight
        float distComp = clamp(gl_Position.w, 1.35, 9.2);
        gl_Position.xy += clipDir * (uOutlineWidth * uOutlineScale * outlineMask * distComp);
        gl_Position.z += 0.00045 * gl_Position.w;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uCameraDither;
        ${BAYER_DITHER_GLSL}`,
      )
      .replace(
        'vec3 outgoingLight = reflectedLight.indirectDiffuse;',
        `if (uCameraDither < 0.995) {
          if (uCameraDither <= bayer4x4(gl_FragCoord.xy)) discard;
        }
        vec3 outgoingLight = reflectedLight.indirectDiffuse;`,
      );
  };

  return {
    material,
    setCameraDither: (alpha: number) => {
      uniforms.uCameraDither.value = alpha;
    },
    setOutlineScale: (scale: number) => {
      uniforms.uOutlineScale.value = scale;
    },
  };
}

/**
 * Legacy helper retained for StylizedActorBuilder fallback rigs.
 */
export function createAnimeOutlineMaterial(
  thickness = 0.015,
  color: THREE.ColorRepresentation = PALETTE.axiom.outline,
): THREE.MeshBasicMaterial {
  return createAnimeOutlineMaterialV3({
    thickness: Math.min(0.0044, Math.max(0.0022, thickness * 0.24)),
    color,
    useSmoothNormal: false,
    useVertexMask: false,
  }).material;
}

/**
 * Attaches an inverted-hull outline clone to either a static Mesh or a SkinnedMesh,
 * binding the exact same Skeleton & bindMatrix so SkinnedMesh outlines deform with zero lag.
 */
export function attachOutlineMesh(
  sourceMesh: THREE.Mesh,
  outlineMaterial: THREE.Material,
): THREE.Mesh {
  let outline: THREE.Mesh;
  if (sourceMesh instanceof THREE.SkinnedMesh) {
    const skinnedOutline = new THREE.SkinnedMesh(sourceMesh.geometry, outlineMaterial);
    skinnedOutline.bind(sourceMesh.skeleton, sourceMesh.bindMatrix);
    skinnedOutline.frustumCulled = false;
    outline = skinnedOutline;
  } else {
    outline = new THREE.Mesh(sourceMesh.geometry, outlineMaterial);
  }
  outline.name = `${sourceMesh.name || 'mesh'}_outline`;
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.renderOrder = -1;
  outline.userData.isOutline = true;
  if (sourceMesh.parent) {
    outline.position.copy(sourceMesh.position);
    outline.quaternion.copy(sourceMesh.quaternion);
    outline.scale.copy(sourceMesh.scale);
    if (sourceMesh instanceof THREE.SkinnedMesh) {
      sourceMesh.parent.add(outline);
    } else {
      outline.position.set(0, 0, 0);
      outline.quaternion.identity();
      outline.scale.set(1, 1, 1);
      sourceMesh.add(outline);
    }
  } else {
    sourceMesh.add(outline);
  }
  return outline;
}
