import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getLocationRecipe } from '../scene/env/EnvironmentLighting';
import { createSoftPlumeTexture, createVolumetricConeMaterial } from '../scene/env/EnvironmentShaders';
import type { ProtoQuality } from './protoTypes';

/**
 * S5: Blocky Semi-Realistic Axiom Yard C1 Environment built strictly along the
 * world-lookdev calibration order (adapted cleanly for Three.js 0.174):
 *   1. ACES Filmic + SRGBColorSpace + calibrated overcast PMREM IBL
 *   2. Single upper-left warm sun break DirectionalLight + soft PCF shadows + cool slate Hemi
 *   3. Procedural fBm noise surface detail: normalMap + roughnessMap (wet puddles!) + aoMap (all NoColorSpace)
 *   4. Contact grounding AO blobs under dynamic actors
 *   5. Cinder Canal water with planar Reflector (Standard) / PMREM Fresnel fallback (Mobile)
 *   6. Seamless horizon FogExp2 + height-fog modulation + diagonal volumetric sunbeam shafts
 *   7. Selective HDR emissive beacons/windows (blooms > 1.05 only)
 *   8. 15-20 blocky bevelled props batched via InstancedMesh / merged geometry (target <= 60 DC!)
 */

export const AXIOM_KEY_LIGHT_DIR = new THREE.Vector3(-0.56, 0.58, -0.58).normalize();
export const AXIOM_HORIZON_HEX = '#C1CCD3';

// Deterministic 2D hash & fBm for procedural textures (zero external asset downloads)
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function vnoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x: number, y: number, octaves = 4): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    v += amp * vnoise(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return v;
}

/**
 * Generates PBR concrete combat deck textures matching keypaint C1 Axiom Yard:
 * weathered concrete slabs, painted white lane dashes, ochre hazard strips, and
 * physically darkened mirror-smooth rain puddles (roughness 0.08 vs dry 0.88).
 */
function createDeckSurfaceMaps(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
} {
  const size = 512;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const ctx = diffCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  const heightField = new Float32Array(size * size);
  const puddleField = new Float32Array(size * size);
  const roughData = new Uint8Array(size * size * 4);
  const aoData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y += 1) {
    const v = y / size; // 0 = north (canal edge), 1 = south (foreground)
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const idx = y * size + x;
      const p4 = idx * 4;

      // Multi-scale concrete breakup (zero repeating grid illusion)
      const nMacro = fbm2(u * 5.2 + 1.3, v * 3.4 + 2.1, 4);
      const nMicro = fbm2(u * 26.0, v * 16.0, 3);
      const nFine = hash2(x * 0.7, y * 0.7);

      // Large slab expansion joints (6 x 4 concrete slabs across deck)
      const slabU = (u * 6.0) % 1.0;
      const slabV = (v * 4.0) % 1.0;
      const seamDist = Math.min(
        Math.min(slabU, 1 - slabU) * 6.0,
        Math.min(slabV, 1 - slabV) * 4.0,
      );
      const seamMask = 1.0 - THREE.MathUtils.smoothstep(seamDist, 0.0, 0.055);

      // Organic rain puddle pools concentrated across mid-deck & canal side (matching keypaint!)
      const pNoise = fbm2(u * 3.8 + 4.7, v * 2.9 + 1.4, 4);
      const centerBias = 1.0 - Math.abs(v - 0.48) * 0.65;
      const puddleRaw = pNoise * 0.78 + centerBias * 0.28;
      const puddle = THREE.MathUtils.smoothstep(puddleRaw, 0.66, 0.74);
      const dampHalo = THREE.MathUtils.smoothstep(puddleRaw, 0.58, 0.7);
      puddleField[idx] = puddle;

      // Base overcast concrete color (#AEABA2 warm weathered grey-stone)
      let r = 166 + (nMacro - 0.5) * 30 + (nMicro - 0.5) * 16 + (nFine - 0.5) * 6;
      let g = 166 + (nMacro - 0.5) * 28 + (nMicro - 0.5) * 15 + (nFine - 0.5) * 6;
      let b = 158 + (nMacro - 0.5) * 26 + (nMicro - 0.5) * 14 + (nFine - 0.5) * 6;

      // Darken slab seams & edge grime near canal rail (v < 0.14)
      const railGrime = 1.0 - THREE.MathUtils.smoothstep(v, 0.0, 0.16);
      const stain = 1.0 - seamMask * 0.38 - railGrime * 0.2;
      r *= stain;
      g *= stain;
      b *= stain;

      // Physically darken wet porous concrete (world-lookdev 0.58-0.72x rule)
      const wetDarken = THREE.MathUtils.lerp(1.0, 0.62, dampHalo * 0.65 + puddle * 0.35);
      r *= wetDarken;
      g *= wetDarken;
      b *= wetDarken;
      // Subtle cool sky tint inside standing puddles
      r = THREE.MathUtils.lerp(r, 98, puddle * 0.32);
      g = THREE.MathUtils.lerp(g, 114, puddle * 0.32);
      b = THREE.MathUtils.lerp(b, 126, puddle * 0.34);

      img.data[p4] = Math.max(0, Math.min(255, Math.round(r)));
      img.data[p4 + 1] = Math.max(0, Math.min(255, Math.round(g)));
      img.data[p4 + 2] = Math.max(0, Math.min(255, Math.round(b)));
      img.data[p4 + 3] = 255;

      // Surface height for normal map (smooth flat water inside puddles!)
      const dryHeight = nMicro * 0.55 + nFine * 0.15 - seamMask * 0.85;
      heightField[idx] = THREE.MathUtils.lerp(dryHeight, 0.0, puddle);

      // Roughness map (reads G channel, scalar roughness = 1.0): dry 0.86-0.94, damp 0.42, puddle 0.07
      let rough = 0.88 + (nMicro - 0.5) * 0.1 + seamMask * 0.06;
      rough = THREE.MathUtils.lerp(rough, 0.42, dampHalo * 0.7);
      rough = THREE.MathUtils.lerp(rough, 0.07, puddle);
      const roughByte = Math.max(14, Math.min(248, Math.round(rough * 255)));
      roughData[p4] = roughByte;
      roughData[p4 + 1] = roughByte;
      roughData[p4 + 2] = roughByte;
      roughData[p4 + 3] = 255;

      // AO map (crevices + perimeter edge grounding)
      const ao = THREE.MathUtils.clamp(1.0 - seamMask * 0.42 - railGrime * 0.28, 0.32, 1.0);
      const aoByte = Math.round(ao * 255);
      aoData[p4] = aoByte;
      aoData[p4 + 1] = aoByte;
      aoData[p4 + 2] = aoByte;
      aoData[p4 + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // Paint weathered tactical markings matching keypaint C1 (white dashed lanes + yellow-ochre edge hazard)
  ctx.save();
  // Yellow-ochre canal edge safety strip & diagonal chevrons (top edge v ~ 0.05..0.11)
  ctx.strokeStyle = 'rgba(196, 152, 68, 0.62)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(12, 34);
  ctx.lineTo(size - 12, 34);
  ctx.moveTo(12, 56);
  ctx.lineTo(size - 12, 56);
  ctx.stroke();

  ctx.lineWidth = 4;
  for (let hx = -40; hx < size + 40; hx += 22) {
    ctx.beginPath();
    ctx.moveTo(hx, 35);
    ctx.lineTo(hx + 16, 55);
    ctx.stroke();
  }

  // Faint foreground ochre diagonal lane near south edge
  ctx.strokeStyle = 'rgba(186, 142, 62, 0.38)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(24, size - 64);
  ctx.lineTo(size - 24, size - 64);
  ctx.stroke();

  // Painted white dashed combat centerline & perpendicular tick marks (exact keypaint motif!)
  ctx.strokeStyle = 'rgba(226, 224, 214, 0.54)';
  ctx.lineWidth = 5;
  ctx.setLineDash([28, 18]);
  ctx.beginPath();
  ctx.moveTo(24, size * 0.52);
  ctx.lineTo(size - 24, size * 0.52);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let tx = 64; tx < size - 48; tx += 76) {
    ctx.beginPath();
    ctx.moveTo(tx, size * 0.52 - 14);
    ctx.lineTo(tx, size * 0.52 + 14);
    ctx.stroke();
  }
  ctx.restore();

  // Compute tangent-space normal map from heightField (OpenGL +Y up, NoColorSpace!)
  const normData = new Uint8Array(size * size * 4);
  const strength = 2.6;
  for (let y = 0; y < size; y += 1) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(size - 1, y + 1);
    for (let x = 0; x < size; x += 1) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(size - 1, x + 1);
      const dx = (heightField[y * size + xp] - heightField[y * size + xm]) * strength;
      const dy = (heightField[yp * size + x] - heightField[ym * size + x]) * strength;
      const invLen = 1 / Math.hypot(-dx, -dy, 1);
      const p4 = (y * size + x) * 4;
      normData[p4] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normData[p4 + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      normData[p4 + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      normData[p4 + 3] = 255;
    }
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, maxAnisotropy);
  map.needsUpdate = true;

  const normalMap = new THREE.DataTexture(normData, size, size, THREE.RGBAFormat);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.generateMipmaps = true;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.anisotropy = Math.min(8, maxAnisotropy);
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.generateMipmaps = true;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.anisotropy = Math.min(8, maxAnisotropy);
  roughnessMap.needsUpdate = true;

  const aoMap = new THREE.DataTexture(aoData, size, size, THREE.RGBAFormat);
  aoMap.colorSpace = THREE.NoColorSpace;
  aoMap.generateMipmaps = true;
  aoMap.minFilter = THREE.LinearMipmapLinearFilter;
  aoMap.magFilter = THREE.LinearFilter;
  aoMap.needsUpdate = true;

  return { map, normalMap, roughnessMap, aoMap };
}

/** Generates weathered steel / concrete / burlap surface map sets (diffuse + normal + roughness). */
function createPropMaterialMaps(
  kind: 'steel' | 'concrete' | 'burlap',
  maxAnisotropy: number,
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
} {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const roughData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const idx = y * size + x;
      const p4 = idx * 4;
      const n1 = fbm2(u * 6.0 + 3.1, v * 6.0 + 1.7, 4);
      const n2 = fbm2(u * 22.0, v * 22.0, 3);

      let r = 128;
      let g = 128;
      let b = 128;
      let rough = 0.8;
      let h = n2;

      if (kind === 'steel') {
        // Dark weathered industrial steel with warm rust streaks matching keypaint gantry & truss!
        const rust = THREE.MathUtils.smoothstep(fbm2(u * 5.0, v * 11.0, 4), 0.52, 0.74);
        const streak = fbm2(u * 18.0, v * 3.0, 3);
        r = THREE.MathUtils.lerp(74 + streak * 24, 134, rust);
        g = THREE.MathUtils.lerp(78 + streak * 22, 86, rust);
        b = THREE.MathUtils.lerp(84 + streak * 20, 62, rust);
        rough = THREE.MathUtils.lerp(0.46 + n2 * 0.22, 0.86, rust);
        h = n2 * 0.45 + rust * 0.35;
      } else if (kind === 'concrete') {
        // Brutalist seawall & port tower concrete with vertical rain weathering streaks
        const rainStreak = fbm2(u * 14.0, v * 2.6, 3);
        const panelLine = ((v * 5.0) % 1.0) < 0.04 ? 0.24 : 0;
        const base = 136 + (n1 - 0.5) * 34 - (1 - rainStreak) * 20 - panelLine * 42;
        r = base + 3;
        g = base + 4;
        b = base + 2;
        rough = 0.84 + n2 * 0.12;
        h = n2 * 0.55 - panelLine * 0.7;
      } else {
        // Woven burlap sandbag texture (tan warm ochre-sand)
        const weave = (Math.sin(u * Math.PI * 64) * Math.sin(v * Math.PI * 64)) * 0.5 + 0.5;
        const crease = Math.abs(v - 0.5) * 0.2;
        r = 176 + (n1 - 0.5) * 26 + (weave - 0.5) * 14 - crease * 24;
        g = 158 + (n1 - 0.5) * 24 + (weave - 0.5) * 12 - crease * 22;
        b = 126 + (n1 - 0.5) * 20 + (weave - 0.5) * 10 - crease * 18;
        rough = 0.9 + weave * 0.08;
        h = weave * 0.45 + n1 * 0.4;
      }

      img.data[p4] = Math.max(0, Math.min(255, Math.round(r)));
      img.data[p4 + 1] = Math.max(0, Math.min(255, Math.round(g)));
      img.data[p4 + 2] = Math.max(0, Math.min(255, Math.round(b)));
      img.data[p4 + 3] = 255;

      heights[idx] = h;
      const rb = Math.max(20, Math.min(250, Math.round(rough * 255)));
      roughData[p4] = rb;
      roughData[p4 + 1] = rb;
      roughData[p4 + 2] = rb;
      roughData[p4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const normData = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x += 1) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * 2.0;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * 2.0;
      const inv = 1 / Math.hypot(-dx, -dy, 1);
      const p4 = (y * size + x) * 4;
      normData[p4] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      normData[p4 + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      normData[p4 + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      normData[p4 + 3] = 255;
    }
  }

  const setup = <T extends THREE.Texture>(t: T, isColor: boolean): T => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = Math.min(4, maxAnisotropy);
    t.needsUpdate = true;
    return t;
  };

  return {
    map: setup(new THREE.CanvasTexture(canvas), true),
    normalMap: setup(new THREE.DataTexture(normData, size, size, THREE.RGBAFormat), false),
    roughnessMap: setup(new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat), false),
  };
}

/**
 * Injects height-attenuated fog + subtle Mie sun-break inscattering into MeshStandardMaterial
 * (world-lookdev atmosphere step 6 adapted cleanly to Three.js 0.174 WebGL2).
 */
function applyHeightFogHook(mat: THREE.MeshStandardMaterial, sunDir: THREE.Vector3): void {
  mat.customProgramCacheKey = () => 'axiom-lookdev-height-fog-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = { value: sunDir.clone().normalize() };
    shader.uniforms.uSunScatter = { value: new THREE.Color('#F3DEC2') };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLookdevWorldPos;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvLookdevWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uSunDir;\nuniform vec3 uSunScatter;\nvarying vec3 vLookdevWorldPos;',
      )
      .replace(
        '#include <fog_fragment>',
        `#ifdef USE_FOG
          float fogDepth = vFogDepth;
          float hAtten = exp(-max(0.0, vLookdevWorldPos.y + 1.8) * 0.022);
          float fogFactor = 1.0 - exp(-fogDensity * fogDensity * fogDepth * fogDepth * (0.55 + 0.55 * hAtten));
          fogFactor = clamp(fogFactor, 0.0, 0.92);
          vec3 viewDirW = normalize(vLookdevWorldPos - cameraPosition + vec3(1e-5));
          float sunMie = pow(max(0.0001, dot(viewDirW, normalize(uSunDir))), 6.0);
          vec3 finalFogColor = mix(fogColor, uSunScatter, sunMie * 0.36);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, finalFogColor, fogFactor);
        #endif`,
      );
  };
}

/** Creates an overcast keypaint sky dome with warm upper-left cloud break & subtle horizon mist. */
function createKeypaintSkyDome(sunDir: THREE.Vector3): {
  mesh: THREE.Mesh;
  update: (elapsed: number) => void;
  dispose: () => void;
} {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDir.clone().normalize() },
      uTopColor: { value: new THREE.Color('#6F8294') },
      uHorizonColor: { value: new THREE.Color(AXIOM_HORIZON_HEX) },
      uWarmBreak: { value: new THREE.Color('#F5DFC0') },
      uCloudLight: { value: new THREE.Color('#E3E6E4') },
      uCloudDark: { value: new THREE.Color('#6B7C8C') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uWarmBreak;
      uniform vec3 uCloudLight;
      uniform vec3 uCloudDark;
      varying vec3 vDir;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0; float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.05 + vec2(11.3, 5.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir + vec3(1e-5));
        float h = clamp(d.y, -1.0, 1.0);
        float up = clamp(h, 0.0, 1.0);

        vec3 col = mix(uHorizonColor, uTopColor, pow(max(0.0001, up), 0.52));
        col = mix(col, vec3(0.32, 0.39, 0.46), smoothstep(0.0, -0.25, h));

        // Warm overcast sun-break glow in upper-left sky (exact keypaint C1 lighting cue)
        float sunDot = max(0.0, dot(d, normalize(uSunDir)));
        col += uWarmBreak * pow(max(0.0001, sunDot), 7.0) * 0.42 * smoothstep(-0.05, 0.25, h);
        col = mix(col, uWarmBreak, pow(max(0.0001, sunDot), 2.5) * exp(-abs(h - 0.16) * 4.5) * 0.34);

        // Layered dramatic overcast cloud deck
        if (h > 0.005) {
          vec2 cuv = d.xz / (h + 0.26) * 1.35;
          cuv.x += uTime * 0.006;
          float n1 = fbm(cuv);
          float n2 = fbm(cuv * 2.2 - vec2(uTime * 0.008, 1.9));
          float mask = smoothstep(0.38, 0.78, n1 * 0.72 + n2 * 0.28);
          float edgeFade = smoothstep(0.01, 0.16, h) * smoothstep(0.95, 0.35, h);
          float lit = smoothstep(0.26, 0.82, n2 + sunDot * 0.48);
          vec3 cCol = mix(uCloudDark, uCloudLight, lit);
          cCol += uWarmBreak * pow(max(0.0001, sunDot), 3.0) * (1.0 - mask * 0.45) * 0.32;
          col = mix(col, cCol, mask * edgeFade * 0.72);
        }

        // Seamless horizon haze matching FogExp2 exactly
        float horizonSeam = exp(-abs(h) * 14.0);
        col = mix(col, uHorizonColor, horizonSeam * 0.55);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geo = new THREE.SphereGeometry(125, 32, 20);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    update: (elapsed) => {
      mat.uniforms.uTime.value = elapsed;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

/** Creates an animated Fresnel + ripple translucent water surface (paired with planar Reflector on Standard). */
function createCanalWaterSurface(sunDir: THREE.Vector3, hasPlanarReflection: boolean): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  update: (elapsed: number) => void;
  dispose: () => void;
} {
  const mat = new THREE.ShaderMaterial({
    transparent: hasPlanarReflection,
    depthWrite: !hasPlanarReflection,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDir.clone().normalize() },
      uShallow: { value: new THREE.Color('#4B6172') },
      uDeep: { value: new THREE.Color('#2A3947') },
      uSkyRefl: { value: new THREE.Color('#B8C6CE') },
      uGlint: { value: new THREE.Color('#F3DEC0') },
      uFogColor: { value: new THREE.Color(AXIOM_HORIZON_HEX) },
      uOpacity: { value: hasPlanarReflection ? 0.58 : 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uSkyRefl;
      uniform vec3 uGlint;
      uniform vec3 uFogColor;
      uniform float uOpacity;
      varying vec3 vWorldPos;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }

      void main() {
        vec2 uv1 = vWorldPos.xz * 0.24 + vec2(uTime * 0.08, -uTime * 0.05);
        vec2 uv2 = vWorldPos.xz * 0.52 + vec2(-uTime * 0.06, uTime * 0.09);
        float w1 = noise(uv1);
        float w2 = noise(uv2);
        float ripple = (w1 * 0.6 + w2 * 0.4) - 0.5;

        vec3 N = normalize(vec3(ripple * 0.16, 1.0, (w2 - 0.5) * 0.16));
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        float fresnel = pow(max(0.0001, 1.0 - clamp(dot(N, V), 0.0, 1.0)), 3.2);

        // Canal depth darker toward center, slightly lighter near embankments
        float edgeMask = smoothstep(2.0, 14.0, abs(vWorldPos.x));
        vec3 baseCol = mix(uDeep, uShallow, 0.35 + edgeMask * 0.35 + w1 * 0.12);
        vec3 col = mix(baseCol, uSkyRefl, fresnel * 0.62);

        // Specular sun-break glint dancing across ripples
        vec3 H = normalize(normalize(uSunDir) + V + vec3(1e-5));
        float spec = pow(max(0.0001, dot(N, H)), 42.0);
        col += uGlint * spec * 0.55;

        // Exponential distance fog blend into horizon
        float dist = length(cameraPosition - vWorldPos);
        float fogF = clamp(1.0 - exp(-0.00013 * dist * dist), 0.0, 0.92);
        col = mix(col, uFogColor, fogF);

        float alpha = mix(uOpacity, 0.94, fresnel * 0.55 + fogF * 0.5);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const geo = new THREE.PlaneGeometry(165, 115);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -1.72, -52);
  mesh.renderOrder = 1;

  return {
    mesh,
    material: mat,
    update: (elapsed) => {
      mat.uniforms.uTime.value = elapsed;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

/** Builds a merged bevelled structural truss mesh from [pos, size, rot] box segments. */
function buildMergedBevelStructure(
  parts: Array<{ pos: [number, number, number]; size: [number, number, number]; rot?: [number, number, number] }>,
  bevel = 0.04,
): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  const mat4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3(1, 1, 1);

  for (const p of parts) {
    const minSide = Math.min(p.size[0], p.size[1], p.size[2]);
    const gRaw = new RoundedBoxGeometry(
      p.size[0],
      p.size[1],
      p.size[2],
      1,
      Math.min(bevel, minSide * 0.28),
    );
    const g = gRaw.index ? gRaw.toNonIndexed() : gRaw;
    if (g !== gRaw) gRaw.dispose();
    v.set(...p.pos);
    if (p.rot) {
      q.setFromEuler(e.set(...p.rot));
    } else {
      q.identity();
    }
    mat4.compose(v, q, s);
    g.applyMatrix4(mat4);
    geos.push(g);
  }

  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (!merged) throw new Error('Failed to merge bevel structure');
  return merged;
}

/** Builds a soft radial contact shadow disc for grounding dynamic units. */
export function createContactShadowBlob(radius = 0.92): {
  mesh: THREE.Mesh;
  dispose: () => void;
} {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(28, 38, 52, 0.56)');
  grad.addColorStop(0.55, 'rgba(28, 38, 52, 0.24)');
  grad.addColorStop(1, 'rgba(28, 38, 52, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.012;
  return {
    mesh,
    dispose: () => {
      geo.dispose();
      tex.dispose();
      mat.dispose();
    },
  };
}

export interface AxiomYardLookdevHandle {
  group: THREE.Group;
  keyLightDir: THREE.Vector3;
  setQuality: (quality: ProtoQuality) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function buildAxiomYardLookdev(
  renderer: THREE.WebGLRenderer,
  initialQuality: ProtoQuality,
): AxiomYardLookdevHandle {
  const group = new THREE.Group();
  group.name = 'axiom_yard_lookdev';
  const disposables: Array<{ dispose: () => void }> = [];
  const register = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const sunDir = AXIOM_KEY_LIGHT_DIR.clone();

  // 1. Sky Dome
  const sky = register(createKeypaintSkyDome(sunDir));
  group.add(sky.mesh);

  // 2. Procedural PBR Surface Material Library (all data maps NoColorSpace!)
  const deckMaps = createDeckSurfaceMaps(maxAniso);
  register(deckMaps.map);
  register(deckMaps.normalMap);
  register(deckMaps.roughnessMap);
  register(deckMaps.aoMap);

  const steelMaps = createPropMaterialMaps('steel', maxAniso);
  register(steelMaps.map);
  register(steelMaps.normalMap);
  register(steelMaps.roughnessMap);

  const concreteMaps = createPropMaterialMaps('concrete', maxAniso);
  register(concreteMaps.map);
  register(concreteMaps.normalMap);
  register(concreteMaps.roughnessMap);
  concreteMaps.map.repeat.set(2, 2);
  concreteMaps.normalMap.repeat.set(2, 2);
  concreteMaps.roughnessMap.repeat.set(2, 2);

  const burlapMaps = createPropMaterialMaps('burlap', maxAniso);
  register(burlapMaps.map);
  register(burlapMaps.normalMap);
  register(burlapMaps.roughnessMap);

  const deckTopMat = register(
    new THREE.MeshStandardMaterial({
      map: deckMaps.map,
      normalMap: deckMaps.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: deckMaps.roughnessMap,
      roughness: 1.0, // roughnessMap controls full wet(0.07)..dry(0.92) dynamic range!
      metalness: 0.08,
      aoMap: deckMaps.aoMap,
      aoMapIntensity: 1.05,
      envMapIntensity: 1.18,
    }),
  );
  applyHeightFogHook(deckTopMat, sunDir);

  const concreteMat = register(
    new THREE.MeshStandardMaterial({
      map: concreteMaps.map,
      normalMap: concreteMaps.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: concreteMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
      envMapIntensity: 0.62,
    }),
  );
  applyHeightFogHook(concreteMat, sunDir);

  const steelMat = register(
    new THREE.MeshStandardMaterial({
      map: steelMaps.map,
      normalMap: steelMaps.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: steelMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.56,
      envMapIntensity: 0.85,
    }),
  );
  applyHeightFogHook(steelMat, sunDir);

  const darkMetalMat = register(
    new THREE.MeshStandardMaterial({
      color: '#343D48',
      normalMap: steelMaps.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.55,
      metalness: 0.65,
      envMapIntensity: 0.8,
    }),
  );
  applyHeightFogHook(darkMetalMat, sunDir);

  const burlapMat = register(
    new THREE.MeshStandardMaterial({
      map: burlapMaps.map,
      normalMap: burlapMaps.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: burlapMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.45,
    }),
  );
  applyHeightFogHook(burlapMat, sunDir);

  const cableMat = register(
    new THREE.MeshStandardMaterial({
      color: '#1F242B',
      roughness: 0.44,
      metalness: 0.14,
      envMapIntensity: 0.75,
    }),
  );

  // HDR Emissive Materials (bloom selectively above threshold = 1.05!)
  const amberBeaconMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#F5A848').multiplyScalar(2.6),
      fog: false,
    }),
  );
  const warmWindowMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#EAB86E').multiplyScalar(1.45),
      fog: true,
    }),
  );

  // 3. Playable Wet Concrete Combat Deck (24m x 13.5m, top at y = 0.000)
  const deckGeo = register(new THREE.BoxGeometry(24, 2.2, 13.6));
  const deckMesh = new THREE.Mesh(deckGeo, [
    concreteMat,
    concreteMat,
    deckTopMat,
    concreteMat,
    concreteMat,
    concreteMat,
  ]);
  deckMesh.position.set(0, -1.1, -0.2);
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Heavy bevelled concrete quay coping beam along canal edge (z = -7.0)
  const copingGeo = register(new RoundedBoxGeometry(24.4, 0.34, 0.62, 2, 0.06));
  const copingMesh = new THREE.Mesh(copingGeo, concreteMat);
  copingMesh.position.set(0, -0.08, -7.0);
  copingMesh.receiveShadow = true;
  copingMesh.castShadow = true;
  group.add(copingMesh);

  // 4. Foreground Left Heavy Rusted Steel Gantry Crane (iconic keypaint left frame!)
  const gantryParts: Array<{
    pos: [number, number, number];
    size: [number, number, number];
    rot?: [number, number, number];
  }> = [
    // Concrete plinth pads
    { pos: [-7.4, 0.2, -5.2], size: [1.5, 0.4, 1.8] },
    // Main vertical tower legs (two sturdy chamfered I-columns)
    { pos: [-7.4, 3.6, -4.55], size: [0.32, 6.8, 0.32] },
    { pos: [-7.4, 3.6, -5.85], size: [0.32, 6.8, 0.32] },
    // Diagonal X-bracing between gantry legs
    { pos: [-7.4, 1.5, -5.2], size: [0.16, 2.2, 0.16], rot: [0.58, 0, 0] },
    { pos: [-7.4, 1.5, -5.2], size: [0.16, 2.2, 0.16], rot: [-0.58, 0, 0] },
    { pos: [-7.4, 3.6, -5.2], size: [0.16, 2.2, 0.16], rot: [0.58, 0, 0] },
    { pos: [-7.4, 3.6, -5.2], size: [0.16, 2.2, 0.16], rot: [-0.58, 0, 0] },
    { pos: [-7.4, 5.6, -5.2], size: [0.16, 2.0, 0.16], rot: [0.58, 0, 0] },
    { pos: [-7.4, 5.6, -5.2], size: [0.16, 2.0, 0.16], rot: [-0.58, 0, 0] },
    // Overhead horizontal truss arm extending left off-deck
    { pos: [-11.8, 6.75, -4.7], size: [9.4, 0.28, 0.28] },
    { pos: [-11.8, 6.75, -5.7], size: [9.4, 0.28, 0.28] },
    { pos: [-11.8, 5.75, -4.7], size: [9.2, 0.24, 0.24] },
    { pos: [-11.8, 5.75, -5.7], size: [9.2, 0.24, 0.24] },
    // Truss cross struts along overhead beam
    ...Array.from({ length: 7 }).map((_, i) => ({
      pos: [-8.2 - i * 1.2, 6.25, -4.7] as [number, number, number],
      size: [0.14, 1.32, 0.14] as [number, number, number],
      rot: [0, 0, i % 2 === 0 ? 0.56 : -0.56] as [number, number, number],
    })),
    // Top catwalk rail
    { pos: [-11.6, 7.35, -4.7], size: [9.0, 0.08, 0.08] },
  ];
  const gantryGeo = register(buildMergedBevelStructure(gantryParts, 0.03));
  const gantryMesh = new THREE.Mesh(gantryGeo, steelMat);
  gantryMesh.castShadow = true;
  gantryMesh.receiveShadow = true;
  group.add(gantryMesh);

  // Glowing Amber Warning Beacon atop Gantry Crane (exact keypaint focal accent!)
  const beaconGeo = register(new RoundedBoxGeometry(0.24, 0.34, 0.24, 2, 0.06));
  const beaconMesh = new THREE.Mesh(beaconGeo, amberBeaconMat);
  beaconMesh.position.set(-7.4, 7.22, -4.62);
  group.add(beaconMesh);

  // 5. Canal Safety Railings (InstancedMesh: 1 DC for all posts & bars!)
  const railPostCount = 13;
  const railPostGeo = register(new RoundedBoxGeometry(0.11, 1.02, 0.11, 1, 0.02));
  const railPosts = new THREE.InstancedMesh(railPostGeo, steelMat, railPostCount);
  railPosts.castShadow = true;
  railPosts.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < railPostCount; i += 1) {
    dummy.position.set(-11.4 + i * 1.9, 0.51, -6.72);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    railPosts.setMatrixAt(i, dummy.matrix);
  }
  railPosts.instanceMatrix.needsUpdate = true;
  group.add(railPosts);

  const railBarsGeo = register(
    buildMergedBevelStructure(
      [
        { pos: [0, 0.98, -6.72], size: [23.2, 0.075, 0.075] },
        { pos: [0, 0.56, -6.72], size: [23.2, 0.055, 0.055] },
      ],
      0.015,
    ),
  );
  const railBarsMesh = new THREE.Mesh(railBarsGeo, steelMat);
  railBarsMesh.castShadow = true;
  group.add(railBarsMesh);

  // 6. Stacked Burlap Sandbag Barricades (InstancedMesh: 1 DC for 54 pillowy sandbags!)
  const sandbagGeo = register(new RoundedBoxGeometry(0.76, 0.24, 0.42, 2, 0.09));
  const bagTransforms: Array<{ pos: [number, number, number]; rotY: number; scale: [number, number, number] }> = [];
  const addSandbagCluster = (cx: number, cz: number, yaw: number, rows: number, cols: number) => {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    for (let r = 0; r < rows; r += 1) {
      const count = cols - r;
      for (let c = 0; c < count; c += 1) {
        const lx = (c - (count - 1) * 0.5) * 0.72 + (r % 2) * 0.14;
        const lz = (r % 2 === 0 ? 0.04 : -0.04) + hash2(cx + c * 3.1, cz + r * 5.7) * 0.08 - 0.04;
        const wx = cx + lx * cos - lz * sin;
        const wz = cz + lx * sin + lz * cos;
        bagTransforms.push({
          pos: [wx, 0.115 + r * 0.215, wz],
          rotY: yaw + (hash2(c * 2.1, r * 4.3) - 0.5) * 0.14,
          scale: [0.96 + hash2(c, r) * 0.09, 0.94 + hash2(r, c) * 0.12, 0.96 + hash2(c + 4, r) * 0.08],
        });
      }
    }
  };
  addSandbagCluster(-2.2, -6.12, 0.05, 3, 5); // mid-left canal barricade (keypaint!)
  addSandbagCluster(8.6, -5.85, -0.22, 3, 5); // right-side canal barricade (keypaint!)
  addSandbagCluster(-9.6, -5.65, 0.18, 3, 4); // far-left bunker cluster
  addSandbagCluster(-10.2, 2.4, 0.35, 3, 4); // foreground left cluster
  addSandbagCluster(9.6, 2.2, -0.32, 3, 4); // foreground right cluster

  const sandbags = new THREE.InstancedMesh(sandbagGeo, burlapMat, bagTransforms.length);
  sandbags.castShadow = true;
  sandbags.receiveShadow = true;
  bagTransforms.forEach((b, i) => {
    dummy.position.set(...b.pos);
    dummy.rotation.set(0, b.rotY, 0);
    dummy.scale.set(...b.scale);
    dummy.updateMatrix();
    sandbags.setMatrixAt(i, dummy.matrix);
  });
  sandbags.instanceMatrix.needsUpdate = true;
  group.add(sandbags);

  // 7. Snaking Industrial Power Cables across the Wet Deck (merged single draw call!)
  const makeCableTube = (pts: [number, number, number][], radius = 0.052) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const raw = new THREE.TubeGeometry(curve, 24, radius, 6, false);
    const nonIdx = raw.toNonIndexed();
    raw.dispose();
    return nonIdx;
  };
  const cableGeos = [
    makeCableTube([
      [-11.6, 0.04, 4.4],
      [-7.8, 0.04, 3.2],
      [-5.2, 0.04, 4.1],
      [-2.0, 0.04, 5.4],
    ]),
    makeCableTube([
      [-7.2, 0.04, -4.6],
      [-5.8, 0.04, -5.8],
      [-1.8, 0.04, -6.35],
      [4.2, 0.04, -6.28],
      [8.6, 0.04, -5.5],
      [10.8, 0.04, 1.4],
    ], 0.045),
    // Hanging catenary cables beneath overhead gantry beam
    makeCableTube([
      [-7.4, 5.7, -4.8],
      [-9.4, 4.85, -4.8],
      [-11.8, 5.7, -4.8],
    ], 0.048),
  ];
  const mergedCables = register(mergeGeometries(cableGeos, false)!);
  cableGeos.forEach((g) => g.dispose());
  const cablesMesh = new THREE.Mesh(mergedCables, cableMat);
  cablesMesh.castShadow = true;
  group.add(cablesMesh);

  // 8. Shipping Container & Tactical Crates (InstancedMesh, 1 DC — clear of Kaelen's close-up background!)
  const crateGeo = register(new RoundedBoxGeometry(1, 1, 1, 2, 0.05));
  const crateSpecs: Array<{ pos: [number, number, number]; scale: [number, number, number]; rotY: number }> = [
    { pos: [-11.8, 1.15, -5.0], scale: [1.9, 2.3, 3.4], rotY: 0.04 }, // tucked cleanly at far-left edge
    { pos: [10.4, 0.52, -4.3], scale: [1.3, 1.04, 1.3], rotY: 0.14 },
    { pos: [10.9, 0.42, -2.7], scale: [0.95, 0.84, 1.15], rotY: -0.2 },
    { pos: [-10.4, 0.42, 3.8], scale: [1.05, 0.84, 1.15], rotY: 0.25 },
  ];
  const crates = new THREE.InstancedMesh(crateGeo, darkMetalMat, crateSpecs.length);
  crates.castShadow = true;
  crates.receiveShadow = true;
  crateSpecs.forEach((c, i) => {
    dummy.position.set(...c.pos);
    dummy.rotation.set(0, c.rotY, 0);
    dummy.scale.set(...c.scale);
    dummy.updateMatrix();
    crates.setMatrixAt(i, dummy.matrix);
  });
  crates.instanceMatrix.needsUpdate = true;
  group.add(crates);

  // 9. Cinder Canal Water: Planar Reflector (Standard) + Animated Fresnel Ripple Surface
  const reflectorGeo = register(new THREE.PlaneGeometry(160, 110));
  const planarReflector = new Reflector(reflectorGeo, {
    clipBias: 0.004,
    textureWidth: Math.max(256, Math.floor(window.innerWidth * 0.35)),
    textureHeight: Math.max(256, Math.floor(window.innerHeight * 0.35)),
    color: 0x8ea2b2,
  });
  planarReflector.rotation.x = -Math.PI / 2;
  planarReflector.position.set(0, -1.78, -52);
  planarReflector.visible = initialQuality === 'standard';
  group.add(planarReflector);

  const waterSurface = register(createCanalWaterSurface(sunDir, initialQuality === 'standard'));
  group.add(waterSurface.mesh);

  // 10. Midground Concrete Canal Seawall Embankments (left & right framing central canal channel!)
  const seawallGeo = register(
    buildMergedBevelStructure(
      [
        { pos: [-26, -0.5, -26], size: [30, 3.6, 36] },
        { pos: [26, -0.5, -26], size: [30, 3.6, 36] },
        // Bridge abutment concrete piers rising out of canal water
        { pos: [-11.8, 0.8, -33], size: [2.6, 6.2, 3.8] },
        { pos: [11.8, 0.8, -33], size: [2.6, 6.2, 3.8] },
      ],
      0.16,
    ),
  );
  const seawallMesh = new THREE.Mesh(seawallGeo, concreteMat);
  seawallMesh.receiveShadow = true;
  group.add(seawallMesh);

  // 11. Arched Steel Truss Bridge + Flanking Port Cranes (merged single steel draw call!)
  const bridgeParts: Array<{
    pos: [number, number, number];
    size: [number, number, number];
    rot?: [number, number, number];
  }> = [
    // Continuous road deck & lower steel girders across canal
    { pos: [0, 3.55, -33], size: [44, 0.95, 3.4] },
    { pos: [0, 4.25, -31.5], size: [44, 0.25, 0.25] },
    { pos: [0, 4.25, -34.5], size: [44, 0.25, 0.25] },
  ];
  // Parabolic steel arch chord + Warren diagonal truss verticals spanning x = -11.5 .. +11.5
  const segs = 10;
  const spanW = 23.0;
  for (let i = 0; i < segs; i += 1) {
    const x0 = -spanW / 2 + (i / segs) * spanW;
    const x1 = -spanW / 2 + ((i + 1) / segs) * spanW;
    const xm = (x0 + x1) * 0.5;
    const yAt = (x: number) => 4.1 + 4.4 * (1 - Math.pow(x / (spanW * 0.5), 2));
    const y0 = yAt(x0);
    const y1 = yAt(x1);
    const ym = (y0 + y1) * 0.5;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const segLen = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    for (const bz of [-31.7, -34.3]) {
      // Upper arch chord segment
      bridgeParts.push({ pos: [xm, ym, bz], size: [segLen + 0.12, 0.36, 0.32], rot: [0, 0, angle] });
      // Vertical post
      const hPost = Math.max(0.5, y0 - 3.9);
      bridgeParts.push({ pos: [x0, 3.9 + hPost * 0.5, bz], size: [0.24, hPost, 0.24] });
      // Diagonal truss web member connecting cleanly INSIDE arch chord (zero poke-through!)
      const diagY0 = i % 2 === 0 ? 4.0 : Math.max(4.1, y0 - 0.18);
      const diagY1 = i % 2 === 0 ? Math.max(4.1, y1 - 0.18) : 4.0;
      const dLen = Math.hypot(dx, diagY1 - diagY0);
      const dAng = Math.atan2(diagY1 - diagY0, dx);
      bridgeParts.push({
        pos: [xm, (diagY0 + diagY1) * 0.5, bz],
        size: [dLen, 0.18, 0.18],
        rot: [0, 0, dAng],
      });
    }
    // Overhead cross-tie between front and back arch ribs
    if (i > 0 && i < segs) {
      bridgeParts.push({ pos: [x0, y0, -33], size: [0.22, 0.22, 2.8] });
    }
  }

  // Two Flanking Dockside Port Cranes (exact keypaint left/right canal balance!)
  for (const side of [-1, 1] as const) {
    const cx = side * 14.5;
    const cz = -28.5;
    bridgeParts.push(
      { pos: [cx - 0.9, 3.5, cz], size: [0.32, 5.2, 0.32], rot: [0, 0, -0.18] },
      { pos: [cx + 0.9, 3.5, cz], size: [0.32, 5.2, 0.32], rot: [0, 0, 0.18] },
      { pos: [cx, 6.2, cz], size: [2.2, 1.5, 2.0] },
      // Angled crane boom reaching over canal
      {
        pos: [cx - side * 3.1, 9.4, cz],
        size: [0.34, 8.6, 0.34],
        rot: [0, 0, side * 0.62],
      },
    );
  }
  const bridgeGeo = register(buildMergedBevelStructure(bridgeParts, 0.04));
  const bridgeMesh = new THREE.Mesh(bridgeGeo, steelMat);
  bridgeMesh.receiveShadow = true;
  group.add(bridgeMesh);

  // 12. Brutalist Industrial Port Buildings (Left & Right Banks + Far Monolith Megastructure!)
  const bldgGeo = register(new RoundedBoxGeometry(1, 1, 1, 1, 0.06));
  const bldgSpecs: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [
    // Left bank port warehouse & control tower (keypaint left midground)
    { pos: [-17.5, 6.4, -27], scale: [6.8, 11.4, 7.2] },
    { pos: [-24.5, 4.2, -21], scale: [9.5, 7.2, 10.0] },
    { pos: [-14.0, 3.2, -16], scale: [5.5, 4.8, 6.0] },
    { pos: [-31.0, 9.5, -42], scale: [8.4, 17.0, 8.8] },
    // Right bank industrial citadel & berth tower (widened slightly so battle camera frames open bridge & canal!)
    { pos: [22.8, 6.8, -24], scale: [7.6, 12.6, 8.4] },
    { pos: [30.0, 4.6, -20], scale: [8.8, 8.2, 10.5] },
    { pos: [20.5, 3.4, -15], scale: [5.2, 5.4, 6.2] },
    { pos: [30.5, 8.8, -38], scale: [9.2, 16.0, 9.0] },
    // Far Horizon Severed Pylon / Monolith Megastructure (iconic right-center silhouette in mist!)
    { pos: [13.5, 22.0, -76], scale: [14.5, 46.0, 12.5] },
    { pos: [9.2, 17.5, -72], scale: [6.4, 37.0, 8.8] },
    { pos: [18.4, 19.0, -73], scale: [6.8, 40.0, 9.2] },
    { pos: [13.5, 46.5, -76], scale: [5.6, 6.5, 9.0] },
  ];
  const buildings = new THREE.InstancedMesh(bldgGeo, concreteMat, bldgSpecs.length);
  bldgSpecs.forEach((b, i) => {
    dummy.position.set(...b.pos);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(...b.scale);
    dummy.updateMatrix();
    buildings.setMatrixAt(i, dummy.matrix);
  });
  buildings.instanceMatrix.needsUpdate = true;
  group.add(buildings);

  // Subtle Warm Amber Port Windows on Buildings (InstancedMesh, 1 DC, soft HDR accent!)
  const winGeo = register(new THREE.PlaneGeometry(0.95, 0.55));
  const winCoords: [number, number, number][] = [
    [-16.2, 9.8, -23.35],
    [-18.0, 9.8, -23.35],
    [-16.2, 7.6, -23.35],
    [-23.0, 5.4, -15.95],
    [-25.4, 5.4, -15.95],
    [21.1, 10.4, -19.75],
    [23.5, 10.4, -19.75],
    [21.5, 7.2, -19.75],
    [27.6, 6.4, -14.7],
    [29.8, 6.4, -14.7],
    [19.4, 4.6, -11.85],
  ];
  const windows = new THREE.InstancedMesh(winGeo, warmWindowMat, winCoords.length);
  winCoords.forEach((p, i) => {
    dummy.position.set(...p);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    windows.setMatrixAt(i, dummy.matrix);
  });
  windows.instanceMatrix.needsUpdate = true;
  group.add(windows);

  // 13. Diagonal Volumetric Sunbeam Shafts + Low Canal Mist (matching keypaint rays!)
  const atmosphereNodes: THREE.Object3D[] = [];
  const beamGeo = register(new THREE.ConeGeometry(7.2, 42, 14, 1, true));
  const beamMat = register(createVolumetricConeMaterial('#F4DFC0', 0.11));
  const beamSpecs: Array<{ pos: [number, number, number]; rotZ: number; scale: number }> = [
    { pos: [-16, 17, -36], rotZ: -0.56, scale: 1.05 },
    { pos: [-4, 16, -42], rotZ: -0.56, scale: 0.9 },
    { pos: [6, 15, -48], rotZ: -0.54, scale: 0.78 },
  ];
  for (const bs of beamSpecs) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(...bs.pos);
    beam.rotation.z = bs.rotZ;
    beam.scale.setScalar(bs.scale);
    beam.visible = initialQuality === 'standard';
    group.add(beam);
    atmosphereNodes.push(beam);
  }

  // Rolling mist ribbons over Cinder Canal separating deck -> bridge -> monolith
  const plumeTex = register(createSoftPlumeTexture());
  const mistMat = register(
    new THREE.MeshBasicMaterial({
      map: plumeTex,
      color: '#D4DEE3',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      fog: true,
      side: THREE.DoubleSide,
    }),
  );
  const mistGeo = register(new THREE.PlaneGeometry(38, 9.5));
  const mistCards: Array<{ mesh: THREE.Mesh; baseX: number; speed: number }> = [];
  for (const [mx, my, mz, sp] of [
    [-8, 0.2, -22, 0.55],
    [10, 0.6, -44, -0.42],
    [14, 8.5, -62, 0.35],
  ] as const) {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.position.set(mx, my, mz);
    m.visible = initialQuality === 'standard';
    group.add(m);
    atmosphereNodes.push(m);
    mistCards.push({ mesh: m, baseX: mx, speed: sp });
  }

  return {
    group,
    keyLightDir: sunDir,
    setQuality: (quality) => {
      const isStd = quality === 'standard';
      planarReflector.visible = isStd;
      waterSurface.material.transparent = isStd;
      waterSurface.material.depthWrite = !isStd;
      waterSurface.material.uniforms.uOpacity.value = isStd ? 0.58 : 1.0;
      waterSurface.material.needsUpdate = true;
      for (const n of atmosphereNodes) n.visible = isStd;
    },
    update: (_dt, elapsed) => {
      sky.update(elapsed);
      waterSurface.update(elapsed);
      // Subtle beacon pulse on gantry crane
      const pulse = 2.0 + Math.sin(elapsed * 3.4) * 0.9;
      amberBeaconMat.color.set('#F5A848').multiplyScalar(pulse);
      for (const c of mistCards) {
        c.mesh.position.x = c.baseX + Math.sin(elapsed * 0.14 * c.speed) * 4.5;
      }
    },
    dispose: () => {
      planarReflector.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}

export function getAxiomLookdevRecipe() {
  return getLocationRecipe('C1');
}
